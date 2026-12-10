import { useId } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import {
  formatTimeZoneAbbreviation,
  getBrowserTimeZone,
  getTimeZoneCity,
  isBrowserTimeZone,
} from '../../../../utils/datetime';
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

  const computerRadioId = useId();
  const siteRadioId = useId();
  const descriptionId = useId();

  const onTimeZoneRadioChange = async (event) => {
    const isSiteChosen = event.target.value === 'site';

    dispatch(updateUserPreferences({ displayTimeZone: isSiteChosen ? serverTimeZoneName : null }));

    settingsTracker.track('Change display time zone', isSiteChosen ? 'Site' : 'Browser');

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

  // New York (EST), or just UTC.
  const describeTimeZone = (timeZone) => {
    const city = getTimeZoneCity(timeZone);
    const abbreviation = formatTimeZoneAbbreviation(timeZone);

    return city === abbreviation ? city : `${city} (${abbreviation})`;
  };

  const renderRadio = (id, value, label, timeZone) => <div className={styles.checkboxWrapper}>
    <input
      aria-describedby={isSameTimeZone ? descriptionId : undefined}
      checked={(value === 'site') === !!displayTimeZone}
      className={styles.checkbox}
      disabled={isSameTimeZone}
      id={id}
      name="displayTimeZone"
      onChange={onTimeZoneRadioChange}
      type="radio"
      value={value}
    />

    <label className={styles.label} htmlFor={id}>
      {t(label, { timeZone: describeTimeZone(timeZone) })}
    </label>
  </div>;

  return <fieldset className={styles.section}>
    <legend className={styles.title}>{t('legend')}</legend>

    <div className={styles.sectionWrapper}>
      {renderRadio(computerRadioId, 'computer', 'computerTimeZoneLabel', getBrowserTimeZone())}

      {renderRadio(siteRadioId, 'site', 'siteTimeZoneLabel', siteTimeZone)}

      {isSameTimeZone && <p className={styles.sectionDescription} id={descriptionId}>
        {t('sameTimeZoneDescription', { city: getTimeZoneCity(siteTimeZone) })}
      </p>}
    </div>
  </fieldset>;
};

export default TimeZoneFieldSet;
