import { memo, useState } from 'react';

// Silent until loaded, so a count that loads with the page is not read.
const CountAnnouncer = ({ count, isLoaded = true, message }) => {
  const [lastCount, setLastCount] = useState(isLoaded ? count : null);
  const [announcement, setAnnouncement] = useState('');

  if (isLoaded && count !== lastCount) {
    setLastCount(count);

    if (lastCount !== null) setAnnouncement(count > lastCount ? message : '');
  }

  return <span className="sr-only" role="status">{announcement}</span>;
};

export default memo(CountAnnouncer);
