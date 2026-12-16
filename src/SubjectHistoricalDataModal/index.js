import { memo, useEffect, useId, useRef, useState } from 'react';
import flatten from 'lodash/flatten';
import { isCancel } from 'axios';
import Modal from 'react-bootstrap/Modal';
import startCase from 'lodash/startCase';
import Pagination from 'react-bootstrap/Pagination';
import Table from 'react-bootstrap/Table';
import unionBy from 'lodash/unionBy';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { fetchObservationsForSubject } from '../ducks/observations';
import { FOCUSABLE_SELECTOR } from '../constants';
import { getDeviceStatusPropertiesForSubject } from '../utils/subjects';
import { selectCoordinatesRepresentation } from '../selectors/location';
import useStringifyCoordinates from '../hooks/useStringifyCoordinates';

import DateTime from '../DateTime';
import ErrorMessage from '../ErrorMessage';
import IconTooltip from '../IconTooltip';
import LoadingStatus from '../LoadingStatus';
import ObservationRowsSkeleton from './ObservationRowsSkeleton';
import Skeleton from '../Skeleton';

import * as styles from './styles.module.scss';

export const DISPLAYED_PAGE_ITEMS_COUNT = 5;
export const ITEMS_PER_PAGE = 10;
export const SORT_BY = '-recorded_at';

export const getObservationUniqProperties = (observations) => {
  const observationsDeviceProperties = observations.map((result) => result?.device_status_properties ?? []);
  const uniqPropertiesByLabel = unionBy(flatten(observationsDeviceProperties), 'label');
  return uniqPropertiesByLabel.map((property) => property.label);
};

const buildObservationFromSubject = (subject) => {
  const recordedAt = subject.last_position?.properties?.coordinateProperties?.time ?? subject.last_position_date;
  const coordinates = subject.last_position?.geometry?.coordinates;
  const deviceStatusProperties = getDeviceStatusPropertiesForSubject(subject);

  return {
    id: recordedAt,
    recorded_at: recordedAt,
    location: coordinates ? { longitude: coordinates[0], latitude: coordinates[1] } : null,
    device_status_properties: Array.isArray(deviceStatusProperties)
      ? deviceStatusProperties
      : Object.values(deviceStatusProperties ?? {}),
  };
};

const getPageItemNumbers = (pagesCount, activePage) => {
  let start = 1;
  let end = DISPLAYED_PAGE_ITEMS_COUNT;
  if (pagesCount > DISPLAYED_PAGE_ITEMS_COUNT) {
    const halfDisplayedPageItemsCount = Math.floor(DISPLAYED_PAGE_ITEMS_COUNT / 2);
    start = activePage - halfDisplayedPageItemsCount;
    end = activePage + halfDisplayedPageItemsCount;

    if (start < 1) {
      start = 1;
      end = DISPLAYED_PAGE_ITEMS_COUNT;
    } else if (end > pagesCount) {
      start = pagesCount - DISPLAYED_PAGE_ITEMS_COUNT + 1;
      end = pagesCount;
    }
  }

  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
};

const ObservationRow = ({ observation, observationProperties, subjectIsStatic }) => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectHistoricalDataModal.observationRow' });

  const coordinatesRepresentation = useSelector(selectCoordinatesRepresentation);

  const observationOutsideBboxTooltipId = useId();

  const {
    coordinatesString: observationCoordinatesString,
    outsideRepresentationBbox: observationOutsideRepresentationBbox,
  } = useStringifyCoordinates(observation.location);

  return <tr>
    <td>
      <DateTime className={styles.dateTime} date={observation.recorded_at} />
    </td>

    {observationProperties.map((property) => {
      const matchedProp = observation.device_status_properties?.find((observationProperty) => observationProperty.label === property);
      if (!matchedProp) {
        return <td key={property}>
          <span className={styles.noDataLabel} key={property}>{t('noDataLabel')}</span>
        </td>;
      }

      const propertyUnitsLabel = JSON.parse(JSON.stringify(matchedProp.units)) ? ` ${matchedProp.units}` : '';

      return <td key={property}>
        <span className={styles.propertyValue}>{`${matchedProp.value}${propertyUnitsLabel}`}</span>
      </td>;
    })}

    {!subjectIsStatic && observationCoordinatesString && <td>
      <div className={styles.observationCoordinates}>
        <span aria-describedby={observationOutsideBboxTooltipId}>{observationCoordinatesString}</span>

        {observationOutsideRepresentationBbox && <IconTooltip
          aria-label={t('observationOutsideBboxTooltipButtonLabel')}
          id={observationOutsideBboxTooltipId}
          title={t('observationOutsideBboxTooltipTitle', {
            crsName: coordinatesRepresentation.name,
            epsgCode: coordinatesRepresentation.code,
          })}
        />}
      </div>
    </td>}
  </tr>;
};

const SubjectHistoricalDataModal = ({ subjectId, subjectIsStatic, title }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectHistoricalDataModal' });

  const subject = useSelector((state) => state.data?.subjectStore?.[subjectId]);

  const isRetryingRef = useRef(false);
  const retryButtonRef = useRef(null);
  const tableRef = useRef(null);

  const [activePage, setActivePage] = useState(1);
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  // The subject's latest readings are the likely columns until a page loads.
  const [observationProperties, setObservationProperties] = useState(
    () => getObservationUniqProperties(subject ? [buildObservationFromSubject(subject)] : [])
  );
  // Unknown until the first page loads.
  const [observationsCount, setObservationsCount] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [subjectObservations, setSubjectObservations] = useState([]);

  const subjectLastPositionDate = subject?.last_position_date;

  const lastProcessedPositionDate = useRef(subjectLastPositionDate);

  const onRetryButtonClick = () => {
    isRetryingRef.current = true;
    setRetryCount(retryCount + 1);
  };

  useEffect(() => {
    // A newer page's request replaces this one, even if this one answers last.
    const abortController = new AbortController();

    // Updating state from this effect is intended.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasLoadFailed(false);
    setIsLoading(true);

    dispatch(fetchObservationsForSubject({
      subject_id: subjectId,
      include_empty_location: true,
      page: activePage,
      page_size: ITEMS_PER_PAGE,
      sort_by: SORT_BY,
    }, { signal: abortController.signal }))
      .then((data) => {
        setSubjectObservations(data.results);
        setObservationsCount(data.count);
        setIsLoading(false);
        setObservationProperties(getObservationUniqProperties(data.results));
      })
      .catch((error) => {
        if (!isCancel(error)) {
          console.warn('Failed to fetch the historical data of the subject', error);
          setHasLoadFailed(true);
          setIsLoading(false);
        }
      });

    return () => abortController.abort();
  }, [activePage, dispatch, retryCount, subjectId]);

  useEffect(() => {
    // The retry button leaves while the page loads, so once it loads the focus
    // moves to what replaced it, unless the user moved it meanwhile.
    if (isRetryingRef.current && !isLoading) {
      isRetryingRef.current = false;

      if (!document.activeElement?.matches(FOCUSABLE_SELECTOR)) {
        (retryButtonRef.current ?? tableRef.current)?.focus();
      }
    }
  }, [isLoading]);

  useEffect(() => {
    if (lastProcessedPositionDate.current === subjectLastPositionDate) {
      return;
    }
    lastProcessedPositionDate.current = subjectLastPositionDate;

    if (activePage !== 1 || !subject) {
      return;
    }

    const newObservation = buildObservationFromSubject(subject);
    const newTime = new Date(newObservation.recorded_at).getTime();
    const isExisting = subjectObservations.some(
      (observation) => new Date(observation.recorded_at).getTime() === newTime
    );

    if (isExisting) {
      // Updating state from this effect is intended.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSubjectObservations((current) => current.map((observation) =>
        new Date(observation.recorded_at).getTime() === newTime
          ? { ...newObservation, id: observation.id }
          : observation));
      return;
    }

    setSubjectObservations((current) => [newObservation, ...current].slice(0, ITEMS_PER_PAGE));
    // A first page still loading counts it on its own.
    setObservationsCount((count) => count === null ? count : count + 1);
    setObservationProperties((current) => current.length ? current : getObservationUniqProperties([newObservation]));
  }, [subject, subjectLastPositionDate, activePage, subjectObservations]);

  const isFirstPageLoading = isLoading && observationsCount === null;
  const pagesCount = Math.ceil(observationsCount / ITEMS_PER_PAGE);
  const pageItemNumbers = getPageItemNumbers(pagesCount, activePage);

  return <>
    <Modal.Header closeButton>
      <Modal.Title>{title}</Modal.Title>
    </Modal.Header>

    <Modal.Body className={styles.modalBody}>
      {isLoading && <LoadingStatus label={t('loadingLabel')} />}

      {hasLoadFailed ? <div className={styles.loadError}>
        <ErrorMessage message={t('loadErrorMessage')} />

        <button className={styles.retryButton} onClick={onRetryButtonClick} ref={retryButtonRef} type="button">
          {t('retryButtonLabel')}
        </button>
      </div> : <Table bordered hover ref={tableRef} responsive size="sm" tabIndex={-1}>
        <thead>
          <tr>
            <th>{t('tableDateHeader')}</th>

            {observationProperties.map((property) => <th key={property}>{startCase(property)}</th>)}

            {!subjectIsStatic && <th>{t('tableLocationHeader')}</th>}
          </tr>
        </thead>

        {isLoading
          ? <ObservationRowsSkeleton
            observationProperties={observationProperties}
            rowCount={isFirstPageLoading
              ? ITEMS_PER_PAGE
              : Math.min(ITEMS_PER_PAGE, observationsCount - (activePage - 1) * ITEMS_PER_PAGE)}
            subjectIsStatic={subjectIsStatic}
          />
          : <tbody>
            {subjectObservations.map((observation) => <ObservationRow
              key={observation.id}
              observation={observation}
              observationProperties={observationProperties}
              subjectIsStatic={subjectIsStatic}
            />)}
          </tbody>}
      </Table>}

      {isFirstPageLoading && <Skeleton
        className={styles.paginationSkeleton}
        data-testid="subjectHistoricalDataModal-paginationSkeleton"
      />}

      {observationsCount > ITEMS_PER_PAGE && <Pagination>
        <Pagination.First disabled={activePage === 1} onClick={() => setActivePage(1)} />

        <Pagination.Prev disabled={activePage === 1} onClick={() => setActivePage(activePage - 1)} />

        {pageItemNumbers.map((pageItemNumber) => <Pagination.Item
          active={pageItemNumber === activePage}
          key={pageItemNumber}
          onClick={() => setActivePage(pageItemNumber)}
        >
          {pageItemNumber}
        </Pagination.Item>)}

        <Pagination.Next disabled={activePage === pagesCount} onClick={() => setActivePage(activePage + 1)} />

        <Pagination.Last disabled={activePage === pagesCount} onClick={() => setActivePage(pagesCount)} />
      </Pagination>}
    </Modal.Body>
  </>;
};

export default memo(SubjectHistoricalDataModal);
