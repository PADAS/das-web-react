import { useEffect, useRef } from 'react';

import { announce } from '../../utils/announcer';

// Reads the message when the count rises. While inactive, such as before the
// count loads or while its feature is off, the next count it gets is not read.
const useCountAnnouncement = (count, message, { isActive = true } = {}) => {
  const lastCountRef = useRef(isActive ? count : null);

  useEffect(() => {
    if (isActive) {
      if (lastCountRef.current !== null && count > lastCountRef.current) {
        announce(message);
      }

      lastCountRef.current = count;
    } else {
      lastCountRef.current = null;
    }
  }, [count, isActive, message]);
};

export default useCountAnnouncement;
