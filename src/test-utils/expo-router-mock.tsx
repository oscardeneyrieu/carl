import { useEffect, type EffectCallback } from 'react';

/** Remplaçant d'expo-router pour les tests d'écran : navigation espionnée, focus = montage. */
export const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
};

export const expoRouterMock = {
  router: mockRouter,
  Stack: { Screen: () => null },
  useFocusEffect: (effect: EffectCallback) => {
    useEffect(effect, [effect]);
  },
};
