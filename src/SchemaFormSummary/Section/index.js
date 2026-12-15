import { Fragment } from 'react';

import { EMPTY_VALUE } from '../../constants';
import { FORM_ELEMENT_TYPES, HEADER_ELEMENT_SIZES } from '../../utils/form-schemas/constants';
import getHumanizedFieldValue from '../../utils/form-schemas/getHumanizedFieldValue';
import useChoiceListSubject from '../../hooks/useChoiceListSubject';

import SubjectLink from '../../SubjectLink';

import * as styles from './styles.module.scss';

const HEADER_THEMES = {
  [HEADER_ELEMENT_SIZES.LARGE]: styles.large,
  [HEADER_ELEMENT_SIZES.MEDIUM]: styles.medium,
  [HEADER_ELEMENT_SIZES.SMALL]: styles.small,
};

const groupColumnChildren = (columnChildIds, formElements) => {
  const groups = [];

  columnChildIds.forEach((columnChildId) => {
    if (formElements[columnChildId].type === FORM_ELEMENT_TYPES.HEADER) {
      groups.push({ headerId: columnChildId });
    } else if (groups.at(-1)?.fieldIds) {
      groups.at(-1).fieldIds.push(columnChildId);
    } else {
      groups.push({ fieldIds: [columnChildId] });
    }
  });

  return groups;
};

const ChoiceListSubjectLink = ({ children, subjectId }) => {
  const subject = useChoiceListSubject(subjectId);

  return <SubjectLink subject={subject}>{children}</SubjectLink>;
};

const Section = ({
  className = '',
  coordinatesRepresentation,
  formData,
  formElements,
  labelClassName = '',
  section,
}) => {
  const renderFieldValue = (field) => {
    const value = formData[field.details.value];

    if (field.type === FORM_ELEMENT_TYPES.CHOICE_LIST && field.details.hasSubjectOptions) {
      // A value can hold empty strings, which name no subject.
      const subjectIds = [value ?? []].flat().filter((subjectId) => !!subjectId);

      return subjectIds.length > 0
        ? subjectIds.map((subjectId, index) => <Fragment key={subjectId}>
          {index > 0 && ', '}

          <ChoiceListSubjectLink subjectId={subjectId}>
            {field.details.options.find((option) => option.value === subjectId)?.display ?? subjectId}
          </ChoiceListSubjectLink>
        </Fragment>)
        : EMPTY_VALUE;
    }
    return getHumanizedFieldValue(field, value, EMPTY_VALUE, coordinatesRepresentation);
  };

  const renderColumn = (columnChildIds) => groupColumnChildren(columnChildIds, formElements).map((group) => {
    if (group.headerId) {
      const header = formElements[group.headerId];

      return <h4 className={`${styles.header} ${HEADER_THEMES[header.details.size]}`} key={group.headerId}>
        {header.details.label}
      </h4>;
    }

    return <dl className={styles.fields} key={group.fieldIds[0]}>
      {group.fieldIds.map((fieldId) => <div className={styles.field} key={fieldId}>
        <dt className={styles.fieldLabel}>{formElements[fieldId].details.label}</dt>

        <dd className={styles.fieldValue}>{renderFieldValue(formElements[fieldId])}</dd>
      </div>)}
    </dl>;
  });

  return <div className={`${styles.section} ${className}`}>
    {!!section.details.label && <h3 className={`${styles.sectionLabel} ${labelClassName}`}>
      {section.details.label}
    </h3>}

    <div className={styles.columns}>
      <div
        className={`${styles.column} ${section.details.columns === 1 ? styles.fullWidth : styles.halfWidthLeft}`}
      >
        {renderColumn(section.details.leftColumn)}
      </div>

      {section.details.columns === 2 && <div className={`${styles.column} ${styles.halfWidthRight}`}>
        {renderColumn(section.details.rightColumn)}
      </div>}
    </div>
  </div>;
};

export default Section;
