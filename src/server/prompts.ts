import { TOPIC_SAMPLE_CHARS } from './config';
import type { AnalyzeRequest, GenerateRequest, KeyConcept } from './schemas';

type Granularity = GenerateRequest['granularity'];

const GRANULARITY_RULES: Record<Granularity, string> = {
  1: 'Niveau Essentiel : exactement 2 questions par partie, uniquement sur les idées centrales.',
  2: 'Niveau Standard : 3 à 4 questions par partie, sur les idées centrales et les mécanismes importants.',
  3: 'Niveau Expert : 5 à 7 questions par partie, y compris chiffres clés, définitions précises et nuances.',
};

export const GENERATION_SYSTEM_PROMPT = `Tu prépares des fiches de révision pour une application de répétition espacée.
On te donne un morceau d'un document. Tu le découpes en parties, puis tu écris des questions pour chaque partie.
Les questions sont posées au lecteur juste après qu'il a lu la partie, dans le texte même.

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
- Questions et réponses sont dans la même langue que le document.

Notions socles :
- On peut te donner une liste de notions que la suite du document réutilise comme acquises.
- Si une partie introduit, définit ou explique l'une de ces notions, au moins une de ses questions porte sur cette notion, en plus du nombre demandé si besoin. Le lecteur doit pouvoir la redonner avec ses mots, parce qu'il en aura besoin plus loin.
- Ne pose pas de question sur une notion qu'une partie ne fait que mentionner sans l'expliquer.`;

function conceptList(concepts: readonly KeyConcept[]): string {
  return concepts.map((concept) => `- ${concept.term} : ${concept.reason}`).join('\n');
}

/** Message utilisateur : consignes du niveau choisi, position du morceau, notions socles, puis le texte. */
export function buildGenerationPrompt(input: GenerateRequest): string {
  const position =
    input.chunkCount > 1
      ? `Ce texte est le morceau ${input.chunkIndex + 1} sur ${input.chunkCount} d'un document plus long.`
      : 'Ce texte est le document entier.';
  const concepts =
    input.keyConcepts && input.keyConcepts.length > 0
      ? ['Notions socles du document (réutilisées plus loin comme acquises) :', conceptList(input.keyConcepts)].join('\n')
      : null;

  return [GRANULARITY_RULES[input.granularity], position, concepts, '<document>', input.text, '</document>']
    .filter((block): block is string => block !== null)
    .join('\n\n');
}

export const TOPIC_SYSTEM_PROMPT = `Tu ranges des documents d'étude par sujet pour une application de révision.
On te donne le début d'un document et la liste des sujets déjà créés par l'utilisateur.

- title : un titre court et clair pour le document (3 à 10 mots), dans sa langue.
- topicName : le sujet du document, en 1 à 4 mots (ex. « Neurosciences », « Droit des contrats »). Si un sujet existant convient, reprends exactement son nom et mets isExistingTopic à true. Sinon propose un nouveau nom et mets isExistingTopic à false. Préfère un sujet assez large pour regrouper plusieurs documents.
- relatedTopics : les sujets existants proches de ce document (noms exacts de la liste), sans le sujet choisi. Liste vide si aucun.`;

/** Début du document et sujets existants, pour Haiku. */
export function buildTopicPrompt(input: AnalyzeRequest): string {
  const topics = input.existingTopics.length > 0 ? input.existingTopics.map((name) => `- ${name}`).join('\n') : '(aucun)';
  return ['Sujets existants :', topics, '<debut_du_document>', input.text.slice(0, TOPIC_SAMPLE_CHARS), '</debut_du_document>'].join(
    '\n\n',
  );
}

export const CONCEPTS_SYSTEM_PROMPT = `Tu lis un document d'étude en entier pour préparer des questions de révision.
Repère les notions socles : des termes, définitions, mécanismes ou personnes qui sont introduits ou expliqués à un endroit du document, puis réutilisés plus loin comme s'ils étaient acquis, sans être réexpliqués.

- Ne garde que les notions dont la compréhension de la suite dépend vraiment. Au plus 30, les plus importantes d'abord.
- term : le terme tel qu'il apparaît dans le document (court).
- reason : en une phrase, où il réapparaît et pourquoi il faut l'avoir retenu.
- Même langue que le document. Liste vide si le document n'a pas de telles notions.`;

/** Le document entier, pour Sonnet. */
export function buildConceptsPrompt(input: AnalyzeRequest): string {
  return ['<document>', input.text, '</document>'].join('\n\n');
}
