import { createSelector } from 'reselect';

import { FORM_ELEMENT_TYPES, ROOT_CANVAS_ID } from '../../utils/form-schemas/constants';
import transformSchemaToFormElements from '../../utils/form-schemas/transformSchemaToFormElements';

export const OTHER_SUBJECT_TYPES_TAB_KEY = 'other';

const EMPTY_FEATURED_FIELDS = [];
const OTHER_SUBJECT_TYPE_VALUE = 'other';
const SUBJECT_TYPE_TAB_COUNT = 4;

const selectSubjectSubtypeSchemas = (state) => state.data.subjectSubtypeSchemas;
const selectSubjectTypes = (state) => state.data.subjectTypes.types;

// The fields a subject's summary shows, in form order, each with the suffix
// that follows a numeric value.
const getFeaturedFields = (schema) => {
  let formElements;
  try {
    formElements = transformSchemaToFormElements(schema);
  } catch (error) {
    console.warn('error transforming the subject subtype schema', error);

    return EMPTY_FEATURED_FIELDS;
  }

  return formElements[ROOT_CANVAS_ID].details.sections
    .flatMap((sectionId) => [
      ...formElements[sectionId].details.leftColumn,
      ...formElements[sectionId].details.rightColumn,
    ])
    .filter((formElementId) => formElements[formElementId].type !== FORM_ELEMENT_TYPES.HEADER
      && schema.ui.fields[formElementId]?.isFeatured)
    .map((formElementId) => ({
      field: formElements[formElementId],
      suffix: formElements[formElementId].type === FORM_ELEMENT_TYPES.NUMERIC
        ? schema.ui.fields[formElementId].suffix ?? null
        : null,
    }));
};

// The built-in Other type never takes a tab of its own, so it can't sit
// beside the tab of every other type, also called Other.
export const selectSubjectTypeTabs = createSelector(
  [selectSubjectTypes],
  (subjectTypes) => {
    const tabbedSubjectTypes = subjectTypes
      .filter((subjectType) => subjectType.value !== OTHER_SUBJECT_TYPE_VALUE)
      .slice(0, SUBJECT_TYPE_TAB_COUNT);
    const otherSubjectTypes = subjectTypes.filter((subjectType) => !tabbedSubjectTypes.includes(subjectType));

    return [
      ...tabbedSubjectTypes.map((subjectType) => ({ key: subjectType.value, subjectTypes: [subjectType] })),
      ...(otherSubjectTypes.length ? [{ key: OTHER_SUBJECT_TYPES_TAB_KEY, subjectTypes: otherSubjectTypes }] : []),
    ];
  }
);

export const selectSubjectSubtypesByValue = createSelector(
  [selectSubjectTypes],
  (subjectTypes) => new Map(subjectTypes.flatMap((subjectType) =>
    (subjectType.subtypes ?? []).map((subjectSubtype) => [subjectSubtype.value, subjectSubtype])))
);

// The subtypes whose schema loaded, in the order DAS lists them.
export const selectFeaturedFieldsBySubjectSubtypeValue = createSelector(
  [selectSubjectSubtypesByValue, selectSubjectSubtypeSchemas],
  (subjectSubtypesByValue, subjectSubtypeSchemas) => new Map(
    [...subjectSubtypesByValue.keys()]
      .filter((subjectSubtypeValue) => subjectSubtypeSchemas[subjectSubtypeValue]?.schema)
      .map((subjectSubtypeValue) => [
        subjectSubtypeValue,
        getFeaturedFields(subjectSubtypeSchemas[subjectSubtypeValue].schema),
      ])
  )
);
