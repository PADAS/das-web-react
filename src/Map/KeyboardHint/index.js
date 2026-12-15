import { useContext, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { MapContext } from '../../MapContext';

import * as styles from './styles.module.scss';

const KeyboardHint = ({ className = '', ...otherProps }) => {
  const { t } = useTranslation('map-controls', { keyPrefix: 'map.keyboardHint' });

  const map = useContext(MapContext);

  const hintId = useId();

  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    if (map) {
      const canvas = map.getCanvas();

      // A click focuses the canvas too, but only keyboard users need the hint.
      const onFocus = () => setIsShown(canvas.matches(':focus-visible'));
      const onBlur = () => setIsShown(false);

      canvas.setAttribute('aria-describedby', hintId);
      canvas.addEventListener('focus', onFocus);
      canvas.addEventListener('blur', onBlur);

      return () => {
        canvas.removeAttribute('aria-describedby');
        canvas.removeEventListener('focus', onFocus);
        canvas.removeEventListener('blur', onBlur);
      };
    }
  }, [hintId, map]);

  return <p className={`${styles.keyboardHint} ${className}`} hidden={!isShown} id={hintId} {...otherProps}>
    {t('message')}
  </p>;
};

export default KeyboardHint;
