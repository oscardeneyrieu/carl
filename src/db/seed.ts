import { countTopics, createDocument, findOrCreateTopic, getSettings, type NewPart } from './repositories';
import type { CarlDb } from './types';

export const SEED_TOPIC_NAME = 'Exemple';
export const SEED_DOCUMENT_TITLE = 'Pourquoi on oublie, et comment retenir';

/** Texte d'exemple et questions pré-écrites : de quoi tester la lecture sans clé API. */
export const seedParts: readonly NewPart[] = [
  {
    title: 'La courbe de l’oubli',
    content: [
      'À la fin du XIXe siècle, le psychologue allemand Hermann Ebbinghaus apprend par cœur des listes de syllabes sans signification, puis mesure combien il en retient au fil du temps. Il choisit des syllabes absurdes pour que ses connaissances préalables ne faussent pas la mesure.',
      'Son constat est net : l’oubli est très rapide juste après l’apprentissage, puis ralentit. Une grande partie de ce qui vient d’être appris disparaît en quelques heures ou quelques jours, tandis que ce qui reste s’efface ensuite beaucoup plus lentement. Tracée sur un graphique, cette perte forme une courbe qui plonge puis s’aplatit : la **courbe de l’oubli**.',
      'Ebbinghaus remarque aussi que réapprendre une liste déjà oubliée va plus vite que la première fois. Une trace subsiste donc, même quand on ne parvient plus à se souvenir. C’est cette « économie au réapprentissage » qui rend les révisions efficaces : chacune repart d’une trace existante au lieu de repartir de zéro.',
    ].join('\n\n'),
    questions: [
      {
        prompt: 'Quelle forme prend la courbe de l’oubli décrite par Ebbinghaus ?',
        answer:
          'L’oubli est très rapide juste après l’apprentissage puis ralentit : la courbe plonge d’abord, puis s’aplatit.',
      },
      {
        prompt: 'Pourquoi Ebbinghaus utilisait-il des syllabes sans signification ?',
        answer: 'Pour que ses connaissances préalables n’influencent pas la mesure de ce qu’il retenait.',
      },
      {
        prompt: 'Qu’appelle-t-on l’économie au réapprentissage ?',
        answer:
          'Réapprendre quelque chose d’oublié va plus vite que la première fois, car une trace en mémoire subsiste.',
      },
      {
        prompt: 'En quoi l’économie au réapprentissage rend-elle les révisions utiles ?',
        answer: 'Chaque révision s’appuie sur une trace existante au lieu de repartir de zéro, donc elle coûte moins d’effort.',
      },
    ],
  },
  {
    title: 'Espacer et se tester',
    content: [
      'Deux techniques ressortent des recherches qui ont suivi. La première est la **répétition espacée** : plutôt que de tout revoir le même jour, on révise à des intervalles de plus en plus longs, par exemple le lendemain, une semaine plus tard, puis un mois plus tard. Chaque révision intervient au moment où le souvenir commence à faiblir, ce qui le consolide durablement.',
      'La seconde est la **récupération active** : se poser une question et chercher la réponse de mémoire, avant de la vérifier. Cet effort de rappel renforce davantage le souvenir que la simple relecture, qui donne une impression de maîtrise sans entraîner la mémoire.',
      'Combinées, ces deux techniques donnent une méthode simple : lire une fois attentivement, puis répondre régulièrement à des questions courtes, en espaçant de plus en plus les séances pour ce que l’on sait déjà.',
    ].join('\n\n'),
    questions: [
      {
        prompt: 'Qu’est-ce que la répétition espacée ?',
        answer:
          'Réviser à des intervalles de plus en plus longs, au moment où le souvenir commence à faiblir, plutôt que tout revoir d’un coup.',
      },
      {
        prompt: 'Pourquoi la récupération active est-elle plus efficace que la relecture ?',
        answer:
          'Chercher la réponse de mémoire entraîne le rappel et renforce le souvenir, alors que relire donne seulement une impression de maîtrise.',
      },
      {
        prompt: 'Quelle méthode simple combine les deux techniques ?',
        answer:
          'Lire une fois attentivement, puis répondre régulièrement à des questions courtes en espaçant de plus en plus les séances.',
      },
    ],
  },
];

/** Remplit une base vide (aucun sujet) avec l'exemple. Sans effet ensuite. */
export function seedIfEmpty(db: CarlDb, now: Date): boolean {
  return db.transaction((tx) => {
    getSettings(tx);
    if (countTopics(tx) > 0) return false;

    const topic = findOrCreateTopic(tx, SEED_TOPIC_NAME, now);
    createDocument(
      tx,
      { topicId: topic.id, title: SEED_DOCUMENT_TITLE, sourceType: 'text', granularity: 2, parts: seedParts },
      now,
    );
    return true;
  });
}
