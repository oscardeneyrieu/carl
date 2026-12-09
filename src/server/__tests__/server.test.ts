/**
 * @jest-environment node
 */
import Anthropic from '@anthropic-ai/sdk';

import { cleanOutput, generateParts, GenerationError, toGenerationError } from '@/server/anthropic';
import { checkAppToken } from '@/server/auth';
import { FALLBACK_BETA, MAX_BODY_BYTES, MODELS } from '@/server/config';
import { handleGenerate } from '@/server/generate-handler';
import { buildGenerationPrompt, GENERATION_SYSTEM_PROMPT } from '@/server/prompts';
import type { GenerateRequest } from '@/server/schemas';

const TOKEN = 'secret-de-test';
const VALID_INPUT: GenerateRequest = { text: 'Un texte.', granularity: 2, chunkIndex: 0, chunkCount: 1 };
const RESULT = { parts: [{ title: 'Titre', content: 'Contenu', questions: [{ prompt: 'Q ?', answer: 'R.' }] }] };

let consoleError: jest.SpyInstance;

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  consoleError.mockRestore();
});

function post(body: unknown, headers: Record<string, string> = { authorization: `Bearer ${TOKEN}` }): Request {
  return new Request('http://localhost/api/generate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function fakeClient(response: Partial<Anthropic.Beta.BetaMessage> | Error): {
  client: Anthropic;
  create: jest.Mock;
} {
  const create = jest.fn(() => (response instanceof Error ? Promise.reject(response) : Promise.resolve(response)));
  return { client: { beta: { messages: { create } } } as unknown as Anthropic, create };
}

function textMessage(text: string, stopReason: string = 'end_turn'): Partial<Anthropic.Beta.BetaMessage> {
  return {
    stop_reason: stopReason as Anthropic.Beta.BetaMessage['stop_reason'],
    content: [{ type: 'text', text, citations: null } as Anthropic.Beta.BetaTextBlock],
  };
}

describe('checkAppToken', () => {
  const request = (authorization?: string) =>
    new Request('http://x', { headers: authorization ? { authorization } : {} });

  it('accepts the right bearer token', () => {
    expect(checkAppToken(request(`Bearer ${TOKEN}`), TOKEN)).toEqual({ ok: true });
  });

  it.each([undefined, 'Bearer faux', `Basic ${TOKEN}`, 'Bearer '])('rejects %p with 401', (header) => {
    expect(checkAppToken(request(header), TOKEN)).toMatchObject({ ok: false, status: 401 });
  });

  it('refuses everything when the server has no APP_TOKEN', () => {
    expect(checkAppToken(request(`Bearer ${TOKEN}`), undefined)).toMatchObject({ ok: false, status: 500 });
  });

  it('refuses the example value of .env.example, even when the app sends it', () => {
    expect(checkAppToken(request('Bearer change-moi'), 'change-moi')).toMatchObject({ ok: false, status: 500 });
  });
});

describe('buildGenerationPrompt', () => {
  it('includes the granularity rule, the position and the text', () => {
    const prompt = buildGenerationPrompt({ text: 'Bonjour', granularity: 3, chunkIndex: 2, chunkCount: 8 });

    expect(prompt).toContain('5 à 7 questions');
    expect(prompt).toContain('morceau 3 sur 8');
    expect(prompt).toContain('<document>\n\nBonjour\n\n</document>');
  });

  it('says when the text is the whole document', () => {
    expect(buildGenerationPrompt({ ...VALID_INPUT, granularity: 1 })).toContain('document entier');
  });

  it('keeps the required rules in the system prompt', () => {
    expect(GENERATION_SYSTEM_PROMPT).toMatch(/300 à 500 mots/);
    expect(GENERATION_SYSTEM_PROMPT).toMatch(/jamais au milieu d'une phrase/);
    expect(GENERATION_SYSTEM_PROMPT).toMatch(/même langue que le document/);
  });
});

describe('cleanOutput', () => {
  it('trims and drops empty parts and questions', () => {
    const cleaned = cleanOutput({
      parts: [
        { title: ' A ', content: ' a ', questions: [{ prompt: ' q ', answer: ' r ' }, { prompt: '', answer: 'x' }] },
        { title: '', content: 'sans titre', questions: [] },
      ],
    });

    expect(cleaned).toEqual({ parts: [{ title: 'A', content: 'a', questions: [{ prompt: 'q', answer: 'r' }] }] });
  });

  it('fails when nothing usable remains', () => {
    expect(() => cleanOutput({ parts: [] })).toThrow(GenerationError);
  });
});

describe('generateParts', () => {
  it('calls Sonnet with structured output and server-side fallbacks, then returns clean parts', async () => {
    const { client, create } = fakeClient(textMessage(JSON.stringify(RESULT)));

    await expect(generateParts(VALID_INPUT, { client })).resolves.toEqual(RESULT);

    const params = create.mock.calls[0][0];
    expect(params).toMatchObject({ model: MODELS.generation, betas: [FALLBACK_BETA], fallbacks: 'default' });
    expect(params.output_config.format.type).toBe('json_schema');
    expect(params).not.toHaveProperty('thinking');
  });

  it('passes the abort signal to the SDK', async () => {
    const { client, create } = fakeClient(textMessage(JSON.stringify(RESULT)));
    const { signal } = new AbortController();

    await generateParts(VALID_INPUT, { client, signal });

    expect(create.mock.calls[0][1]).toEqual({ signal });
  });

  it.each([
    ['refusal', 422],
    ['max_tokens', 422],
  ])('turns stop_reason %s into a clear error', async (stopReason, status) => {
    const { client } = fakeClient(textMessage('{}', stopReason));
    await expect(generateParts(VALID_INPUT, { client })).rejects.toMatchObject({ status });
  });

  it.each(['pas du json', JSON.stringify({ autre: true })])('rejects an unreadable answer: %s', async (text) => {
    const { client } = fakeClient(textMessage(text));
    await expect(generateParts(VALID_INPUT, { client })).rejects.toMatchObject({ status: 502 });
  });

  it('maps SDK errors', async () => {
    const { client } = fakeClient(new Anthropic.APIConnectionError({ message: 'down' }));
    await expect(generateParts(VALID_INPUT, { client })).rejects.toMatchObject({ status: 502 });
    expect(consoleError).toHaveBeenCalled();
  });

  it('fails clearly without an API key', async () => {
    const saved = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      await expect(generateParts(VALID_INPUT)).rejects.toMatchObject({ status: 500 });
    } finally {
      if (saved !== undefined) process.env.ANTHROPIC_API_KEY = saved;
    }
  });
});

describe('toGenerationError', () => {
  const headers = new Headers();
  it.each([
    [new Anthropic.AuthenticationError(401, undefined, 'x', headers), 500],
    [new Anthropic.RateLimitError(429, undefined, 'x', headers), 429],
    [new Anthropic.BadRequestError(400, undefined, 'x', headers), 502],
    [new Anthropic.InternalServerError(500, undefined, 'x', headers), 502],
    [new Error('autre'), 500],
  ])('maps %p to status %p', (error, status) => {
    expect(toGenerationError(error).status).toBe(status);
  });

  it('keeps a GenerationError as is', () => {
    const error = new GenerationError('déjà clair', 418);
    expect(toGenerationError(error)).toBe(error);
  });
});

describe('handleGenerate', () => {
  const deps = (generate = jest.fn(() => Promise.resolve(RESULT))) => ({ generateParts: generate, appToken: TOKEN });

  it('returns the generated parts for a valid request', async () => {
    const generate = jest.fn(() => Promise.resolve(RESULT));

    const response = await handleGenerate(post(VALID_INPUT), deps(generate));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(RESULT);
    expect(generate).toHaveBeenCalledWith(VALID_INPUT, { signal: expect.any(AbortSignal) });
  });

  it('rejects a missing token before reading the body', async () => {
    const generate = jest.fn();
    const response = await handleGenerate(post(VALID_INPUT, {}), deps(generate));

    expect(response.status).toBe(401);
    expect(generate).not.toHaveBeenCalled();
  });

  it.each([
    ['invalid JSON', '{', 400],
    ['empty text', { ...VALID_INPUT, text: '   ' }, 400],
    ['bad granularity', { ...VALID_INPUT, granularity: 4 }, 400],
    ['oversized body', { ...VALID_INPUT, text: 'a'.repeat(MAX_BODY_BYTES) }, 413],
    ['oversized multibyte body', { ...VALID_INPUT, text: 'é'.repeat(MAX_BODY_BYTES / 2) }, 413],
    ['chunk index out of range', { ...VALID_INPUT, chunkIndex: 1, chunkCount: 1 }, 400],
  ])('rejects %s', async (_label, body, status) => {
    const response = await handleGenerate(post(body), deps());
    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toHaveProperty('error');
  });

  it('rejects a declared content-length above the limit', async () => {
    const request = post(VALID_INPUT, {
      authorization: `Bearer ${TOKEN}`,
      'content-length': String(MAX_BODY_BYTES + 1),
    });
    expect((await handleGenerate(request, deps())).status).toBe(413);
  });

  it('rejects an unreadable content-length', async () => {
    const request = post(VALID_INPUT, { authorization: `Bearer ${TOKEN}`, 'content-length': 'abc' });
    expect((await handleGenerate(request, deps())).status).toBe(413);
  });

  it('forwards a GenerationError status and message', async () => {
    const generate = jest.fn(() => Promise.reject(new GenerationError('Trop de demandes', 429)));
    const response = await handleGenerate(post(VALID_INPUT), deps(generate));

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toEqual({ error: 'Trop de demandes' });
  });

  it('hides unexpected errors behind a generic message', async () => {
    const generate = jest.fn(() => Promise.reject(new Error('stack interne')));
    const response = await handleGenerate(post(VALID_INPUT), deps(generate));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Erreur inattendue côté serveur.' });
    expect(consoleError).toHaveBeenCalled();
  });
});
