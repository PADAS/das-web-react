import { useCallback } from 'react';

import useLocalStorage from '../useLocalStorage';

export const STORAGE_KEY_PREFIX = 'featureTipSeen:';

// Remembered per browser; a new key shows the tip to everyone again.
const useOneTimeTip = (tipKey) => {
  const [wasSeen, setWasSeen] = useLocalStorage(`${STORAGE_KEY_PREFIX}${tipKey}`, false);

  const markSeen = useCallback(() => setWasSeen(true), [setWasSeen]);

  return [!wasSeen, markSeen];
};

export default useOneTimeTip;
