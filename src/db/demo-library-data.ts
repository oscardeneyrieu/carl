import type { NewPart } from './repositories';

/**
 * Avancement d'un document de test :
 * - `unread` : jamais ouvert ;
 * - `due` : lu il y a trois jours, ses questions attendent une révision ;
 * - `read` : lu aujourd'hui, première révision demain ;
 * - `known` : lu puis réussi une fois, prochaine révision dans une semaine.
 */
export type DemoProgress = 'unread' | 'due' | 'read' | 'known';

export interface DemoDocument {
  title: string;
  progress: DemoProgress;
  parts: readonly NewPart[];
}

export interface DemoTopic {
  name: string;
  /** Sujets proches : les liens entre amas du graphe. */
  related: readonly string[];
  documents: readonly DemoDocument[];
}

/** Bibliothèque de test : plusieurs sujets reliés, pour voir le réseau se ramifier. */
export const DEMO_LIBRARY: readonly DemoTopic[] = [
  {
    name: 'Neurosciences',
    related: ['Mémoire', 'Biologie cellulaire', 'Sommeil'],
    documents: [
      {
        title: 'Le neurone',
        progress: 'due',
        parts: [
          {
            title: 'Anatomie d’un neurone',
            content:
              'Un neurone reçoit des signaux par ses **dendrites**, les intègre dans son corps cellulaire, puis transmet un signal électrique le long de son **axone**. Au bout de l’axone, des terminaisons passent le message aux cellules suivantes.',
            questions: [
              { prompt: 'Par où un neurone reçoit-il les signaux ?', answer: 'Par ses dendrites.' },
              {
                prompt: 'Quel prolongement transmet le signal vers les autres cellules ?',
                answer: 'L’axone, jusqu’à ses terminaisons.',
              },
            ],
          },
          {
            title: 'Le potentiel d’action',
            content:
              'Quand la stimulation dépasse un seuil, le neurone déclenche un **potentiel d’action** : une brève inversion de la tension de sa membrane qui se propage le long de l’axone. C’est une réponse en tout ou rien : son amplitude ne dépend pas de la force du stimulus.',
            questions: [
              {
                prompt: 'Que signifie « tout ou rien » pour le potentiel d’action ?',
                answer: 'Il se déclenche seulement au-delà d’un seuil, et toujours avec la même amplitude.',
              },
            ],
          },
        ],
      },
      {
        title: 'La synapse',
        progress: 'known',
        parts: [
          {
            title: 'Transmission chimique',
            content:
              'La **synapse** est la zone de contact entre deux neurones. Le neurone émetteur libère des **neurotransmetteurs** dans un petit espace, la fente synaptique ; ils se fixent sur des récepteurs du neurone suivant et modifient son activité.',
            questions: [
              { prompt: 'Comment appelle-t-on l’espace entre deux neurones ?', answer: 'La fente synaptique.' },
              {
                prompt: 'Que libère le neurone émetteur dans la synapse ?',
                answer: 'Des neurotransmetteurs, qui se fixent sur les récepteurs du neurone suivant.',
              },
            ],
          },
        ],
      },
      {
        title: 'La plasticité cérébrale',
        progress: 'read',
        parts: [
          {
            title: 'Un cerveau qui se remodèle',
            content:
              'Les connexions entre neurones se renforcent quand elles servent souvent et s’affaiblissent sinon : c’est la **plasticité synaptique**. On la résume souvent par la formule de Hebb : « des neurones qui s’activent ensemble se connectent ensemble ».',
            questions: [
              {
                prompt: 'Qu’est-ce que la plasticité synaptique ?',
                answer: 'Le renforcement des connexions utilisées souvent et l’affaiblissement des autres.',
              },
              {
                prompt: 'Que dit la formule associée à Hebb ?',
                answer: 'Des neurones qui s’activent ensemble se connectent ensemble.',
              },
            ],
          },
        ],
      },
      {
        title: 'Neurotransmetteurs',
        progress: 'unread',
        parts: [
          {
            title: 'Quelques messagers',
            content:
              'La **dopamine** intervient dans la motivation et le mouvement, la **sérotonine** dans l’humeur et le sommeil, l’**acétylcholine** dans la contraction musculaire et l’attention. Le **GABA** est le principal neurotransmetteur inhibiteur du cerveau.',
            questions: [
              {
                prompt: 'Quel est le principal neurotransmetteur inhibiteur du cerveau ?',
                answer: 'Le GABA.',
              },
              {
                prompt: 'Quel neurotransmetteur est lié à la contraction musculaire ?',
                answer: 'L’acétylcholine.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Mémoire',
    related: ['Neurosciences', 'Sommeil', 'Exemple'],
    documents: [
      {
        title: 'La mémoire de travail',
        progress: 'due',
        parts: [
          {
            title: 'Une capacité limitée',
            content:
              'La **mémoire de travail** garde quelques informations disponibles pendant qu’on s’en sert, comme un numéro le temps de le composer. Sa capacité est faible : on estime souvent qu’elle tient environ quatre éléments à la fois.',
            questions: [
              {
                prompt: 'À quoi sert la mémoire de travail ?',
                answer: 'À garder quelques informations disponibles le temps de s’en servir.',
              },
              {
                prompt: 'Combien d’éléments tient-elle environ à la fois ?',
                answer: 'Environ quatre.',
              },
            ],
          },
        ],
      },
      {
        title: 'Encodage et consolidation',
        progress: 'known',
        parts: [
          {
            title: 'De l’expérience au souvenir',
            content:
              'Retenir passe par trois étapes : l’**encodage**, quand l’information est saisie ; la **consolidation**, quand la trace se stabilise au fil des heures et des nuits ; puis la **récupération**, quand on va la rechercher. L’**hippocampe** joue un rôle clé dans la consolidation.',
            questions: [
              {
                prompt: 'Quelles sont les trois étapes de la mémorisation ?',
                answer: 'L’encodage, la consolidation et la récupération.',
              },
              {
                prompt: 'Quelle structure du cerveau est clé pour la consolidation ?',
                answer: 'L’hippocampe.',
              },
            ],
          },
        ],
      },
      {
        title: 'L’effet de test',
        progress: 'unread',
        parts: [
          {
            title: 'Se tester pour apprendre',
            content:
              'Répondre à une question renforce plus le souvenir que relire la même information : c’est l’**effet de test**. Il fonctionne même quand on se trompe, à condition de vérifier ensuite la bonne réponse.',
            questions: [
              {
                prompt: 'Qu’est-ce que l’effet de test ?',
                answer: 'Se tester renforce davantage le souvenir que relire.',
              },
              {
                prompt: 'Que faut-il faire après une erreur pour en profiter ?',
                answer: 'Vérifier la bonne réponse.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Sommeil',
    related: ['Mémoire', 'Neurosciences'],
    documents: [
      {
        title: 'Les cycles du sommeil',
        progress: 'due',
        parts: [
          {
            title: 'Une nuit en cycles',
            content:
              'Une nuit enchaîne quatre à six **cycles** d’environ 90 minutes. Chacun passe par le sommeil léger, le **sommeil profond** puis le **sommeil paradoxal**, celui des rêves les plus vifs. Le sommeil profond domine en début de nuit, le paradoxal en fin de nuit.',
            questions: [
              { prompt: 'Combien dure environ un cycle de sommeil ?', answer: 'Environ 90 minutes.' },
              {
                prompt: 'Quel sommeil domine en fin de nuit ?',
                answer: 'Le sommeil paradoxal.',
              },
            ],
          },
        ],
      },
      {
        title: 'Le rythme circadien',
        progress: 'read',
        parts: [
          {
            title: 'L’horloge interne',
            content:
              'Notre corps suit une horloge d’environ 24 heures, le **rythme circadien**, réglée surtout par la lumière. Le soir, l’obscurité favorise la sécrétion de **mélatonine**, qui prépare à l’endormissement.',
            questions: [
              {
                prompt: 'Quel signal règle surtout le rythme circadien ?',
                answer: 'La lumière.',
              },
              {
                prompt: 'Quelle hormone prépare à l’endormissement ?',
                answer: 'La mélatonine.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Biologie cellulaire',
    related: ['Neurosciences'],
    documents: [
      {
        title: 'La cellule',
        progress: 'known',
        parts: [
          {
            title: 'L’unité du vivant',
            content:
              'Tous les êtres vivants sont faits de **cellules**. Une membrane les délimite ; chez les eucaryotes, l’ADN est rangé dans un **noyau**, alors que les bactéries, des procaryotes, n’en ont pas.',
            questions: [
              {
                prompt: 'Quelle différence majeure sépare eucaryotes et procaryotes ?',
                answer: 'Les eucaryotes ont un noyau qui contient l’ADN ; les procaryotes n’en ont pas.',
              },
            ],
          },
        ],
      },
      {
        title: 'L’ADN',
        progress: 'due',
        parts: [
          {
            title: 'La double hélice',
            content:
              'L’**ADN** est une double hélice formée de deux brins. Quatre bases s’y apparient toujours de la même façon : l’adénine avec la thymine, la guanine avec la cytosine. L’ordre de ces bases porte l’information génétique.',
            questions: [
              { prompt: 'Avec quelle base s’apparie l’adénine ?', answer: 'Avec la thymine.' },
              {
                prompt: 'Où se trouve l’information génétique dans l’ADN ?',
                answer: 'Dans l’ordre des bases.',
              },
            ],
          },
        ],
      },
      {
        title: 'La mitochondrie',
        progress: 'unread',
        parts: [
          {
            title: 'La centrale de la cellule',
            content:
              'La **mitochondrie** produit l’essentiel de l’énergie de la cellule sous forme d’**ATP**, grâce à la respiration cellulaire. Elle possède son propre ADN, trace d’une ancienne bactérie intégrée à la cellule.',
            questions: [
              {
                prompt: 'Sous quelle forme la mitochondrie fournit-elle l’énergie ?',
                answer: 'Sous forme d’ATP.',
              },
              {
                prompt: 'Que suggère la présence d’un ADN propre dans la mitochondrie ?',
                answer: 'Qu’elle descend d’une ancienne bactérie intégrée à la cellule.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Astronomie',
    related: ['Physique'],
    documents: [
      {
        title: 'Le système solaire',
        progress: 'read',
        parts: [
          {
            title: 'Huit planètes',
            content:
              'Huit planètes tournent autour du Soleil. Les quatre plus proches, **Mercure, Vénus, la Terre et Mars**, sont rocheuses ; les quatre suivantes, **Jupiter, Saturne, Uranus et Neptune**, sont des géantes. Jupiter est la plus grande.',
            questions: [
              { prompt: 'Quelle est la plus grande planète du système solaire ?', answer: 'Jupiter.' },
              {
                prompt: 'Quelles sont les quatre planètes rocheuses ?',
                answer: 'Mercure, Vénus, la Terre et Mars.',
              },
            ],
          },
        ],
      },
      {
        title: 'La vie des étoiles',
        progress: 'unread',
        parts: [
          {
            title: 'De la naissance à la fin',
            content:
              'Une étoile brille grâce à la **fusion nucléaire** de l’hydrogène en hélium dans son cœur. Sa masse décide de sa fin : une étoile comme le Soleil deviendra une **naine blanche**, une étoile bien plus massive peut finir en supernova.',
            questions: [
              {
                prompt: 'Quelle réaction fait briller une étoile ?',
                answer: 'La fusion nucléaire de l’hydrogène en hélium.',
              },
              {
                prompt: 'Que deviendra le Soleil en fin de vie ?',
                answer: 'Une naine blanche.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Physique',
    related: ['Astronomie'],
    documents: [
      {
        title: 'La lumière',
        progress: 'due',
        parts: [
          {
            title: 'Une vitesse limite',
            content:
              'Dans le vide, la lumière parcourt environ **300 000 km par seconde** ; rien ne va plus vite. Elle met un peu plus de huit minutes pour venir du Soleil jusqu’à la Terre.',
            questions: [
              {
                prompt: 'Quelle est la vitesse de la lumière dans le vide ?',
                answer: 'Environ 300 000 km par seconde.',
              },
              {
                prompt: 'Combien de temps met la lumière du Soleil pour atteindre la Terre ?',
                answer: 'Un peu plus de huit minutes.',
              },
            ],
          },
        ],
      },
      {
        title: 'La gravitation',
        progress: 'known',
        parts: [
          {
            title: 'Newton',
            content:
              'Selon **Newton**, deux corps s’attirent avec une force proportionnelle à leurs masses et inversement proportionnelle au carré de leur distance. La même loi explique la chute d’une pomme et l’orbite de la Lune.',
            questions: [
              {
                prompt: 'Comment la force de gravitation varie-t-elle avec la distance ?',
                answer: 'Elle est inversement proportionnelle au carré de la distance.',
              },
            ],
          },
        ],
      },
    ],
  },
];
