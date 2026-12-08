import { lazy, useCallback, useMemo } from 'react';
import { getYear } from 'date-fns';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as AndroidLogoIcon } from '../../common/images/icons/android-logo.svg';
import { ReactComponent as AppleLogoIcon } from '../../common/images/icons/apple-logo.svg';
import { ReactComponent as BarChartIcon } from '../../common/images/icons/bar-chart.svg';
import { ReactComponent as BulletListIcon } from '../../common/images/icons/bullet-list.svg';
import { ReactComponent as EarthRangerMarkIcon } from '../../common/images/icons/er-mark.svg';
import { ReactComponent as EcoscopeLogoIcon } from '../../common/images/icons/ecoscope-logo.svg';
import { ReactComponent as GundiLogoIcon } from '../../common/images/icons/gundi-logo.svg';
import { ReactComponent as HeadsetIcon } from '../../common/images/icons/headset.svg';
import { ReactComponent as InformationIcon } from '../../common/images/icons/information.svg';
import { ReactComponent as PersonIcon } from '../../common/images/icons/person-icon.svg';
import { ReactComponent as PlayCircleIcon } from '../../common/images/icons/play-circle.svg';
import { ReactComponent as StarIcon } from '../../common/images/icons/star.svg';
import { ReactComponent as TriangleExclamationIcon } from '../../common/images/icons/triangle-exclamation.svg';

import { addModal } from '../../ducks/modals';
import {
  ALERTS_CATEGORY,
  MAIN_TOOLBAR_CATEGORY,
  REPORT_EXPORT_CATEGORY,
  TABLEAU_ANALYSIS_CATEGORY,
  trackEvent,
  trackEventFactory,
} from '../../utils/analytics';
import { calcEventFilterForRequest } from '../../utils/event-filter';
import { CLIENT_BUILD_VERSION, DAS_HOST, SYSTEM_CONFIG_FLAGS } from '../../constants';
import { fetchTableauDashboard } from '../../ducks/external-reporting';
import { getAlertsEnabled } from '../../selectors';
import {
  JIRA_IFRAME_HELP_BUTTON_SELECTOR,
  JIRA_WIDGET_IFRAME_SELECTOR,
  selectSupportFormFieldByLabelText,
} from '../../JiraSupportWidget';
import { selectActiveUser } from '../../selectors/user';
import { useObservationsPermissions } from '../../hooks/usePermissions';

import * as styles from './styles.module.scss';

const AlertsModal = lazy(() => import('../../AlertsModal'));
const DailyReportModal = lazy(() => import('../../DailyReportModal'));
const DataExportModal = lazy(() => import('../../DataExportModal'));
const KMLExportModal = lazy(() => import('../../KMLExportModal'));

const mainToolbarTracker = trackEventFactory(MAIN_TOOLBAR_CATEGORY);
const tableauAnalysisTracker = trackEventFactory(TABLEAU_ANALYSIS_CATEGORY);

export const COMMUNITY_SITE_URL = 'https://Community.EarthRanger.com';
export const CONTACT_US_URL = 'https://support.earthranger.com/contact-us';
export const DATA_PRIVACY_POLICY_URL = 'https://assets-global.website-files.com/61a93c4da07e4e6975c3f2b2/61eaeb2ccd0b65595bd4d387_EarthRanger_PP_ver2021-10-01.pdf';
export const ECOSCOPE_ANALYSIS_URL = 'https://app.ecoscope.io/login';
export const EULA_URL = 'https://assets.website-files.com/61a93c4da07e4e6975c3f2b2/61d7274b9ba24a5d8bac44b2_EarthRanger_EULA_ver2021-10-01.pdf';
export const GUNDI_PORTAL_URL = 'https://gundiservice.org';
export const HELP_CENTER_SITE_URL = 'https://support.earthranger.com/';
export const MOBILE_APP_STORE_URL = 'https://apps.apple.com/us/app/earthranger/id1636950688';
export const MOBILE_GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.earthranger';
export const RELEASE_NOTES_URL = 'https://support.earthranger.com/en_US/release-notes-all';
export const SYSTEM_STATUS_URL = 'https://status.serca-tools.org';
export const TRAINING_URL = 'https://support.earthranger.com/training-registration';
export const USERS_GUIDE_SITE_URL = 'https://support.earthranger.com/en_US/earthranger-web';
export const WEBSITE_PRIVACY_POLICY_URL = 'https://www.earthranger.com/privacy-policy';

const MOBILE_STORE_LINKS = [
  {
    analyticsLabel: 'Mobile App Store',
    href: MOBILE_APP_STORE_URL,
    Icon: AppleLogoIcon,
    labelKey: 'mobileAppStoreLink',
    // iPadOS reports itself as a Mac, so only phones and older iPads match.
    userAgentPattern: /iPhone|iPad|iPod/,
  },
  {
    analyticsLabel: 'Mobile Google Play',
    href: MOBILE_GOOGLE_PLAY_URL,
    Icon: AndroidLogoIcon,
    labelKey: 'mobileGooglePlayLink',
    userAgentPattern: /Android.*Mobile/,
  },
];

const renderExternalLink = (externalLink) => <a
  href={externalLink.href}
  onClick={() => mainToolbarTracker.track(
    `Click '${externalLink.analyticsLabel}' ${externalLink.placement ?? 'menu item'}`
  )}
  rel="noopener noreferrer"
  target="_blank"
>
  {externalLink.icon}

  <span>{externalLink.label}</span>

  {!!externalLink.tag && <>{' '}<span className={styles.tag}>{externalLink.tag}</span></>}
</a>;

const GlobalMenu = ({ className = '', ...otherProps }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('components', { keyPrefix: 'sideBar.globalMenu' });

  const { hasObservationsExportPermission } = useObservationsPermissions();

  const accessToken = useSelector((state) => state.data.token.access_token);
  const activeUser = useSelector(selectActiveUser);
  const alertsEnabled = useSelector(getAlertsEnabled);
  const dailyReportEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.DAILY_REPORT]);
  const eventFilter = useSelector((state) => state.data.eventFilter);
  const eventsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS]);
  const eventTypes = useSelector((state) => state.data.eventTypes);
  const kmlExportEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.KML_EXPORT]);
  const serverVersion = useSelector((state) => state.data.systemStatus.server.version);
  const subjectsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS]);
  const tableauEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.TABLEAU]);

  const deviceMobileStoreLink = MOBILE_STORE_LINKS
    .find((mobileStoreLink) => mobileStoreLink.userAgentPattern.test(window.navigator.userAgent));

  const exportModals = useMemo(() => {
    const exportModals = [];

    if (dailyReportEnabled) {
      exportModals.push({
        content: DailyReportModal,
        modalProps: { className: 'daily-report-modal' },
        title: t('dailyReportModal.title'),
      });
    }

    if (kmlExportEnabled && subjectsEnabled) {
      exportModals.push({
        content: KMLExportModal,
        modalProps: { className: 'kml-export-modal' },
        title: t('masterKMLModal.title'),
        url: 'subjects/kml/root',
      });
    }

    if (hasObservationsExportPermission && subjectsEnabled) {
      exportModals.push({
        content: DataExportModal,
        title: t('subjectInformationModal.title'),
        url: 'trackingmetadata/export',
      }, {
        content: DataExportModal,
        title: t('subjectReportsModal.title'),
        url: 'trackingdata/export',
      });
    }

    if (eventsEnabled) {
      exportModals.push({
        children: <div>{t('fieldReportsModal.content')}</div>,
        content: DataExportModal,
        paramString: calcEventFilterForRequest(),
        title: t('fieldReportsModal.title'),
        url: 'activity/events/export',
      });
    }

    return exportModals;
  // calcEventFilterForRequest uses store.getState() to fetch the event filter,
  // so if eventFilter is not in the dependency array, the memoization will not
  // be invalidated when the event filter changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    dailyReportEnabled,
    eventFilter,
    eventsEnabled,
    hasObservationsExportPermission,
    kmlExportEnabled,
    subjectsEnabled,
    t,
  ]);

  const openTableauReport = async () => {
    tableauAnalysisTracker.track('Click Analysis (via Tableau) menu item');

    try {
      const tableauDashboard = await dispatch(fetchTableauDashboard());

      const newWindow = window.open(tableauDashboard.display_url, '_blank', 'noopener,noreferrer');
      if (newWindow) {
        newWindow.opener = null;
      }
    } catch (error) {
      console.warn('error opening the Tableau dashboard', error);
    }
  };

  // The Jira widget loads after the menu, so each click looks it up.
  const onContactSupportClick = (event) => {
    mainToolbarTracker.track('Click \'Contact Support\'');

    const jiraIframeHelpButton = document.querySelector(JIRA_WIDGET_IFRAME_SELECTOR)
      ?.contentDocument?.querySelector(JIRA_IFRAME_HELP_BUTTON_SELECTOR);
    if (jiraIframeHelpButton) {
      event.preventDefault();

      jiraIframeHelpButton.click();

      const siteInput = selectSupportFormFieldByLabelText('ER Site');
      if (siteInput) {
        siteInput.value = window.location.hostname;
      }
      const userInput = selectSupportFormFieldByLabelText('ER Requestor Name');
      if (userInput) {
        userInput.value = activeUser?.username;
      }
    }
  };

  const onModalClick = useCallback((modal, analyticsTitle = REPORT_EXPORT_CATEGORY) => {
    trackEvent(analyticsTitle, `Click '${modal.title}' menu item`);

    dispatch(addModal({ ...modal }));
  }, [dispatch]);

  const onOpenAlertsModalClick = useCallback(() => {
    document.cookie = `token=${accessToken};path=/`;

    onModalClick({
      content: AlertsModal,
      modalProps: { className: 'alerts-modal' },
      title: t('alertsModal.title'),
    }, ALERTS_CATEGORY);
  }, [accessToken, onModalClick, t]);

  const renderMobileStoreLink = (mobileStoreLink, placement) => <li key={mobileStoreLink.href}>
    {renderExternalLink({
      analyticsLabel: mobileStoreLink.analyticsLabel,
      href: mobileStoreLink.href,
      icon: <mobileStoreLink.Icon aria-hidden="true" />,
      label: t(mobileStoreLink.labelKey),
      placement,
    })}
  </li>;

  return <div className={`${styles.globalMenu} ${className}`} data-theme="dark" {...otherProps}>
    <h2 className="sr-only">{t('title')}</h2>

    {!!deviceMobileStoreLink && <>
      <hr aria-hidden="true" className={styles.separator} />

      <h3>{t('mobileHeader')}</h3>

      <ul>
        {renderMobileStoreLink(deviceMobileStoreLink, 'top link')}
      </ul>
    </>}

    <hr aria-hidden="true" className={styles.separator} />

    <ul>
      {!!tableauEnabled && <li>
        <button onClick={openTableauReport} type="button">
          <BarChartIcon aria-hidden="true" />

          <span>{t('tableauButton')}</span>
        </button>
      </li>}

      {!!alertsEnabled && !!eventTypes.length && <li>
        <button onClick={onOpenAlertsModalClick} type="button">
          <TriangleExclamationIcon aria-hidden="true" />

          <span>{t('alertsButton')}</span>
        </button>
      </li>}

      <li>
        <a href={CONTACT_US_URL} onClick={onContactSupportClick} rel="noopener noreferrer" target="_blank">
          <HeadsetIcon aria-hidden="true" />

          <span>{t('contactSupportButton')}</span>
        </a>
      </li>

      <li>
        {renderExternalLink({
          analyticsLabel: 'Community',
          href: COMMUNITY_SITE_URL,
          icon: <PersonIcon aria-hidden="true" className={styles.recoloredIcon} />,
          label: t('communityButton'),
        })}
      </li>
    </ul>

    <hr aria-hidden="true" className={styles.separator} />

    <h3>{t('learnHeader')}</h3>

    <ul>
      <li>
        {renderExternalLink({
          analyticsLabel: 'Help Center',
          href: HELP_CENTER_SITE_URL,
          icon: <InformationIcon aria-hidden="true" />,
          label: t('helpCenterButton'),
        })}
      </li>

      <li>
        {renderExternalLink({
          analyticsLabel: 'Users Guide',
          href: USERS_GUIDE_SITE_URL,
          icon: <BulletListIcon aria-hidden="true" />,
          label: t('usersGuideButton'),
        })}
      </li>

      <li>
        {renderExternalLink({
          analyticsLabel: 'What\'s New',
          href: RELEASE_NOTES_URL,
          icon: <StarIcon aria-hidden="true" />,
          label: t('whatsNewLink'),
        })}
      </li>

      <li>
        {renderExternalLink({
          analyticsLabel: 'Training',
          href: TRAINING_URL,
          icon: <PlayCircleIcon aria-hidden="true" className={styles.recoloredIcon} />,
          label: t('trainingLink'),
        })}
      </li>
    </ul>

    {!!exportModals.length && <>
      <hr aria-hidden="true" className={styles.separator} />

      <h3>{t('exportsHeader')}</h3>

      <ul>
        {exportModals.map((modal) => <li key={modal.title}>
          <button onClick={() => onModalClick(modal)} type="button">
            {modal.title}
          </button>
        </li>)}
      </ul>
    </>}

    <hr aria-hidden="true" className={styles.separator} />

    <h3>{t('appsHeader')}</h3>

    <ul>
      {!!activeUser?.is_staff && <li>
        {renderExternalLink({
          analyticsLabel: 'Admin',
          href: `${DAS_HOST}/admin`,
          icon: <EarthRangerMarkIcon aria-hidden="true" />,
          label: t('adminLink'),
        })}
      </li>}

      {!!activeUser?.is_staff && <li>
        {renderExternalLink({
          analyticsLabel: 'Gundi',
          href: GUNDI_PORTAL_URL,
          icon: <GundiLogoIcon aria-hidden="true" />,
          label: t('gundiLink'),
          tag: t('gundiTag'),
        })}
      </li>}

      <li>
        {renderExternalLink({
          analyticsLabel: 'Ecoscope Analysis',
          href: ECOSCOPE_ANALYSIS_URL,
          icon: <EcoscopeLogoIcon aria-hidden="true" />,
          label: t('ecoscopeLink'),
          tag: t('ecoscopeTag'),
        })}
      </li>

      {!deviceMobileStoreLink && <li className={styles.nestedListItem}>
        <h4>{t('mobileHeader')}</h4>

        <ul>
          {MOBILE_STORE_LINKS.map((mobileStoreLink) => renderMobileStoreLink(mobileStoreLink))}
        </ul>
      </li>}
    </ul>

    <footer className={styles.footer}>
      <ul className={styles.policies}>
        <li>
          <a
            href={SYSTEM_STATUS_URL}
            onClick={() => mainToolbarTracker.track('Click \'System Status\' menu item')}
            rel="noopener noreferrer"
            target="_blank"
          >
            {t('footer.systemStatusLink')}
          </a>
        </li>

        <li>
          <a href={EULA_URL} rel="noreferrer" target="_blank">{t('footer.eulaLink')}</a>
        </li>

        <li>
          <a href={WEBSITE_PRIVACY_POLICY_URL} rel="noreferrer" target="_blank">
            {t('footer.websitePrivacyPolicyLink')}
          </a>
        </li>

        <li>
          <a
            href={DATA_PRIVACY_POLICY_URL}
            rel="noreferrer"
            target="_blank"
          >
            {t('footer.dataPrivacyPolicyLink')}
          </a>
        </li>
      </ul>

      <p className={styles.versionsAndCopyright}>
        {t('footer.serverVersion', { version: serverVersion })}

        <br />

        {t('footer.clientVersion', { version: CLIENT_BUILD_VERSION })}

        <br />

        {t('footer.copyright', { year: getYear(new Date()) })}
      </p>
    </footer>
  </div>;
};

export default GlobalMenu;
