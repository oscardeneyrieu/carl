import { ApiError, apiBaseUrl, generateChunk, readApiEnvironment, type ApiEnvironment } from '@/lib/api';
import { parseIdParam } from '@/lib/route-params';
import { addDays, DAY_MS } from '@/lib/time';

jest.mock('expo-constants', () => ({ expoConfig: { hostUri: '192.168.1.20:8081' } }));

const ENV: ApiEnvironment = { appToken: 'jeton', hostUri: '192.168.1.20:8081', isWeb: false };
const REQUEST = { text: 'Texte', granularity: 2 as const, chunkIndex: 0, chunkCount: 1 };
const RESULT = { parts: [{ title: 'T', content: 'C', questions: [{ prompt: 'Q', answer: 'R' }] }] };

function jsonResponse(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response;
}

describe('apiBaseUrl', () => {
  it('prefers EXPO_PUBLIC_API_URL without trailing slash', () => {
    expect(apiBaseUrl({ ...ENV, apiUrl: ' http://pc:8081/ ' })).toBe('http://pc:8081');
  });

  it('uses the same origin on the web', () => {
    expect(apiBaseUrl({ ...ENV, isWeb: true })).toBe('');
  });

  it('falls back to the dev server address on a phone', () => {
    expect(apiBaseUrl(ENV)).toBe('http://192.168.1.20:8081');
  });

  it('explains what to set when no address is known', () => {
    expect(() => apiBaseUrl({ isWeb: false })).toThrow(/EXPO_PUBLIC_API_URL/);
  });
});

describe('readApiEnvironment', () => {
  it('reads the public variables and the dev server host', () => {
    expect(readApiEnvironment().hostUri).toBe('192.168.1.20:8081');
  });
});

describe('generateChunk', () => {
  it('posts the chunk with the bearer token and returns validated parts', async () => {
    const fetchImpl = jest.fn(() => Promise.resolve(jsonResponse(RESULT)));

    await expect(generateChunk(REQUEST, { env: ENV, fetchImpl })).resolves.toEqual(RESULT);

    expect(fetchImpl).toHaveBeenCalledWith('http://192.168.1.20:8081/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer jeton' },
      body: JSON.stringify(REQUEST),
      signal: undefined,
    });
  });

  it('requires the app token', async () => {
    await expect(generateChunk(REQUEST, { env: { ...ENV, appToken: undefined }, fetchImpl: jest.fn() })).rejects.toThrow(
      /EXPO_PUBLIC_APP_TOKEN/,
    );
  });

  it('shows the server message on an HTTP error', async () => {
    const fetchImpl = jest.fn(() => Promise.resolve(jsonResponse({ error: 'Jeton refusé' }, 401)));

    await expect(generateChunk(REQUEST, { env: ENV, fetchImpl })).rejects.toMatchObject({
      message: 'Jeton refusé',
      status: 401,
    });
  });

  it('falls back to the status when the error body is unreadable', async () => {
    const response = { ok: false, status: 502, json: () => Promise.reject(new Error('html')) } as Response;

    await expect(generateChunk(REQUEST, { env: ENV, fetchImpl: () => Promise.resolve(response) })).rejects.toThrow('(502)');
  });

  it('explains a network failure', async () => {
    const fetchImpl = jest.fn(() => Promise.reject(new TypeError('Network request failed')));

    await expect(generateChunk(REQUEST, { env: ENV, fetchImpl })).rejects.toThrow(/même Wi-Fi/);
  });

  it('rethrows the abort error when cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    const abort = new Error('aborted');

    await expect(
      generateChunk(REQUEST, { env: ENV, signal: controller.signal, fetchImpl: () => Promise.reject(abort) }),
    ).rejects.toBe(abort);
  });

  it('keeps a configuration error as is', async () => {
    await expect(generateChunk(REQUEST, { env: { appToken: 'x', isWeb: false }, fetchImpl: jest.fn() })).rejects.toBeInstanceOf(
      ApiError,
    );
  });

  it.each([
    ['unreadable JSON', { ok: true, status: 200, json: () => Promise.reject(new Error('x')) } as Response, /illisible/],
    ['unexpected shape', jsonResponse({ parts: [] }), /format inattendu/],
  ])('rejects an %s response', async (_label, response, message) => {
    await expect(generateChunk(REQUEST, { env: ENV, fetchImpl: () => Promise.resolve(response) })).rejects.toThrow(message);
  });
});

describe('parseIdParam', () => {
  it.each([
    ['12', 12],
    [['7', '8'], 7],
    ['0', null],
    ['abc', null],
    ['1.5', null],
    [undefined, null],
  ])('parses %p as %p', (value, expected) => {
    expect(parseIdParam(value)).toBe(expected);
  });
});

describe('addDays', () => {
  it('returns a new date shifted by whole days', () => {
    const start = new Date(0);
    expect(addDays(start, 2).getTime()).toBe(2 * DAY_MS);
    expect(start.getTime()).toBe(0);
  });
});
