import { FORM_ELEMENT_TYPES } from '../../utils/form-schemas/constants';

import {
  OTHER_SUBJECT_TYPES_TAB_KEY,
  selectFeaturedFieldsBySubjectSubtypeValue,
  selectSubjectSubtypesByValue,
  selectSubjectTypeTabs,
} from './';

const makeSubjectType = (value, subtypes = []) => ({ display: value, subtypes, value });

const RANGER_SCHEMA = {
  json: {
    properties: {
      call_sign: { deprecated: false, title: 'Call Sign', type: 'string' },
      height: { deprecated: false, title: 'Height', type: 'number' },
      notes: { deprecated: false, title: 'Notes', type: 'string' },
      weight: { deprecated: false, title: 'Weight', type: 'number' },
    },
    required: [],
    type: 'object',
  },
  ui: {
    fields: {
      call_sign: { inputType: 'SHORT_TEXT', isFeatured: true, parent: 'details', suffix: 'ignored', type: 'TEXT' },
      height: { isFeatured: true, parent: 'details', suffix: 'cm', type: 'NUMERIC' },
      notes: { inputType: 'LONG_TEXT', parent: 'details', type: 'TEXT' },
      weight: { isFeatured: true, parent: 'details', type: 'NUMERIC' },
    },
    headers: { identity: { label: 'Identity', section: 'details' } },
    order: ['details'],
    sections: {
      details: {
        columns: 2,
        conditions: [],
        isActive: true,
        label: '',
        leftColumn: [{ name: 'identity', type: 'header' }, { name: 'weight', type: 'field' }],
        rightColumn: [
          { name: 'notes', type: 'field' },
          { name: 'call_sign', type: 'field' },
          { name: 'height', type: 'field' },
        ],
      },
    },
  },
};

describe('selectors - subject-types', () => {
  let state;

  beforeEach(() => {
    state = { data: { subjectSubtypeSchemas: {}, subjectTypes: { error: null, isLoaded: true, types: [] } } };
  });

  describe('selectSubjectTypeTabs', () => {
    test('gives each of the first four subject types a tab of its own', () => {
      state.data.subjectTypes.types = ['person', 'vehicle', 'wildlife'].map((value) => makeSubjectType(value));

      expect(selectSubjectTypeTabs(state)).toEqual([
        { key: 'person', subjectTypes: [state.data.subjectTypes.types[0]] },
        { key: 'vehicle', subjectTypes: [state.data.subjectTypes.types[1]] },
        { key: 'wildlife', subjectTypes: [state.data.subjectTypes.types[2]] },
      ]);
    });

    test('groups the subject types after the fourth, and the built-in Other type, under one Other tab', () => {
      const [aircraft, other, person, stationary, vehicle, wildlife] = [
        'aircraft',
        'other',
        'person',
        'stationary-object',
        'vehicle',
        'wildlife',
      ].map((value) => makeSubjectType(value));
      state.data.subjectTypes.types = [aircraft, other, person, stationary, vehicle, wildlife];

      expect(selectSubjectTypeTabs(state)).toEqual([
        { key: 'aircraft', subjectTypes: [aircraft] },
        { key: 'person', subjectTypes: [person] },
        { key: 'stationary-object', subjectTypes: [stationary] },
        { key: 'vehicle', subjectTypes: [vehicle] },
        { key: OTHER_SUBJECT_TYPES_TAB_KEY, subjectTypes: [other, wildlife] },
      ]);
    });

    test('adds no Other tab when every subject type has a tab', () => {
      state.data.subjectTypes.types = [makeSubjectType('person')];

      expect(selectSubjectTypeTabs(state).map((tab) => tab.key)).toEqual(['person']);
    });
  });

  describe('selectSubjectSubtypesByValue', () => {
    test('maps the subtypes of every subject type by their value', () => {
      const elephant = { display: 'Elephant', subject_type: 'wildlife', value: 'elephant' };
      const ranger = { display: 'Ranger', subject_type: 'person', value: 'ranger' };
      state.data.subjectTypes.types = [
        makeSubjectType('person', [ranger]),
        makeSubjectType('vehicle'),
        { display: 'Wildlife', value: 'wildlife', subtypes: [elephant] },
      ];

      expect(selectSubjectSubtypesByValue(state)).toEqual(new Map([['ranger', ranger], ['elephant', elephant]]));
    });
  });

  describe('selectFeaturedFieldsBySubjectSubtypeValue', () => {
    const driver = { display: 'Driver', subject_type: 'person', value: 'driver' };
    const ranger = { display: 'Ranger', subject_type: 'person', value: 'ranger' };

    const getFeaturedFieldIds = (featuredFields) => featuredFields.map((featuredField) => featuredField.field.id);

    beforeEach(() => {
      state.data.subjectTypes.types = [makeSubjectType('person', [ranger, driver])];
    });

    test('maps only the subtypes whose schema loaded', () => {
      state.data.subjectSubtypeSchemas.driver = { isLoading: true };
      state.data.subjectSubtypeSchemas.ranger = { isLoading: false, schema: RANGER_SCHEMA };

      expect([...selectFeaturedFieldsBySubjectSubtypeValue(state).keys()]).toEqual(['ranger']);
    });

    test('keeps the order in which DAS lists the subtypes', () => {
      state.data.subjectSubtypeSchemas.driver = { isLoading: false, schema: RANGER_SCHEMA };
      state.data.subjectSubtypeSchemas.ranger = { isLoading: false, schema: RANGER_SCHEMA };

      expect([...selectFeaturedFieldsBySubjectSubtypeValue(state).keys()]).toEqual(['ranger', 'driver']);
    });

    test('gives the featured fields in form order, skipping headers and fields that are not featured', () => {
      state.data.subjectSubtypeSchemas.ranger = { isLoading: false, schema: RANGER_SCHEMA };

      expect(getFeaturedFieldIds(selectFeaturedFieldsBySubjectSubtypeValue(state).get('ranger')))
        .toEqual(['weight', 'call_sign', 'height']);
    });

    test('gives a numeric field its suffix, and any other field none', () => {
      state.data.subjectSubtypeSchemas.ranger = { isLoading: false, schema: RANGER_SCHEMA };

      expect(selectFeaturedFieldsBySubjectSubtypeValue(state).get('ranger').map((featuredField) => ({
        suffix: featuredField.suffix,
        type: featuredField.field.type,
      }))).toEqual([
        { suffix: null, type: FORM_ELEMENT_TYPES.NUMERIC },
        { suffix: null, type: FORM_ELEMENT_TYPES.TEXT },
        { suffix: 'cm', type: FORM_ELEMENT_TYPES.NUMERIC },
      ]);
    });

    test('gives a subtype no featured fields when its schema cannot be read', () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      state.data.subjectSubtypeSchemas.ranger = {
        isLoading: false,
        schema: { ...RANGER_SCHEMA, ui: { ...RANGER_SCHEMA.ui, fields: {} } },
      };

      expect(selectFeaturedFieldsBySubjectSubtypeValue(state).get('ranger')).toEqual([]);
      expect(console.warn).toHaveBeenCalledWith('error transforming the subject subtype schema', expect.any(Error));
    });
  });
});
