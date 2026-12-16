import { useEffect, useRef } from 'react';

import { announce } from '../../utils/announcer';

// Reads the message when the count rises. While inactive, such as before the
// count loads or while its feature is off, the next count it gets is not read.
const useCountAnnouncement = (count, message, { isActive = true } = {}) => {
  const lastCountRef = useRef(isActive ? count : null);

  useEffect(() => {
    let cancelAnnouncement;

    if (isActive && lastCountRef.current !== null && count > lastCountRef.current) {
      cancelAnnouncement = announce(message);
    }

    lastCountRef.current = isActive ? count : null;

    // A count that changes again before it is read replaces its message.
    return cancelAnnouncement;
  }, [count, isActive, message]);
};

export default useCountAnnouncement;
