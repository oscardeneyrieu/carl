import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * Lit la base au premier rendu puis à chaque retour sur l'écran (après un import,
 * une modification…). `read` doit être stable : enveloppe-le dans useCallback.
 */
export function useFocusedQuery<T>(read: () => T): { data: T; refresh: () => void } {
  const [data, setData] = useState(read);
  const refresh = useCallback(() => setData(read()), [read]);
  useFocusEffect(refresh);
  return { data, refresh };
}
