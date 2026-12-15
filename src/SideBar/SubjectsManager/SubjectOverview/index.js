import { useContext, useEffect, useId, useState } from 'react';
import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';

import { calcDisplayNameForSubject, isGearSubjectSubtype } from '../../../utils/subjects';
import { calcUrlForImage } from '../../../utils/img';
import { fetchSubject } from '../../../ducks/subjects';
import { selectSubjectSubtypesByValue } from '../../../selectors/subject-types';
import { TAB_KEYS as SIDEBAR_TAB_KEYS } from '../../../constants';
import { TrackerContext } from '../../../utils/analytics';
import useIsImageLight from './utils/useIsImageLight';
import useNavigate from '../../../hooks/useNavigate';

import DetailViewHeader from '../../DetailViewHeader';
import DetailViewLoader from '../../DetailViewLoader';
import HistoricalData from './HistoricalData';
import Links from './Links';
import Overview from './Overview';
import SubjectsMapActions from '../SubjectsMapActions';

import * as styles from './styles.module.scss';

const TAB_KEYS = { HISTORICAL_DATA: 'historicalData', LINKS: 'links', OVERVIEW: 'overview' };

// The store can hold a subject the user no longer sees, but only these say so.
const LOST_ACCESS_STATUSES = new Set([403, 404]);

const SubjectOverview = () => {
  const dispatch = useDispatch();
  const { subjectId } = useParams();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectOverview' });

  const navigate = useNavigate();

  const subject = useSelector((state) => state.data.subjectStore[subjectId]);
  const subjectSubtypesByValue = useSelector(selectSubjectSubtypesByValue);

  const tracker = useContext(TrackerContext);

  const headingId = useId();

  const [subjectFetchFailure, setSubjectFetchFailure] = useState(null);

  const iconUrl = subject?.image_url ? calcUrlForImage(subject.image_url) : null;
  const name = calcDisplayNameForSubject(subject);
  // Gear shows once, from the gear list, so it has no subject page.
  const shouldLeave = isGearSubjectSubtype(subject) || (subjectFetchFailure?.subjectId === subjectId
    && (!subject || LOST_ACCESS_STATUSES.has(subjectFetchFailure.status)));
  const isLoaded = !!subject && !shouldLeave;
  const subjectSubtype = subjectSubtypesByValue.get(subject?.subject_subtype);

  const isIconLight = useIsImageLight(iconUrl);

  const onSelectTab = (tabKey) => tracker.track('Click a tab in subject overview', tabKey);

  // Refreshed even when the store holds it, since only DAS knows whether the
  // user can still see it.
  useEffect(() => {
    let isCurrentSubject = true;

    dispatch(fetchSubject(subjectId)).catch((error) => {
      if (isCurrentSubject) {
        setSubjectFetchFailure({ status: error.response?.status, subjectId });
      }
    });

    return () => {
      isCurrentSubject = false;
    };
  }, [dispatch, subjectId]);

  useEffect(() => {
    if (shouldLeave) {
      navigate(`/${SIDEBAR_TAB_KEYS.SUBJECTS}`, { replace: true });
    }
  }, [navigate, shouldLeave]);

  if (!isLoaded) {
    return <DetailViewLoader label={t('loadingLabel')} />;
  }
  return <div className={styles.subjectOverview}>
    <DetailViewHeader
      breadcrumbLabel={t('breadcrumbLabel')}
      crumbs={[{ label: t('subjectsCrumbLabel'), to: `/${SIDEBAR_TAB_KEYS.SUBJECTS}` }, { label: name }]}
      renderActions={() => <SubjectsMapActions name={name} showsFitToTrackButton subjects={[subject]} />}
      renderTitleBar={() => <div
        aria-labelledby={headingId}
        className={styles.titleBarMain}
        data-sidebar-panel-title
        role="group"
        tabIndex={-1}
      >
        <span aria-hidden="true" className={`${styles.icon} ${isIconLight ? styles.light : ''}`}>
          {!!iconUrl && <img alt="" src={iconUrl} />}
        </span>

        <div className={styles.titleStack}>
          <h2 className={styles.title} id={headingId}>{name}</h2>

          {!!subjectSubtype && <p className={styles.subtitle}>{subjectSubtype.display}</p>}
        </div>
      </div>}
    />

    <div className={styles.tabsContainer}>
      {/* Another subject's page opens on its overview. */}
      <Tabs
        aria-label={t('tabsLabel')}
        className={styles.tabs}
        defaultActiveKey={TAB_KEYS.OVERVIEW}
        key={subject.id}
        mountOnEnter
        onSelect={onSelectTab}
        variant="underline"
      >
        <Tab as="section" className={styles.tab} eventKey={TAB_KEYS.OVERVIEW} title={t('overviewTabTitle')}>
          <Overview subject={subject} />
        </Tab>

        <Tab as="section" className={styles.tab} eventKey={TAB_KEYS.LINKS} title={t('linksTabTitle')}>
          <Links subject={subject} />
        </Tab>

        <Tab
          as="section"
          className={styles.tab}
          eventKey={TAB_KEYS.HISTORICAL_DATA}
          title={t('historicalDataTabTitle')}
        >
          <HistoricalData subject={subject} />
        </Tab>
      </Tabs>
    </div>
  </div>;
};

export default SubjectOverview;
