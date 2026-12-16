import { useEffect } from 'react';

import { announce, LOADING_ANNOUNCEMENT_DELAY } from '../utils/announcer';

// A loader shown again on each search or filter, such as a feed's, stays
// silent unless the wait is long enough to notice.
const LoadingStatus = ({ children = null, label, ...otherProps }) => {
  useEffect(() => announce(label, { delay: LOADING_ANNOUNCEMENT_DELAY }), [label]);

  return <div {...otherProps}>
    {children}

    <span className="sr-only">{label}</span>
  </div>;
};

export default LoadingStatus;
