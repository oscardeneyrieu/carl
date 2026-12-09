import { useLocalSearchParams } from 'expo-router';

import { TopicScreen } from '@/features/topic/topic-screen';
import { parseIdParam } from '@/lib/route-params';

export default function TopicRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Un identifiant invalide (lien malformé) affiche « Sujet introuvable » au lieu de planter.
  return <TopicScreen topicId={parseIdParam(id) ?? 0} />;
}
