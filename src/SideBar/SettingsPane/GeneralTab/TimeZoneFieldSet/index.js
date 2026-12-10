import { useId } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { getTimeZoneCity, isBrowserTimeZone } from '../../../../utils/datetime';
import getWindowLocation from '../../../../utils/getWindowLocation';
import persistor from '../../../../persistor';
import { SETTINGS_CATEGORY, trackEventFactory } from '../../../../utils/analytics';
import { updateUserPreferences } from '../../../../ducks/user-preferences';

import * as styles from '../../styles.module.scss';

const settingsTracker = trackEventFactory(SETTINGS_CATEGORY);

const TimeZoneFieldSet = () => {
  const dispatch = useDispatch();
  const { t } = useTranslation('components', { keyPrefix: 'sideBar.settingsPane.generalTab.timeZoneFieldSet' });

  const displayTimeZone = useSelector((state) => state.view.userPreferences.displayTimeZone);
  const serverTimeZoneName = useSelector((state) => state.view.systemConfig.serverTimeZoneName);

  const checkboxId = useId();
  const descriptionId = useId();

  const onSiteTimeZoneCheckboxChange = async (event) => {
    dispatch(updateUserPreferences({ displayTimeZone: event.target.checked ? serverTimeZoneName : null }));

    settingsTracker.track('Change display time zone', event.target.checked ? 'Site' : 'Browser');

    // Storage writes are deferred, so a reload without the flush can lose it.
    try {
      await persistor.flush();
    } catch (error) {
      console.warn('error saving the display time zone', error);
    }
    getWindowLocation().reload();
  };

  if (!serverTimeZoneName && !displayTimeZone) {
    return null;
  }

  const siteTimeZone = displayTimeZone ?? serverTimeZoneName;
  const isSameTimeZone = isBrowserTimeZone(siteTimeZone);

  return <fieldset className={styles.section}>
    <legend className={styles.title}>{t('legend')}</legend>

    <div className={styles.sectionWrapper}>
      <div className={styles.checkboxWrapper}>
        <input
          aria-describedby={isSameTimeZone ? descriptionId : undefined}
          checked={!!displayTimeZone}
          className={styles.checkbox}
          disabled={isSameTimeZone}
          id={checkboxId}
          onChange={onSiteTimeZoneCheckboxChange}
          type="checkbox"
        />

        <label className={styles.label} htmlFor={checkboxId}>
          {t('siteTimeZoneCheckboxLabel', { city: getTimeZoneCity(siteTimeZone) })}
        </label>
      </div>

      {isSameTimeZone && <p className={styles.sectionDescription} id={descriptionId}>
        {t('sameTimeZoneDescription', { city: getTimeZoneCity(siteTimeZone) })}
      </p>}
    </div>
  </fieldset>;
};

export default TimeZoneFieldSet;
