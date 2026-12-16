import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import debounce from 'lodash/debounce';
import InfiniteScroll from 'react-infinite-scroller';
import { isCancel } from 'axios';
import MoonLoader from 'react-spinners/MoonLoader';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as ArrowDownIcon } from '../../../../common/images/icons/arrow-down.svg';
import { ReactComponent as ArrowUpIcon } from '../../../../common/images/icons/arrow-up.svg';

import { calcDisplayNameForSubject } from '../../../../utils/subjects';
import { displayStartTimeForPatrol } from '../../../../utils/patrols';
import { fetchSubjectLedPatrols } from '../../../../ducks/patrols';
import { fetchSubjectReportedEvents } from '../../../../ducks/events';
import { SORT_DIRECTION, SYSTEM_CONFIG_FLAGS } from '../../../../constants';
import { TEXT_FILTER_DEBOUNCE_DELAY } from '../../SubjectListFilters';
import { TrackerContext } from '../../../../utils/analytics';
import { usePatrolsPermissions } from '../../../../hooks/usePermissions';

import EventLinkRow from './EventLinkRow';
import LinksSkeleton from './Skeleton';
import LoadingStatus from '../../../../LoadingStatus';
import PatrolLinkRow from './PatrolLinkRow';
import SearchBar from '../../../../SearchBar';

import * as styles from './styles.module.scss';

const EMPTY_EVENTS = [];
const EMPTY_LINKS = [];
const EMPTY_PATROLS = [];

const LOADING_SPINNER_SIZE = 20;

const getTime = (date) => date ? new Date(date).getTime() : null;

// Links without a time, such as a patrol with no start, go last either way.
const compareLinks = (link, otherLink, sortMultiplier) => {
  if (link.time === null || otherLink.time === null) {
    return (link.time === null) - (otherLink.time === null);
  }
  return (link.time - otherLink.time) * sortMultiplier;
};

const Links = ({ subject }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectOverview.links' });

  const { hasPatrolsReadPermission } = usePatrolsPermissions();

  const isEventsEnabled = useSelector((state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.EVENTS]);
  const isPatrolManagementEnabled = useSelector(
    (state) => state.view.systemConfig[SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT]
  );

  const tracker = useContext(TrackerContext);

  const isLoadingMoreEventsRef = useRef(false);
  const loadMoreEventsAbortControllerRef = useRef(null);
  const scrollContainerRef = useRef(null);

  const [eventsFailureRequestKey, setEventsFailureRequestKey] = useState(null);
  const [eventsPage, setEventsPage] = useState(null);
  const [patrolsFailureRequestKey, setPatrolsFailureRequestKey] = useState(null);
  const [patrolsResult, setPatrolsResult] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [sortDirection, setSortDirection] = useState(SORT_DIRECTION.down);
  const [text, setText] = useState('');

  // A response counts only while its request key still matches.
  const eventsRequestKey = `${subject.id}|${searchText}|${sortDirection}|${retryCount}`;
  const patrolsRequestKey = `${subject.id}|${searchText}|${retryCount}`;

  // A source the site or the user's permissions turn off lists nothing.
  const canReadPatrols = isPatrolManagementEnabled && hasPatrolsReadPermission;
  const currentEventsPage = eventsPage?.requestKey === eventsRequestKey ? eventsPage : null;
  const currentPatrolsResult = patrolsResult?.requestKey === patrolsRequestKey ? patrolsResult : null;
  const events = isEventsEnabled ? currentEventsPage?.events : EMPTY_EVENTS;
  const eventsNextPageUrl = currentEventsPage?.nextPageUrl ?? null;
  const hasLoadFailed = eventsFailureRequestKey === eventsRequestKey
    || patrolsFailureRequestKey === patrolsRequestKey;
  const hasLoadMoreEventsFailed = !!currentEventsPage?.hasLoadMoreFailed;
  const isLoadingMoreEvents = !!currentEventsPage?.isLoadingMore;
  const patrols = canReadPatrols ? currentPatrolsResult?.patrols : EMPTY_PATROLS;
  const isLoading = !hasLoadFailed && (!events || !patrols);

  const links = useMemo(() => {
    if (!events || !patrols) {
      return EMPTY_LINKS;
    }

    const sortMultiplier = sortDirection === SORT_DIRECTION.up ? 1 : -1;
    const eventLinks = events.map((event) => ({ event, id: `event-${event.id}`, time: getTime(event.time) }));
    const lastEventTime = eventLinks.at(-1)?.time;
    // DAS sorts the events, but the patrols come all at once, so a patrol past
    // the last event loaded waits until the events it falls among load.
    const patrolLinks = patrols
      .map((patrol) => ({ id: `patrol-${patrol.id}`, patrol, time: getTime(displayStartTimeForPatrol(patrol)) }))
      .filter((patrolLink) => !eventsNextPageUrl
        || (patrolLink.time !== null && (patrolLink.time - lastEventTime) * sortMultiplier <= 0));

    return [...eventLinks, ...patrolLinks].sort((link, otherLink) => compareLinks(link, otherLink, sortMultiplier));
  }, [events, eventsNextPageUrl, patrols, sortDirection]);

  const setSearchTextDebounced = useMemo(() => debounce((newSearchText) => {
    setSearchText(newSearchText);

    tracker.track('Search the links of a subject');
  }, TEXT_FILTER_DEBOUNCE_DELAY), [tracker]);

  const onClearSearch = () => {
    setText('');

    setSearchTextDebounced.cancel();
    setSearchText('');

    tracker.track('Clear the links search of a subject');
  };

  const onLoadMoreEvents = async () => {
    if (!isLoadingMoreEventsRef.current && eventsNextPageUrl) {
      isLoadingMoreEventsRef.current = true;
      loadMoreEventsAbortControllerRef.current = new AbortController();
      setEventsPage((currentEventsPage) => ({ ...currentEventsPage, isLoadingMore: true }));

      try {
        const eventsResponse = await dispatch(fetchSubjectReportedEvents(subject.id, {
          nextPageUrl: eventsNextPageUrl,
          signal: loadMoreEventsAbortControllerRef.current.signal,
        }));

        setEventsPage((currentEventsPage) => {
          const loadedEventIds = new Set(currentEventsPage.events.map((event) => event.id));

          // A new event shifts the pages by one, so the next can repeat a row.
          return {
            ...currentEventsPage,
            events: [
              ...currentEventsPage.events,
              ...eventsResponse.results.filter((event) => !loadedEventIds.has(event.id)),
            ],
            isLoadingMore: false,
            nextPageUrl: eventsResponse.next,
          };
        });
      } catch (error) {
        if (!isCancel(error)) {
          setEventsPage((currentEventsPage) => ({
            ...currentEventsPage,
            hasLoadMoreFailed: true,
            isLoadingMore: false,
          }));
        }
      } finally {
        isLoadingMoreEventsRef.current = false;
      }
    }
  };

  const onRetryLoadMoreEvents = () => {
    setEventsPage((currentEventsPage) => ({ ...currentEventsPage, hasLoadMoreFailed: false }));
    onLoadMoreEvents();
  };

  const onSearchChange = (event) => {
    setText(event.target.value);

    setSearchTextDebounced(event.target.value);
  };

  const onToggleSortDirection = () => {
    const newSortDirection = sortDirection === SORT_DIRECTION.up ? SORT_DIRECTION.down : SORT_DIRECTION.up;

    setSortDirection(newSortDirection);

    tracker.track('Sort the links of a subject', newSortDirection);
  };

  const renderBody = () => {
    if (hasLoadFailed) {
      return <div className={styles.emptyState}>
        <p className={styles.emptyStateMessage}>{t('loadErrorMessage')}</p>

        <button className={styles.retryButton} onClick={() => setRetryCount(retryCount + 1)} type="button">
          {t('retryButtonLabel')}
        </button>
      </div>;
    }

    if (isLoading) {
      return <LoadingStatus label={t('loadingLabel')}>
        <LinksSkeleton aria-hidden="true" />
      </LoadingStatus>;
    }

    if (!links.length) {
      return <div className={styles.emptyState}>
        <p className={styles.emptyStateMessage}>{t(searchText ? 'noMatchingLinksMessage' : 'noLinksMessage')}</p>
      </div>;
    }

    return <InfiniteScroll
      aria-label={t('listLabel', { name: calcDisplayNameForSubject(subject) })}
      className={styles.list}
      element="ul"
      getScrollParent={() => scrollContainerRef.current}
      hasMore={!!eventsNextPageUrl && !hasLoadMoreEventsFailed}
      loadMore={onLoadMoreEvents}
      useWindow={false}
    >
      {links.map((link) => link.event
        ? <EventLinkRow event={link.event} key={link.id} />
        : <PatrolLinkRow key={link.id} patrol={link.patrol} />)}

      {!!eventsNextPageUrl && (hasLoadMoreEventsFailed
        ? <li className={styles.loadMoreError} key="load-more-links-error">
          <p className={styles.loadMoreErrorMessage} role="alert">{t('loadMoreErrorMessage')}</p>

          <button className={styles.retryButton} onClick={onRetryLoadMoreEvents} type="button">
            {t('retryButtonLabel')}
          </button>
        </li>
        : <li className={styles.loader} key="loading-more-links">
          <MoonLoader aria-hidden color="var(--er-ui-cta-primary)" size={LOADING_SPINNER_SIZE} />

          {/* The row stays while more exist; only a page under way is announced. */}
          {isLoadingMoreEvents
            ? <LoadingStatus label={t('loadingMoreLabel')} />
            : <span className="sr-only">{t('loadingMoreLabel')}</span>}
        </li>)}
    </InfiniteScroll>;
  };

  useEffect(() => () => setSearchTextDebounced.cancel(), [setSearchTextDebounced]);

  useEffect(() => {
    const abortController = new AbortController();

    if (isEventsEnabled) {
      dispatch(fetchSubjectReportedEvents(subject.id, { searchText, signal: abortController.signal, sortDirection }))
        .then((eventsResponse) => {
          setEventsFailureRequestKey(null);
          setEventsPage({
            events: eventsResponse.results,
            nextPageUrl: eventsResponse.next,
            requestKey: eventsRequestKey,
          });
        })
        .catch((error) => {
          if (!isCancel(error)) {
            setEventsFailureRequestKey(eventsRequestKey);
          }
        });
    }

    return () => {
      abortController.abort();
      loadMoreEventsAbortControllerRef.current?.abort();
    };
  }, [dispatch, eventsRequestKey, isEventsEnabled, searchText, sortDirection, subject.id]);

  // Sorting leaves the patrols as they are, since they come all at once.
  useEffect(() => {
    const abortController = new AbortController();

    if (canReadPatrols) {
      dispatch(fetchSubjectLedPatrols(subject.id, { searchText, signal: abortController.signal }))
        .then((ledPatrols) => {
          setPatrolsFailureRequestKey(null);
          setPatrolsResult({ patrols: ledPatrols, requestKey: patrolsRequestKey });
        })
        .catch((error) => {
          if (!isCancel(error)) {
            setPatrolsFailureRequestKey(patrolsRequestKey);
          }
        });
    }

    return () => abortController.abort();
  }, [canReadPatrols, dispatch, patrolsRequestKey, searchText, subject.id]);

  return <div
    className={`${styles.links} ${isLoading ? styles.loading : ''}`}
    ref={scrollContainerRef}
  >
    <div className={styles.section}>
      <div aria-label={t('searchLandmarkLabel')} className={styles.header} role="search">
        <SearchBar
          aria-label={t('searchBarLabel')}
          className={styles.searchBar}
          onChange={onSearchChange}
          onClear={onClearSearch}
          placeholder={t('searchBarPlaceholder')}
          value={text}
        />

        <div className={styles.headerActions}>
          <span className={styles.timeLabel}>{t('timeLabel')}</span>

          <button
            aria-label={t(`sortDirectionButtonLabel.${sortDirection}`)}
            aria-pressed={sortDirection === SORT_DIRECTION.up}
            className={`${styles.sortDirectionButton} ${sortDirection === SORT_DIRECTION.up ? styles.active : ''}`}
            onClick={onToggleSortDirection}
            title={t(`sortDirectionButtonLabel.${sortDirection}`)}
            type="button"
          >
            {sortDirection === SORT_DIRECTION.down
              ? <ArrowDownIcon aria-hidden="true" />
              : <ArrowUpIcon aria-hidden="true" />}
          </button>
        </div>
      </div>

      {renderBody()}
    </div>
  </div>;
};

export default Links;
