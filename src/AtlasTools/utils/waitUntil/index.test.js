import { mockStore } from '../../../__test-helpers/MockStore';

import waitUntil from './';

describe('AtlasTools - utils - waitUntil', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('resolves true at once when the predicate already holds', async () => {
    await expect(waitUntil(() => true, { timeoutMs: 100 })).resolves.toBe(true);
  });

  test('resolves true once a polled predicate holds', async () => {
    let isReady = false;
    const promise = waitUntil(() => isReady, { timeoutMs: 1000 });

    isReady = true;
    jest.advanceTimersByTime(50);

    await expect(promise).resolves.toBe(true);
  });

  test('checks the predicate on every store change', async () => {
    const store = mockStore({});
    const promise = waitUntil(() => store.getActions().length > 0, { store, timeoutMs: 1000 });

    store.dispatch({ type: 'ANYTHING' });

    await expect(promise).resolves.toBe(true);
  });

  test('resolves false after the timeout', async () => {
    const promise = waitUntil(() => false, { timeoutMs: 1000 });

    jest.advanceTimersByTime(1000);

    await expect(promise).resolves.toBe(false);
  });

  test('treats a predicate that throws as not holding', async () => {
    const promise = waitUntil(() => {
      throw new Error('Not there yet');
    }, { timeoutMs: 100 });

    jest.advanceTimersByTime(100);

    await expect(promise).resolves.toBe(false);
  });
});
