import { useLocalSearchParams } from 'expo-router';

import { ReviewScreen } from '@/features/review/review-screen';
import { parseIdParam } from '@/lib/route-params';

/** « Réviser ce sujet » : la séance de Réviser, limitée aux questions du sujet. */
export default function TopicReviewRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReviewScreen topicId={parseIdParam(id) ?? 0} />;
}
