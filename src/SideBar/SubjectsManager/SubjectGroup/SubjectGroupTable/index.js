import { useContext, useId } from 'react';
import uniqBy from 'lodash/uniqBy';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as ChevronRightIcon } from '../../../../common/images/icons/chevron-right.svg';

import { calcDisplayNameForSubject, getSubjectLastUpdateTime } from '../../../../utils/subjects';
import { calcUrlForImage } from '../../../../utils/img';
import { EMPTY_VALUE, TAB_KEYS } from '../../../../constants';
import getHumanizedFieldValue from '../../../../utils/form-schemas/getHumanizedFieldValue';
import { ROW_CONTROL_SELECTOR, SUBJECT_GROUPS_PATH_SEGMENT } from '../../utils/constants';
import { selectCoordinatesRepresentation } from '../../../../selectors/location';
import { TrackerContext } from '../../../../utils/analytics';
import useNavigate from '../../../../hooks/useNavigate';

import DateTime from '../../../../DateTime';
import Link from '../../../../Link';
import SubjectsMapActions from '../../SubjectsMapActions';
import SubjectsVisibilityCheckbox from '../../SubjectsVisibilityCheckbox';

import * as styles from './styles.module.scss';

// The name, last update and updated by columns.
const SUBJECT_COLUMN_COUNT = 3;

const getSubjectGroupPath = (subjectGroupId) => `/${TAB_KEYS.SUBJECTS}/${SUBJECT_GROUPS_PATH_SEGMENT}/${subjectGroupId}`;

const getSubjectPath = (subject) => `/${TAB_KEYS.SUBJECTS}/${subject.id}`;

// A row opens its subject or group, but the controls it carries act on it in
// place, and its menus open through portals from outside the row.
const isRowClick = (event) => event.currentTarget.contains(event.target)
  && !event.target.closest(ROW_CONTROL_SELECTOR);

// TODO: Wait for DAS to serve each subject's current state, which
// these columns read in the shape proposed for it.
const renderUpdatedBy = (subject) => {
  const updatedBy = subject.state?.updated_by;

  if (updatedBy?.event) {
    return <Link className={styles.link} to={`/${TAB_KEYS.EVENTS}/${updatedBy.event.id}`}>
      {updatedBy.event.title}
    </Link>;
  }
  // TODO: Link the patrol leg once DAS settles the shape of its reference.
  return updatedBy?.source?.name ?? EMPTY_VALUE;
};

const SubjectGroupTable = ({ featuredFieldsBySubjectSubtypeValue, hasHeader = false, subjectGroup }) => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectGroup.subjectGroupTable' });
  // Loads the namespace the humanized field values read their strings from.
  useTranslation('schema-form');

  const navigate = useNavigate();

  const coordinatesRepresentation = useSelector(selectCoordinatesRepresentation);

  const tracker = useContext(TrackerContext);

  const headingId = useId();

  const subjectSubtypeValues = new Set(subjectGroup.childSubjects.map((subject) => subject.subject_subtype));
  // Subtypes featuring a field of the same name share its column, labeled as
  // the first subtype labels it.
  const featuredFieldColumns = uniqBy(
    [...featuredFieldsBySubjectSubtypeValue.keys()]
      .filter((subjectSubtypeValue) => subjectSubtypeValues.has(subjectSubtypeValue))
      .flatMap((subjectSubtypeValue) => featuredFieldsBySubjectSubtypeValue.get(subjectSubtypeValue)),
    (featuredField) => featuredField.field.id
  );

  // Each subject reads the field as its own subtype defines it.
  const renderFeaturedFieldValue = (subject, featuredFieldColumn) => {
    const featuredField = featuredFieldsBySubjectSubtypeValue.get(subject.subject_subtype)
      ?.find((subjectFeaturedField) => subjectFeaturedField.field.id === featuredFieldColumn.field.id);
    if (!featuredField) {
      return EMPTY_VALUE;
    }

    const value = subject.state?.attributes?.[featuredField.field.details.value]?.value;
    const humanizedValue = getHumanizedFieldValue(featuredField.field, value, EMPTY_VALUE, coordinatesRepresentation);

    return featuredField.suffix && humanizedValue !== EMPTY_VALUE
      ? `${humanizedValue} ${featuredField.suffix}`
      : humanizedValue;
  };

  const onSubjectGroupClick = (subjectGroupId) => (event) => {
    if (isRowClick(event)) {
      navigate(getSubjectGroupPath(subjectGroupId));

      tracker.track('Open a subject group');
    }
  };

  const onSubjectRowClick = (subject) => (event) => {
    if (isRowClick(event)) {
      navigate(getSubjectPath(subject));

      tracker.track('Open a subject');
    }
  };

  const renderViewSubjectGroupLink = (subjectGroupNode) => <Link
    aria-label={t('viewSubjectGroupButtonLabel', { name: subjectGroupNode.name })}
    className={styles.viewButton}
    onClick={() => tracker.track('Open a subject group')}
    title={t('viewSubjectGroupButtonLabel', { name: subjectGroupNode.name })}
    to={getSubjectGroupPath(subjectGroupNode.subjectGroupId)}
  >
    <ChevronRightIcon aria-hidden="true" />
  </Link>;

  return <section aria-labelledby={hasHeader ? headingId : undefined} className={styles.subjectGroupTable}>
    {hasHeader && <header className={styles.header} onClick={onSubjectGroupClick(subjectGroup.subjectGroupId)}>
      <SubjectsVisibilityCheckbox
        aria-label={t('visibilityCheckboxLabel', { name: subjectGroup.name })}
        subjects={subjectGroup.subjects}
      />

      <h3 className={styles.title} id={headingId}>{subjectGroup.name}</h3>

      <div className={styles.actions}>
        <SubjectsMapActions name={subjectGroup.name} subjects={subjectGroup.subjects} />

        {renderViewSubjectGroupLink(subjectGroup)}
      </div>
    </header>}

    <div className={styles.tableWrapper}>
      <table className={styles.table}>
        <caption className="sr-only">{subjectGroup.name ?? t('tableCaption')}</caption>

        {subjectGroup.childSubjects.length > 0 && <thead>
          <tr>
            <th className={styles.visibilityColumn} scope="col">
              <span className="sr-only">{t('visibilityColumnTitle')}</span>
            </th>

            <th scope="col">{t('nameColumnTitle')}</th>

            <th className={styles.lastUpdateColumn} scope="col">{t('lastUpdateColumnTitle')}</th>

            <th className={styles.updatedByColumn} scope="col">{t('updatedByColumnTitle')}</th>

            {featuredFieldColumns.map((featuredFieldColumn) => <th
              className={styles.featuredFieldColumn}
              key={featuredFieldColumn.field.id}
              scope="col"
            >
              {featuredFieldColumn.field.details.label}
            </th>)}

            <th className={styles.actionsColumn} scope="col">
              <span className="sr-only">{t('actionsColumnTitle')}</span>
            </th>
          </tr>
        </thead>}

        <tbody>
          {subjectGroup.childSubjects.map((subject) => <tr
            className={styles.row}
            key={subject.id}
            onClick={onSubjectRowClick(subject)}
          >
            <td className={styles.visibilityColumn}>
              <SubjectsVisibilityCheckbox
                aria-label={t('visibilityCheckboxLabel', { name: calcDisplayNameForSubject(subject) })}
                subjects={[subject]}
              />
            </td>

            <th className={styles.nameColumn} scope="row">
              <div className={styles.subjectName}>
                <span aria-hidden="true" className={styles.icon}>
                  {!!subject.image_url && <img alt="" src={calcUrlForImage(subject.image_url)} />}
                </span>

                {calcDisplayNameForSubject(subject)}
              </div>
            </th>

            <td className={styles.lastUpdateColumn}>
              {getSubjectLastUpdateTime(subject)
                ? <DateTime date={getSubjectLastUpdateTime(subject)} showElapsed={false} />
                : EMPTY_VALUE}
            </td>

            <td>{renderUpdatedBy(subject)}</td>

            {featuredFieldColumns.map((featuredFieldColumn) => <td key={featuredFieldColumn.field.id}>
              {renderFeaturedFieldValue(subject, featuredFieldColumn)}
            </td>)}

            <td className={styles.actionsColumn}>
              <div className={styles.actions}>
                <SubjectsMapActions name={calcDisplayNameForSubject(subject)} subjects={[subject]} />

                <Link
                  aria-label={t('viewSubjectButtonLabel', { name: calcDisplayNameForSubject(subject) })}
                  className={styles.viewButton}
                  onClick={() => tracker.track('Open a subject')}
                  title={t('viewSubjectButtonLabel', { name: calcDisplayNameForSubject(subject) })}
                  to={getSubjectPath(subject)}
                >
                  <ChevronRightIcon aria-hidden="true" />
                </Link>
              </div>
            </td>
          </tr>)}

          {subjectGroup.childGroups.map((childGroup) => <tr
            className={`${styles.row} ${styles.subjectGroupRow}`}
            key={childGroup.id}
            onClick={onSubjectGroupClick(childGroup.subjectGroupId)}
          >
            <td className={styles.visibilityColumn}>
              <SubjectsVisibilityCheckbox
                aria-label={t('visibilityCheckboxLabel', { name: childGroup.name })}
                subjects={childGroup.subjects}
              />
            </td>

            <th className={styles.nameColumn} colSpan={SUBJECT_COLUMN_COUNT + featuredFieldColumns.length} scope="row">
              {childGroup.name}
            </th>

            <td className={styles.actionsColumn}>
              <div className={styles.actions}>{renderViewSubjectGroupLink(childGroup)}</div>
            </td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </section>;
};

export default SubjectGroupTable;
