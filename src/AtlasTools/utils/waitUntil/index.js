const POLL_INTERVAL_MS = 50;

const isTrue = (predicate) => {
  try {
    return !!predicate();
  } catch {
    return false;
  }
};

// Checked on each change of the store when given one, and polled otherwise.
const waitUntil = (predicate, timeoutMs, store) => new Promise((resolve) => {
  if (isTrue(predicate)) {
    resolve(true);
  } else {
    let intervalId, unsubscribe;

    const finish = (result) => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
      unsubscribe?.();
      resolve(result);
    };

    const timeoutId = setTimeout(() => finish(false), timeoutMs);

    if (store) {
      unsubscribe = store.subscribe(() => {
        if (isTrue(predicate)) finish(true);
      });
    } else {
      intervalId = setInterval(() => {
        if (isTrue(predicate)) finish(true);
      }, POLL_INTERVAL_MS);
    }
  }
});

export default waitUntil;
