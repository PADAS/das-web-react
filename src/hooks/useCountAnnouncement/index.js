import { useEffect, useRef } from 'react';

import { announce } from '../../utils/announcer';

// The first count once active, such as once loaded, is a baseline, not read.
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
