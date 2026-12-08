import { act, renderHook } from '@testing-library/react';

import useOneTimeTip, { STORAGE_KEY_PREFIX } from './';

describe('useOneTimeTip', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test('shows a tip that was never seen', () => {
    const { result } = renderHook(() => useOneTimeTip('atlas'));

    expect(result.current[0]).toBe(true);
  });

  test('stops showing a tip once it is marked seen, across remounts', () => {
    const { result, unmount } = renderHook(() => useOneTimeTip('atlas'));

    act(() => result.current[1]());

    expect(result.current[0]).toBe(false);
    expect(window.localStorage.getItem(`${STORAGE_KEY_PREFIX}atlas`)).toBe('true');

    unmount();
    const { result: remountedResult } = renderHook(() => useOneTimeTip('atlas'));

    expect(remountedResult.current[0]).toBe(false);
  });

  test('keeps each tip key separate', () => {
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}atlas`, 'true');

    const { result } = renderHook(() => useOneTimeTip('patrolSchemas'));

    expect(result.current[0]).toBe(true);
  });
});
