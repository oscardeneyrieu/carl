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
