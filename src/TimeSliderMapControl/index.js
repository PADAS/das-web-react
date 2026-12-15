import { memo } from 'react';
import { flushSync } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as TimeSliderIcon } from '../common/images/icons/timeslider-icon.svg';

import { MAP_INTERACTION_CATEGORY, trackEventFactory } from '../utils/analytics';
import { setTimeSliderState } from '../ducks/timeslider';
import { TIME_SLIDER_ID, TIME_SLIDER_MAP_CONTROL_ID, TIME_SLIDER_RANGE_ID } from '../constants';

import * as styles from './styles.module.scss';

const mapInteractionTracker = trackEventFactory(MAP_INTERACTION_CATEGORY);

const TimeSliderMapControl = () => {
  const dispatch = useDispatch();
  const { t } = useTranslation('components', { keyPrefix: 'timeSlider.timeSliderMapControl' });

  const active = useSelector((state) => state.view.timeSliderState.active);
  const dateSet = useSelector((state) => !!state.view.timeSliderState.virtualDate);

  const toggleState = () => {
    flushSync(() => dispatch(setTimeSliderState(!active)));

    // The slider sits far from its control in the tab order, so opening it
    // takes the focus there.
    if (!active) {
      document.getElementById(TIME_SLIDER_RANGE_ID)?.focus();
    }

    mapInteractionTracker.track(`${!active ? 'Open' : 'Close'} 'Time Slider' control`);
  };

  return <button
    aria-controls={active ? TIME_SLIDER_ID : undefined}
    aria-expanded={active}
    aria-label={t('buttonLabel')}
    className={styles.mapControl}
    id={TIME_SLIDER_MAP_CONTROL_ID}
    onClick={toggleState}
    title={t('buttonLabel')}
    type="button"
  >
    <TimeSliderIcon
      aria-hidden="true"
      className={`${styles.icon} ${active ? styles.activeIcon : ''} ${dateSet ? styles.warningIcon : ''}`}
    />
  </button>;
};

export default memo(TimeSliderMapControl);
