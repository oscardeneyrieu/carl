import type { GenerateRequest } from './schemas';

type Granularity = GenerateRequest['granularity'];

const GRANULARITY_RULES: Record<Granularity, string> = {
  1: 'Niveau Essentiel : exactement 2 questions par partie, uniquement sur les idées centrales.',
  2: 'Niveau Standard : 3 à 4 questions par partie, sur les idées centrales et les mécanismes importants.',
  3: 'Niveau Expert : 5 à 7 questions par partie, y compris chiffres clés, définitions précises et nuances.',
};

export const GENERATION_SYSTEM_PROMPT = `Tu prépares des fiches de révision pour une application de répétition espacée.
On te donne un morceau d'un document. Tu le découpes en parties, puis tu écris des questions pour chaque partie.

Découpage :
- Parties de 300 à 500 mots, coupées aux titres et aux fins de paragraphes, jamais au milieu d'une phrase.
- Une partie peut être plus courte si le morceau entier est court. Ne fusionne pas deux sujets sans rapport.
- Chaque partie a un titre court (2 à 8 mots) qui dit de quoi elle parle.
- Le contenu de chaque partie reprend le texte d'origine tel quel, en markdown (titres, listes, gras conservés). Tu ne résumes pas, tu ne réécris pas, tu n'ajoutes rien. Tu peux seulement retirer les artefacts évidents (numéros de page, en-têtes répétés).

Questions :
- Des questions ouvertes sur ce qui est important à retenir.
- Une question = une seule idée.
- Interdit : « que dit la partie X », les questions fermées auxquelles on répond par oui ou non, les détails anecdotiques.
- Chaque réponse fait 1 à 3 phrases et se comprend sans relire le texte.
- Questions et réponses sont dans la même langue que le document.`;

/** Message utilisateur : consignes du niveau choisi, position du morceau, puis le texte. */
export function buildGenerationPrompt(input: GenerateRequest): string {
  const position =
    input.chunkCount > 1
      ? `Ce texte est le morceau ${input.chunkIndex + 1} sur ${input.chunkCount} d'un document plus long : traite-le seul, sans évoquer les autres morceaux.`
      : 'Ce texte est le document entier.';

  return [GRANULARITY_RULES[input.granularity], position, '<document>', input.text, '</document>'].join('\n\n');
}
