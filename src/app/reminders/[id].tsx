import { useLocalSearchParams } from 'expo-router';

import { RemindersSetupScreen } from '@/features/reminders/reminders-setup-screen';
import { parseIdParam } from '@/lib/route-params';

export default function RemindersRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Un identifiant invalide affiche « Document introuvable » au lieu de planter.
  return <RemindersSetupScreen documentId={parseIdParam(id) ?? 0} />;
}
