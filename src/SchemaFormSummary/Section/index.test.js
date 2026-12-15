import { Provider } from 'react-redux';

import { FORM_ELEMENT_TYPES, HEADER_ELEMENT_SIZES, ROOT_CANVAS_ID } from '../../utils/form-schemas/constants';
import { GPS_FORMATS } from '../../utils/location';
import { mockStore } from '../../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../../constants';
import { render, screen } from '../../test-utils';

import Section from './';

const RANGER_ID = '0715e547-c58e-48ae-be10-b982b36b4ef6';
const OTHER_RANGER_ID = '0d58daa2-e9c6-4ff3-b694-392ff0b3bb8f';

const FORM_ELEMENTS = {
  'choice_field': {
    details: { isRequired: false, label: 'Choice Field', multiple: true, options: [], value: 'choice_field' },
    id: 'choice_field',
    parentId: 'section-1',
    type: FORM_ELEMENT_TYPES.CHOICE_LIST,
  },
  'header-1': {
    details: { label: 'Large Header', size: HEADER_ELEMENT_SIZES.LARGE },
    id: 'header-1',
    parentId: 'section-1',
    type: FORM_ELEMENT_TYPES.HEADER,
  },
  'header-2': {
    details: { label: 'Medium Header', size: HEADER_ELEMENT_SIZES.MEDIUM },
    id: 'header-2',
    parentId: 'section-1',
    type: FORM_ELEMENT_TYPES.HEADER,
  },
  'location_field': {
    details: { isRequired: false, label: 'Location Field', value: 'location_field' },
    id: 'location_field',
    parentId: 'section-1',
    type: FORM_ELEMENT_TYPES.LOCATION,
  },
  'numeric_field': {
    details: { isRequired: false, label: 'Numeric Field', value: 'numeric_field' },
    id: 'numeric_field',
    parentId: 'section-1',
    type: FORM_ELEMENT_TYPES.NUMERIC,
  },
  'subject_field': {
    details: {
      hasSubjectOptions: true,
      isRequired: false,
      label: 'Subject Field',
      multiple: true,
      options: [
        { description: 'ranger', display: 'Seattle No. 5', value: RANGER_ID },
        { description: 'ranger', display: 'Mariana Castro', value: OTHER_RANGER_ID },
      ],
      value: 'subject_field',
    },
    id: 'subject_field',
    parentId: 'section-1',
    type: FORM_ELEMENT_TYPES.CHOICE_LIST,
  },
  'text_field': {
    details: { isRequired: false, label: 'Text Field', value: 'text_field' },
    id: 'text_field',
    parentId: 'section-1',
    type: FORM_ELEMENT_TYPES.TEXT,
  },
};

describe('SchemaFormSummary - Section', () => {
  let section, store;
  beforeEach(() => {
    store = { data: { subjectStore: {} }, view: { systemConfig: {} } };
    section = {
      details: {
        columns: 2,
        conditions: [],
        conditionsLogicalOperator: 'AND',
        label: 'Section Label',
        leftColumn: ['numeric_field', 'text_field'],
        rightColumn: ['location_field'],
      },
      id: 'section-1',
      parentId: ROOT_CANVAS_ID,
      type: FORM_ELEMENT_TYPES.SECTION,
    };
  });

  const renderSection = (props) => render(
    <Provider store={mockStore(store)}>
      <Section
        coordinatesRepresentation={GPS_FORMATS.DEG}
        formData={{ numeric_field: 10, text_field: 'Hello' }}
        formElements={FORM_ELEMENTS}
        section={section}
        {...props}
      />
    </Provider>
  );

  test('shows the section label as a heading', () => {
    renderSection();

    expect(screen.getByRole('heading', { level: 3, name: 'Section Label' })).toBeInTheDocument();
  });

  test('lets its caller style the section label', () => {
    renderSection({ labelClassName: 'legPlanLabel' });

    expect(screen.getByRole('heading', { level: 3, name: 'Section Label' })).toHaveClass('legPlanLabel');
  });

  test('does not show a heading when the section has no label', () => {
    section.details.label = '';

    renderSection();

    expect(screen.queryByRole('heading', { level: 3 })).toBeNull();
  });

  test('pairs every field label with its value in a definition list', () => {
    renderSection();

    expect(screen.getByText('Numeric Field').tagName).toBe('DT');
    expect(screen.getByText('10').tagName).toBe('DD');
  });

  test('groups consecutive fields in a single definition list', () => {
    renderSection();

    expect(screen.getByText('Numeric Field').closest('dl')).toBe(screen.getByText('Text Field').closest('dl'));
  });

  test('starts a new definition list after a header', () => {
    section.details.leftColumn = ['numeric_field', 'header-1', 'text_field'];

    renderSection();

    expect(screen.getByText('Numeric Field').closest('dl')).not.toBe(screen.getByText('Text Field').closest('dl'));
    expect(screen.getByRole('heading', { name: 'Large Header' }).closest('dl')).toBeNull();
  });

  test('shows the headers as headings themed by their size', () => {
    section.details.leftColumn = ['header-1', 'header-2'];

    renderSection();

    expect(screen.getByRole('heading', { level: 4, name: 'Large Header' })).toHaveClass('large');
    expect(screen.getByRole('heading', { level: 4, name: 'Medium Header' })).toHaveClass('medium');
  });

  test('shows a placeholder for a field the user left unanswered', () => {
    renderSection({ formData: { numeric_field: 10 } });

    expect(screen.getByText('Text Field').nextElementSibling).toHaveTextContent('-');
  });

  test('shows a placeholder for a field whose value is null', () => {
    renderSection({ formData: { numeric_field: 10, text_field: null } });

    expect(screen.getByText('Text Field').nextElementSibling).toHaveTextContent('-');
  });

  test('shows a placeholder for an empty multiple choice list', () => {
    section.details.leftColumn = ['choice_field'];

    renderSection({ formData: { choice_field: [] } });

    expect(screen.getByText('Choice Field').nextElementSibling).toHaveTextContent('-');
  });

  test('shows the fields of the right column when the section has two columns', () => {
    renderSection();

    expect(screen.getByText('Location Field')).toBeInTheDocument();
  });

  test('does not show the fields of the right column when the section has one column', () => {
    section.details.columns = 1;

    renderSection();

    expect(screen.queryByText('Location Field')).toBeNull();
  });

  test('shows location values in the given coordinates representation', () => {
    renderSection({ formData: { location_field: { latitude: 10.1234, longitude: 30.987 } } });

    expect(screen.getByText('10.123400°, 30.987000°')).toBeInTheDocument();
  });

  describe('a choice list of subjects', () => {
    beforeEach(() => {
      section.details.leftColumn = ['subject_field'];
      store.view.systemConfig = {
        [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
      };
    });

    const renderSubjectSection = (formData) => renderSection({ formData });

    test('links every chosen subject to its page', () => {
      renderSubjectSection({ subject_field: [RANGER_ID, OTHER_RANGER_ID] });

      expect(screen.getByText('Subject Field').nextElementSibling).toHaveTextContent('Seattle No. 5, Mariana Castro');
      expect(screen.getByRole('link', { name: 'Seattle No. 5' })).toHaveAttribute('href', `/subjects/${RANGER_ID}`);
      expect(screen.getByRole('link', { name: 'Mariana Castro' }))
        .toHaveAttribute('href', `/subjects/${OTHER_RANGER_ID}`);
    });

    test('links the subject of a single choice list', () => {
      renderSubjectSection({ subject_field: RANGER_ID });

      expect(screen.getByRole('link', { name: 'Seattle No. 5' })).toHaveAttribute('href', `/subjects/${RANGER_ID}`);
    });

    test('shows a subject stored by another attribute than its id as text', () => {
      renderSubjectSection({ subject_field: 'Seattle No. 5' });

      expect(screen.getByText('Seattle No. 5')).toBeVisible();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    test('shows a chosen subject that is gear as text, since gear has no page', () => {
      store.data.subjectStore[RANGER_ID] = { id: RANGER_ID, subject_subtype: 'ropeless_buoy_gearset' };
      renderSubjectSection({ subject_field: RANGER_ID });

      expect(screen.getByText('Seattle No. 5')).toBeVisible();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    test('shows a placeholder when no subject was chosen', () => {
      renderSubjectSection({ subject_field: [] });

      expect(screen.getByText('Subject Field').nextElementSibling).toHaveTextContent('-');
    });

    test('shows a placeholder when the value is an empty string', () => {
      renderSubjectSection({ subject_field: '' });

      expect(screen.getByText('Subject Field').nextElementSibling).toHaveTextContent('-');
    });

    test('leaves the empty strings of a list out of its subjects', () => {
      renderSubjectSection({ subject_field: ['', RANGER_ID] });

      expect(screen.getByText('Subject Field').nextElementSibling).toHaveTextContent(/^Seattle No\. 5$/);
      expect(screen.getAllByRole('link')).toHaveLength(1);
    });
  });
});
