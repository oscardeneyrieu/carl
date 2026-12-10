import type { DemoDocument, DemoProgress, DemoTopic } from './demo-library-types';

/** Document d'une seule partie : titre, avancement, texte et paires question / réponse. */
function single(
  title: string,
  progress: DemoProgress,
  partTitle: string,
  content: string,
  questions: readonly (readonly [string, string])[],
): DemoDocument {
  return {
    title,
    progress,
    parts: [{ title: partTitle, content, questions: questions.map(([prompt, answer]) => ({ prompt, answer })) }],
  };
}

/** Second lot de la bibliothèque de test : d'autres disciplines, pour un réseau plus ramifié. */
export const DEMO_LIBRARY_EXTRA: readonly DemoTopic[] = [
  {
    name: 'Chimie',
    related: ['Physique', 'Biologie cellulaire'],
    documents: [
      single(
        'Le tableau périodique',
        'due',
        'Ranger les éléments',
        'Le **tableau périodique** range les éléments par numéro atomique, c’est-à-dire par nombre de protons. Dmitri **Mendeleïev** en publie une première version en 1869 et y laisse des cases vides pour des éléments encore inconnus. Les éléments d’une même colonne ont des propriétés chimiques voisines.',
        [
          [
            'Selon quoi les éléments sont-ils rangés dans le tableau périodique ?',
            'Selon leur numéro atomique, le nombre de protons.',
          ],
          ['Qui publie le premier tableau périodique, et en quelle année ?', 'Dmitri Mendeleïev, en 1869.'],
          ['Qu’ont en commun les éléments d’une même colonne ?', 'Des propriétés chimiques voisines.'],
        ],
      ),
      single(
        'Les liaisons chimiques',
        'read',
        'Partager ou céder des électrons',
        'Dans une **liaison covalente**, deux atomes partagent des électrons, comme les deux hydrogènes et l’oxygène de l’eau. Dans une **liaison ionique**, un atome cède des électrons à un autre : le sel de cuisine associe ainsi des ions sodium et chlorure.',
        [
          ['Que se passe-t-il dans une liaison covalente ?', 'Les deux atomes partagent des électrons.'],
          ['Quels ions forment le sel de cuisine ?', 'Des ions sodium et des ions chlorure.'],
        ],
      ),
      single(
        'Acides et bases',
        'unread',
        'L’échelle du pH',
        'Le **pH** mesure l’acidité d’une solution sur une échelle qui va en pratique de 0 à 14. Une solution neutre, comme l’eau pure à 25 °C, a un pH de 7 ; en dessous elle est acide, au-dessus elle est basique. Le jus de citron a un pH d’environ 2.',
        [
          ['Quel est le pH d’une solution neutre ?', '7.'],
          ['Une solution de pH 3 est-elle acide ou basique ?', 'Acide.'],
        ],
      ),
    ],
  },
  {
    name: 'Psychologie',
    related: ['Mémoire', 'Neurosciences', 'Philosophie'],
    documents: [
      single(
        'Les biais cognitifs',
        'due',
        'Des raccourcis qui trompent',
        'Un **biais cognitif** est une erreur de raisonnement systématique. Le **biais de confirmation** pousse à retenir surtout ce qui confirme ce que l’on croit déjà. L’**effet d’ancrage** fait dépendre une estimation du premier chiffre entendu, même quand il n’a aucun rapport.',
        [
          [
            'Qu’est-ce que le biais de confirmation ?',
            'La tendance à retenir surtout ce qui confirme ce que l’on croit déjà.',
          ],
          [
            'Qu’est-ce que l’effet d’ancrage ?',
            'Une estimation influencée par le premier chiffre entendu, même sans rapport.',
          ],
        ],
      ),
      single(
        'La motivation',
        'known',
        'Intrinsèque ou extrinsèque',
        'La **motivation intrinsèque** vient de l’intérêt pour l’activité elle-même ; la **motivation extrinsèque** vient d’une récompense ou d’une contrainte extérieure. Selon la théorie de l’autodétermination de Deci et Ryan, l’autonomie, la compétence et le lien aux autres nourrissent la première.',
        [
          ['D’où vient la motivation intrinsèque ?', 'De l’intérêt pour l’activité elle-même.'],
          [
            'Quels besoins nourrissent la motivation intrinsèque selon Deci et Ryan ?',
            'L’autonomie, la compétence et le lien aux autres.',
          ],
        ],
      ),
      single(
        'L’attention',
        'unread',
        'Un projecteur étroit',
        'L’attention fonctionne comme un projecteur : elle éclaire peu de choses à la fois. Dans l’expérience du **gorille invisible** de Simons et Chabris, près de la moitié des participants occupés à compter des passes ne remarquent pas une personne déguisée en gorille qui traverse la scène.',
        [
          [
            'Que montre l’expérience du gorille invisible ?',
            'Concentrés sur une tâche, beaucoup ne voient pas un événement pourtant évident.',
          ],
        ],
      ),
    ],
  },
  {
    name: 'Philosophie',
    related: ['Psychologie', 'Histoire'],
    documents: [
      single(
        'Socrate',
        'read',
        'Savoir qu’on ne sait rien',
        '**Socrate**, philosophe athénien du Ve siècle avant notre ère, n’a rien écrit : on le connaît surtout par les dialogues de son élève **Platon**. Sa méthode, la **maïeutique**, consiste à interroger son interlocuteur pour l’amener à découvrir lui-même les failles de ses idées.',
        [
          ['Par quel auteur connaît-on surtout Socrate ?', 'Par Platon, son élève.'],
          [
            'En quoi consiste la maïeutique ?',
            'Interroger l’autre pour qu’il découvre lui-même les failles de ses idées.',
          ],
        ],
      ),
      single(
        'Descartes et le doute',
        'due',
        'Je pense, donc je suis',
        'Dans le **Discours de la méthode** (1637), René **Descartes** décide de douter de tout ce qui peut l’être. Il découvre une certitude qui résiste au doute : s’il doute, il pense, et s’il pense, il existe. D’où la formule « je pense, donc je suis ».',
        [
          ['Dans quel ouvrage de 1637 Descartes expose-t-il sa méthode ?', 'Le Discours de la méthode.'],
          ['Quelle certitude résiste au doute de Descartes ?', 'Le fait qu’il pense, donc qu’il existe.'],
        ],
      ),
    ],
  },
  {
    name: 'Histoire',
    related: ['Philosophie', 'Économie'],
    documents: [
      single(
        'La Révolution française',
        'due',
        '1789',
        'Le **14 juillet 1789**, les Parisiens prennent la **Bastille**. Le 26 août suivant, l’Assemblée adopte la **Déclaration des droits de l’homme et du citoyen**, dont le premier article affirme que les hommes naissent et demeurent libres et égaux en droits. La monarchie est abolie en septembre 1792.',
        [
          ['Quel événement a lieu le 14 juillet 1789 ?', 'La prise de la Bastille.'],
          ['Quand la Déclaration des droits de l’homme et du citoyen est-elle adoptée ?', 'Le 26 août 1789.'],
          ['En quelle année la monarchie est-elle abolie ?', 'En 1792.'],
        ],
      ),
      single(
        'L’imprimerie',
        'known',
        'Gutenberg',
        'Vers **1450**, à Mayence, **Gutenberg** met au point l’imprimerie à caractères mobiles en métal. Sa Bible, achevée vers 1455, est l’un des premiers grands livres imprimés en Europe. Les livres deviennent moins chers et les idées circulent bien plus vite.',
        [
          ['Où et vers quand Gutenberg invente-t-il l’imprimerie à caractères mobiles ?', 'À Mayence, vers 1450.'],
          [
            'Quelle conséquence majeure a l’imprimerie ?',
            'Des livres moins chers et une circulation bien plus rapide des idées.',
          ],
        ],
      ),
      single(
        'La chute de Rome',
        'unread',
        '476',
        'On date traditionnellement la fin de l’**Empire romain d’Occident** de **476**, quand le chef germanique **Odoacre** dépose le dernier empereur, Romulus Augustule. L’Empire romain d’Orient, autour de Constantinople, dure encore près de mille ans, jusqu’en 1453.',
        [
          ['De quelle année date-t-on la fin de l’Empire romain d’Occident ?', 'De 476.'],
          ['Jusqu’à quand dure l’Empire romain d’Orient ?', 'Jusqu’en 1453, avec la prise de Constantinople.'],
        ],
      ),
    ],
  },
  {
    name: 'Économie',
    related: ['Histoire', 'Psychologie'],
    documents: [
      single(
        'L’offre et la demande',
        'read',
        'Le prix d’équilibre',
        'Sur un marché, la **demande** baisse quand le prix monte, tandis que l’**offre** augmente. Le **prix d’équilibre** est celui où les quantités offertes et demandées sont égales. Une pénurie fait monter le prix, un surplus le fait baisser.',
        [
          ['Qu’est-ce que le prix d’équilibre ?', 'Le prix où les quantités offertes et demandées sont égales.'],
          ['Que fait une pénurie au prix ?', 'Elle le fait monter.'],
        ],
      ),
      single(
        'L’inflation',
        'due',
        'Quand la monnaie perd de sa valeur',
        'L’**inflation** est la hausse générale et durable des prix : avec la même somme, on achète moins. Les banques centrales, comme la **Banque centrale européenne**, visent souvent une inflation d’environ 2 % par an et relèvent leurs taux d’intérêt pour la freiner.',
        [
          ['Qu’est-ce que l’inflation ?', 'Une hausse générale et durable des prix.'],
          [
            'Quel outil une banque centrale utilise-t-elle pour freiner l’inflation ?',
            'Elle relève ses taux d’intérêt.',
          ],
        ],
      ),
      single(
        'La monnaie',
        'unread',
        'Trois fonctions',
        'La **monnaie** remplit trois fonctions : elle sert d’**intermédiaire des échanges**, ce qui évite le troc ; d’**unité de compte**, pour comparer la valeur des biens ; et de **réserve de valeur**, pour épargner. Aujourd’hui, l’essentiel de la monnaie existe sous forme scripturale, sur des comptes bancaires.',
        [
          [
            'Quelles sont les trois fonctions de la monnaie ?',
            'Intermédiaire des échanges, unité de compte et réserve de valeur.',
          ],
          [
            'Sous quelle forme existe aujourd’hui l’essentiel de la monnaie ?',
            'Sous forme scripturale, sur des comptes bancaires.',
          ],
        ],
      ),
    ],
  },
];
