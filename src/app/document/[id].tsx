import { useLocalSearchParams } from 'expo-router';

import { ReadingScreen } from '@/features/reading/reading-screen';
import { parseIdParam } from '@/lib/route-params';

export default function DocumentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Un identifiant invalide (lien malformé) affiche « Document introuvable » au lieu de planter.
  return <ReadingScreen documentId={parseIdParam(id) ?? 0} />;
}
