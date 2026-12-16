import { useCallback, useContext, useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { isCancel } from 'axios';
import Overlay from 'react-bootstrap/Overlay';
import uniq from 'lodash/uniq';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as ArrowDownIcon } from '../../../../common/images/icons/arrow-down.svg';
import { ReactComponent as ArrowUpIcon } from '../../../../common/images/icons/arrow-up.svg';
import { ReactComponent as ChevronLeftIcon } from '../../../../common/images/icons/chevron-left.svg';
import { ReactComponent as ChevronRightIcon } from '../../../../common/images/icons/chevron-right.svg';
import { ReactComponent as DoubleChevronLeftIcon } from '../../../../common/images/icons/double-chevron-left.svg';
import { ReactComponent as DoubleChevronRightIcon } from '../../../../common/images/icons/double-chevron-right.svg';

import { announce } from '../../../../utils/announcer';
import { calcDisplayNameForSubject, subjectIsStatic } from '../../../../utils/subjects';
import { EMPTY_VALUE, POPOVER_POPPER_CONFIG, SORT_DIRECTION } from '../../../../constants';
import {
  fetchSourceProviders,
  fetchSubjectObservationsPage,
  SUBJECT_OBSERVATIONS_PAGE_SIZE,
} from '../../../../ducks/observations';
import { fetchSubjectSources } from '../../../../ducks/subjects';
import { OUTSIDE_BBOX, stringifyCoordinates } from '../../../../utils/location';
import { selectCoordinatesRepresentation } from '../../../../selectors/location';
import { selectSourceProviderNamesByKey } from '../../../../selectors/observations';
import { TrackerContext } from '../../../../utils/analytics';

import DateRangePopover from '../../../../DateRangePopover';
import DateTime from '../../../../DateTime';
import HistoricalDataSkeleton from './Skeleton';
import IconTooltip from '../../../../IconTooltip';
import LoadingStatus from '../../../../LoadingStatus';

import * as styles from './styles.module.scss';

const EMPTY_DATE_RANGE = { lower: null, upper: null };
const EMPTY_DEVICE_STATUS_PROPERTIES = [];
const EMPTY_OBSERVATIONS = [];
const EMPTY_SOURCES_BY_ID = new Map();

const FORBIDDEN_STATUS = 403;

const stringifyObservationLocation = (location, coordinatesRepresentation) => {
  // DAS stores a reading without a position at 0, 0.
  if (!location || (location.latitude === 0 && location.longitude === 0)) {
    return { coordinatesString: EMPTY_VALUE, isOutsideRepresentationBbox: false };
  }

  const coordinatesString = stringifyCoordinates(location, coordinatesRepresentation);

  // A position outside the chosen system's area of use shows in degrees.
  return coordinatesString === OUTSIDE_BBOX
    ? { coordinatesString: stringifyCoordinates(location) || EMPTY_VALUE, isOutsideRepresentationBbox: true }
    : { coordinatesString: coordinatesString || EMPTY_VALUE, isOutsideRepresentationBbox: false };
};

const renderDeviceStatusValue = (observation, deviceStatusLabel) => {
  const deviceStatusProperty = observation.device_status_properties
    ?.find((observationDeviceStatusProperty) => observationDeviceStatusProperty.label === deviceStatusLabel);
  if (!deviceStatusProperty) {
    return EMPTY_VALUE;
  }
  return deviceStatusProperty.units
    ? `${deviceStatusProperty.value} ${deviceStatusProperty.units}`
    : `${deviceStatusProperty.value}`;
};

const HistoricalData = ({ subject }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectOverview.historicalData' });

  const coordinatesRepresentation = useSelector(selectCoordinatesRepresentation);
  const sourceProviderNamesByKey = useSelector(selectSourceProviderNamesByKey);

  const tracker = useContext(TrackerContext);

  const nextPageButtonRef = useRef(null);
  const previousPageButtonRef = useRef(null);
  const scrollContainerRef = useRef(null);

  const datesPopoverId = useId();
  const outsideBboxTooltipIdPrefix = useId();

  const [dateRange, setDateRange] = useState(EMPTY_DATE_RANGE);
  const [datesButton, setDatesButton] = useState(null);
  const [hasSourcesLoadFailed, setHasSourcesLoadFailed] = useState(false);
  const [isDatesPopoverOpen, setIsDatesPopoverOpen] = useState(false);
  const [loadFailure, setLoadFailure] = useState(null);
  const [observationsPage, setObservationsPage] = useState(null);
  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [sortDirection, setSortDirection] = useState(SORT_DIRECTION.down);
  const [sourcesById, setSourcesById] = useState(EMPTY_SOURCES_BY_ID);
  const [sourcesRetryCount, setSourcesRetryCount] = useState(0);

  // A response counts only while its request key still matches.
  const requestKey = `${subject.id}|${dateRange.lower}|${dateRange.upper}|${page}|${sortDirection}|${retryCount}`;

  const hasLoadFailed = loadFailure?.requestKey === requestKey;
  const hasSourceProviders = !!sourceProviderNamesByKey;
  const isDateRangeModified = !!dateRange.lower || !!dateRange.upper;
  // DAS lets only some roles read observations, and nothing else says which.
  const isLoadForbidden = hasLoadFailed && loadFailure.status === FORBIDDEN_STATUS;
  // A page stays shown until the next one loads, so the table keeps its place.
  const isLoading = !hasLoadFailed && observationsPage?.requestKey !== requestKey;
  const observations = observationsPage?.observations ?? null;
  // The observers' error shows above a table only.
  const isSourcesLoadErrorShown = hasSourcesLoadFailed && !hasLoadFailed && !!observations?.length;
  const pageCount = Math.max(Math.ceil((observationsPage?.count ?? 0) / SUBJECT_OBSERVATIONS_PAGE_SIZE), 1);
  const hasLocationColumn = !subjectIsStatic(subject);
  // Each reading gets a column, the subject's latest first so they hold their
  // place across pages, then any other the page reported.
  const deviceStatusLabels = uniq([
    ...(subject.device_status_properties ?? EMPTY_DEVICE_STATUS_PROPERTIES),
    ...(observations ?? EMPTY_OBSERVATIONS)
      .flatMap((observation) => observation.device_status_properties ?? EMPTY_DEVICE_STATUS_PROPERTIES),
  ].map((deviceStatusProperty) => deviceStatusProperty.label));

  // A device's id means nothing to a user, but its provider's name does, and
  // its key stands in for users who may not read providers.
  const getObserverName = (observation) => {
    const source = sourcesById.get(observation.source);

    return sourceProviderNamesByKey?.get(source?.provider) ?? source?.provider ?? EMPTY_VALUE;
  };

  const isPageAvailable = (targetPage) => targetPage !== page && targetPage >= 1 && targetPage <= pageCount;

  const hideDatesPopover = useCallback(() => setIsDatesPopoverOpen(false), []);

  const onChangeDateRange = (newDateRange) => {
    setDateRange(newDateRange);
    setPage(1);
  };

  // Presses wait out a load, since disabling would drop focus; an end page
  // disables the pressed button, so focus moves to the one leading back.
  const onChangePage = (newPage) => {
    if (!isLoading) {
      flushSync(() => setPage(newPage));

      if (newPage === 1) {
        nextPageButtonRef.current.focus();
      } else if (newPage === pageCount) {
        previousPageButtonRef.current.focus();
      }

      tracker.track('Change the historical data page');
    }
  };

  const onRetryLoadSources = () => {
    setHasSourcesLoadFailed(false);
    setSourcesRetryCount(sourcesRetryCount + 1);
  };

  const onToggleDatesPopover = () => {
    setIsDatesPopoverOpen(!isDatesPopoverOpen);

    tracker.track('Toggle the historical data dates popover');
  };

  const onToggleSortDirection = () => {
    const newSortDirection = sortDirection === SORT_DIRECTION.up ? SORT_DIRECTION.down : SORT_DIRECTION.up;

    setPage(1);
    setSortDirection(newSortDirection);

    tracker.track('Sort the historical data of a subject', newSortDirection);
  };

  const renderBody = () => {
    if (isLoadForbidden) {
      return <div className={styles.emptyState}>
        <p className={styles.emptyStateMessage}>{t('noPermissionMessage')}</p>
      </div>;
    }

    if (hasLoadFailed) {
      return <div className={styles.emptyState}>
        <p className={styles.emptyStateMessage}>{t('loadErrorMessage')}</p>

        <button className={styles.retryButton} onClick={() => setRetryCount(retryCount + 1)} type="button">
          {t('retryButtonLabel')}
        </button>
      </div>;
    }

    if (!observations) {
      return <LoadingStatus label={t('loadingLabel')}>
        <HistoricalDataSkeleton aria-hidden="true" hasLocationColumn={hasLocationColumn} />
      </LoadingStatus>;
    }

    if (!observations.length) {
      return <div className={styles.emptyState}>
        <p className={styles.emptyStateMessage}>
          {isDateRangeModified ? t('noObservationsInDateRangeMessage') : t('noObservationsMessage')}
        </p>
      </div>;
    }

    return <>
      {isSourcesLoadErrorShown && <div className={styles.sourcesLoadError}>
        <p className={styles.sourcesLoadErrorMessage}>{t('sourcesLoadErrorMessage')}</p>

        <button className={styles.retryButton} onClick={onRetryLoadSources} type="button">
          {t('retryButtonLabel')}
        </button>
      </div>}

      <div className={styles.tableWrapper}>
        <table aria-busy={isLoading} className={`${styles.table} ${isLoading ? styles.loading : ''}`}>
          <caption className="sr-only">{t('tableCaption', { name: calcDisplayNameForSubject(subject) })}</caption>

          <thead>
            <tr>
              {deviceStatusLabels.map((deviceStatusLabel) => <th key={deviceStatusLabel} scope="col">
                {deviceStatusLabel}
              </th>)}

              <th scope="col">{t('observedByColumnTitle')}</th>

              <th scope="col">{t('timeColumnTitle')}</th>

              {hasLocationColumn && <th scope="col">{t('locationColumnTitle')}</th>}
            </tr>
          </thead>

          <tbody>
            {observations.map((observation) => <tr key={observation.id}>
              {deviceStatusLabels.map((deviceStatusLabel) => <td
                className={styles.readingColumn}
                key={deviceStatusLabel}
              >
                {renderDeviceStatusValue(observation, deviceStatusLabel)}
              </td>)}

              <td>{getObserverName(observation)}</td>

              <td className={styles.timeColumn}><DateTime date={observation.recorded_at} showElapsed={false} /></td>

              {hasLocationColumn && <td className={styles.locationColumn}>{renderLocation(observation)}</td>}
            </tr>)}
          </tbody>
        </table>
      </div>
    </>;
  };

  const renderLocation = (observation) => {
    const observationLocation = stringifyObservationLocation(observation.location, coordinatesRepresentation);
    const outsideBboxTooltipId = `${outsideBboxTooltipIdPrefix}-${observation.id}`;

    return <span className={styles.location}>
      <span aria-describedby={observationLocation.isOutsideRepresentationBbox ? outsideBboxTooltipId : undefined}>
        {observationLocation.coordinatesString}
      </span>

      {observationLocation.isOutsideRepresentationBbox && <IconTooltip
        aria-label={t('outsideBboxTooltipButtonLabel')}
        id={outsideBboxTooltipId}
        title={t('outsideBboxTooltipTitle', {
          crsName: coordinatesRepresentation.name,
          epsgCode: coordinatesRepresentation.code,
        })}
      />}
    </span>;
  };

  const renderPageButton = (targetPage, labelKey, Icon, ref) => <button
    aria-label={t(labelKey)}
    className={styles.pageButton}
    disabled={!isPageAvailable(targetPage)}
    onClick={() => onChangePage(targetPage)}
    ref={ref}
    title={t(labelKey)}
    type="button"
  >
    <Icon aria-hidden="true" />
  </button>;

  // Its message replaces the table, so it stops the user's task.
  const announceLoadFailure = useEffectEvent(() => announce(
    t(isLoadForbidden ? 'noPermissionMessage' : 'loadErrorMessage'),
    { isAssertive: true }
  ));

  // Only the observers' names are missing, so the table stays usable.
  const announceSourcesLoadFailure = useEffectEvent(() => announce(t('sourcesLoadErrorMessage')));

  // Without the providers, the table names each by its key.
  useEffect(() => {
    const abortController = new AbortController();

    if (!hasSourceProviders) {
      dispatch(fetchSourceProviders({ signal: abortController.signal })).catch(() => {});
    }

    return () => abortController.abort();
  }, [dispatch, hasSourceProviders]);

  useEffect(() => {
    const abortController = new AbortController();

    dispatch(fetchSubjectSources(subject.id, { signal: abortController.signal }))
      .then((sources) => {
        setHasSourcesLoadFailed(false);
        setSourcesById(new Map(sources.map((source) => [source.id, source])));
      })
      .catch((error) => {
        if (!isCancel(error)) {
          setHasSourcesLoadFailed(true);
        }
      });

    return () => abortController.abort();
  }, [dispatch, sourcesRetryCount, subject.id]);

  useEffect(() => {
    const abortController = new AbortController();

    dispatch(fetchSubjectObservationsPage(subject.id, {
      page,
      signal: abortController.signal,
      since: dateRange.lower,
      sortDirection,
      until: dateRange.upper,
    }))
      .then((observationsResponse) => {
        setLoadFailure(null);
        setObservationsPage({
          count: observationsResponse.count,
          observations: observationsResponse.results,
          requestKey,
        });

        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;

          // The page buttons sit below the table, so keyboard users keep the
          // one they pressed in view.
          if (scrollContainerRef.current.contains(document.activeElement)
            && document.activeElement.matches(':focus-visible')) {
            document.activeElement.scrollIntoView({ block: 'nearest' });
          }
        }
      })
      .catch((error) => {
        if (!isCancel(error)) {
          setLoadFailure({ requestKey, status: error.response?.status });
        }
      });

    return () => abortController.abort();
  }, [dateRange.lower, dateRange.upper, dispatch, page, requestKey, sortDirection, subject.id]);

  useEffect(() => hasLoadFailed ? announceLoadFailure() : undefined, [hasLoadFailed, isLoadForbidden]);

  useEffect(
    () => isSourcesLoadErrorShown ? announceSourcesLoadFailure() : undefined,
    [isSourcesLoadErrorShown]
  );

  return <div className={styles.historicalData} ref={scrollContainerRef}>
    <div className={styles.section}>
      {!isLoadForbidden && <div className={styles.header}>
        <button
          aria-controls={isDatesPopoverOpen ? datesPopoverId : undefined}
          aria-expanded={isDatesPopoverOpen}
          aria-haspopup="dialog"
          aria-label={isDateRangeModified ? t('datesModifiedButtonLabel') : undefined}
          className={`${styles.datesButton} ${isDateRangeModified ? styles.active : ''}`}
          onClick={onToggleDatesPopover}
          ref={setDatesButton}
          type="button"
        >
          {t('datesButtonLabel')}
        </button>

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
      </div>}

      {renderBody()}

      {!hasLoadFailed && !!observations?.length && <nav aria-label={t('paginationLabel')} className={styles.pagination}>
        <span aria-live="polite" className={styles.pageLabel}>{t('pageLabel', { page, pageCount })}</span>

        {renderPageButton(1, 'firstPageButtonLabel', DoubleChevronLeftIcon)}

        {renderPageButton(page - 1, 'previousPageButtonLabel', ChevronLeftIcon, previousPageButtonRef)}

        {renderPageButton(page + 1, 'nextPageButtonLabel', ChevronRightIcon, nextPageButtonRef)}

        {renderPageButton(pageCount, 'lastPageButtonLabel', DoubleChevronRightIcon)}
      </nav>}
    </div>

    <Overlay placement="bottom" popperConfig={POPOVER_POPPER_CONFIG} show={isDatesPopoverOpen} target={datesButton}>
      <DateRangePopover
        dateRange={dateRange}
        id={datesPopoverId}
        isModified={isDateRangeModified}
        isStartDateRequired={false}
        onChange={onChangeDateRange}
        onClose={hideDatesPopover}
        onReset={() => onChangeDateRange(EMPTY_DATE_RANGE)}
        trigger={datesButton}
      />
    </Overlay>
  </div>;
};

export default HistoricalData;
