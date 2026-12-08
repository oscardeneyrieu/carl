import { useLocalSearchParams } from 'expo-router';

import { QuestionEditScreen } from '@/features/reading/question-edit-screen';
import { parseIdParam } from '@/lib/route-params';

export default function QuestionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <QuestionEditScreen questionId={parseIdParam(id) ?? 0} />;
}
