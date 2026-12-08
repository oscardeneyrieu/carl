import { renderHook, waitFor } from '@testing-library/react-native';

import { useDatabase } from '@/db/use-database';

const mockPrepare = jest.fn();

jest.mock('@/db/prepare-database', () => ({ prepareDatabase: () => mockPrepare() }));

beforeEach(() => {
  mockPrepare.mockReset();
});

describe('useDatabase', () => {
  it('is ready once the database is prepared', async () => {
    mockPrepare.mockResolvedValue(undefined);

    const { result } = await renderHook(() => useDatabase());

    await waitFor(() => expect(result.current).toEqual({ state: 'ready' }));
  });

  it('reports a failure with its cause', async () => {
    mockPrepare.mockRejectedValue(new Error('disque plein'));

    const { result } = await renderHook(() => useDatabase());

    await waitFor(() => expect(result.current.state).toBe('error'));
    expect(result.current).toMatchObject({ message: expect.stringContaining('disque plein') });
  });

  it('ignores the result after unmount', async () => {
    let finish!: () => void;
    mockPrepare.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const { result, unmount } = await renderHook(() => useDatabase());

    await unmount();
    finish();

    expect(result.current).toEqual({ state: 'loading' });
  });
});
