import { Redirect } from 'expo-router';

/** Étape 0 : l'accueil ouvre la galerie. Remplacé par les onglets à l'étape 1. */
export default function Index() {
  return <Redirect href="/gallery" />;
}
