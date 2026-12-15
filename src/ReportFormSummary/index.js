import { memo, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { fetchEventTypeSchema } from '../ducks/event-schemas';
import { selectEventSchema } from '../selectors/event-schemas';
import { selectEventTypeByValue } from '../selectors/event-types';
import useReport from '../hooks/useReport';

import ReportFormSummarySkeleton from './Skeleton';
import SchemaFormSummary from '../SchemaFormSummary';
import SubjectLink from '../SubjectLink';
import V1SchemaFormSummary from './V1SchemaFormSummary';

import * as styles from './styles.module.scss';

const EventFormSummary = ({ report }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('details-view', { keyPrefix: 'reportFormSummary' });

  const eventSchema = useSelector((state) => report
    ? selectEventSchema(state, report.event_type, report.id)
    : null);
  const eventType = useSelector((state) => selectEventTypeByValue(state, report.event_type));

  const { displayTitle, eventTypeTitle } = useReport(report);

  // The user may not read an event's type, and then it has no schema to load.
  const isLoadingSchema = !!eventType && !eventSchema;

  useEffect(() => {
    if (isLoadingSchema) {
      dispatch(fetchEventTypeSchema(report.event_type, report.id));
    }
  }, [dispatch, isLoadingSchema, report.event_type, report.id]);

  if (isLoadingSchema) {
    return <div role="status">
      <ReportFormSummarySkeleton aria-hidden="true" />

      <span className="sr-only">{t('loadingLabel', { title: displayTitle })}</span>
    </div>;
  }

  return <div className={styles.reportFormSummary}>
    <dl className={styles.nonSchemaFields}>
      <div className={styles.nonSchemaField}>
        <dt>{t('reportTypeLabel')}</dt>

        <dd>{eventTypeTitle}</dd>
      </div>

      {!!report.reported_by?.name && <div className={styles.nonSchemaField}>
        <dt>{t('reportedByLabel')}</dt>

        <dd><SubjectLink subject={report.reported_by}>{report.reported_by.name}</SubjectLink></dd>
      </div>}
    </dl>

    {eventType?.version === 1 && <V1SchemaFormSummary eventSchema={eventSchema} report={report} />}

    {eventType?.version === 2 && <SchemaFormSummary
      formData={report?.event_details ?? {}}
      schema={eventSchema}
      sectionClassName={styles.schemaSection}
    />}
  </div>;
};

export default memo(EventFormSummary);
