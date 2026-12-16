import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { BOOTSTRAP_DEFAULTS, PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../../../constants';
import { CHOICE_LIST_ELEMENT_INPUT_TYPES } from '../../../utils/form-schemas/constants';
import { mockStore } from '../../../__test-helpers/MockStore';
import { render, screen } from '../../../test-utils';

import ChoiceList from './';

const RANGER_ID = '048fdcef-f599-4205-8b44-1536d46645aa';

describe('SchemaForm - formElements - ChoiceList', () => {
  let store;
  beforeEach(() => {
    store = {
      data: { subjectStore: {} },
      view: {
        systemConfig: {
          [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
          previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
        },
      },
    };
  });

  const defaultProps = {
    details: {
      inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.DROPDOWN,
      options: [
        {
          description: 'ranger',
          display: 'DumboAlfonso',
          value: '048fdcef-f599-4205-8b44-1536d46645aa',
        },
        {
          description: 'system',
          display: 'EarthRanger System',
          value: '0d553bb7-5c4f-43d7-9b82-a561a668ae64',
        },
        {
          description: 'manager',
          display: 'frank',
          value: '0d9fbeea-5252-4723-ba59-ca696baef2d9',
        },
      ],
      description: 'A really great description',
      hint: 'This is a placeholder',
      multiple: true,
      isRequired: false,
      label: 'Choice list label'
    },
    error: null,
    formElementId: 'a-choice',
    onFieldChange: () => {},
    value: undefined
  };

  const renderChoiceList = (props = defaultProps) => render(
    <Provider store={mockStore(store)}>
      <ChoiceList {...props} />
    </Provider>
  );

  const renderSubjectChoiceList = (detailsOverrides, otherProps) => renderChoiceList({
    ...defaultProps,
    details: { ...defaultProps.details, hasSubjectOptions: true, multiple: false, ...detailsOverrides },
    value: RANGER_ID,
    ...otherProps,
  });

  describe('Dropdown', () => {
    test('shows a non read only choice-list field as a Dropdown', () => {
      renderChoiceList();

      expect(screen.getByRole('combobox', { name: 'Choice list label' })).not.toHaveAttribute('aria-readonly');
    });

    test('shows a read only choice-list field as a Dropdown', () => {
      renderChoiceList({ ...defaultProps, readOnly: true });

      expect(screen.getByRole('combobox', { name: 'Choice list label' })).toHaveAttribute('aria-readonly', 'true');
    });

    test('shows a non required choice-list field as a Dropdown', () => {
      renderChoiceList({
        ...defaultProps
      });

      expect(screen.getByRole('combobox', { name: 'Choice list label' })).not.toBeRequired();
    });

    test('shows a required choice-list field as a Dropdown', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          isRequired: true
        }
      });

      expect(screen.getByRole('combobox', { name: 'Choice list label' })).toBeRequired();
    });

    test('does not show an error state in the label if the value is valid', () => {
      renderChoiceList();

      expect(screen.getByText('Choice list label')).not.toHaveClass('error');
    });

    test('shows an error state in the label if the value is invalid', () => {
      renderChoiceList({
        ...defaultProps,
        error: {
          message: 'A incredible error message'
        }
      });


      expect(screen.getByText('Choice list label')).toHaveClass('error');
      expect(screen.getByText('A incredible error message')).toBeVisible();
    });

    test('does not show the description', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          description: null
        }
      });

      expect(screen.getByRole('combobox', { name: 'Choice list label' })).not.toHaveAccessibleDescription();
    });

    test('shows the description', () => {
      renderChoiceList();

      const description = screen.getByRole('paragraph');

      expect(description).not.toHaveClass('error');
      expect(description).toHaveTextContent('A really great description');
      expect(screen.getByRole('combobox', { name: 'Choice list label' })).toHaveAccessibleDescription('A really great description');
    });

    test('shows a valid input when there are no errors', () => {
      renderChoiceList();

      const choiceListInput = screen.getByRole('combobox');

      expect(choiceListInput).toBeValid();
      expect(choiceListInput).not.toHaveAccessibleErrorMessage();
    });

    test('shows an invalid input when there are errors', () => {
      renderChoiceList({
        ...defaultProps,
        error: {
          message: 'A incredible error message'
        }
      });

      const choiceListInput = screen.getByRole('combobox');
      const description = screen.getByText('A incredible error message');

      expect(choiceListInput).toBeInvalid();
      expect(choiceListInput).toHaveAccessibleErrorMessage('A incredible error message');
      expect(description).toHaveClass('error');
    });

    test('shows the displayable options in the dropdown menu', async () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          options: [
            { description: 'wallaby', display: 'Roo', value: 'v-roo-1' },
            { description: 'insect', display: 'Ant', value: 'v-ant' },
            { description: 'kangaroo', display: 'Roo', value: 'v-roo-2' },
            { description: 'reptile', display: 'Boa', value: 'v-boa' },
          ]
        }
      });

      await userEvent.type(screen.getByRole('combobox'), '{arrowdown}');

      const options = screen.getAllByRole('option');

      expect(options).toHaveLength(4);
      expect(options[0]).toHaveAccessibleName('Roo wallaby');
      expect(options[1]).toHaveAccessibleName('Ant');
      expect(options[2]).toHaveAccessibleName('Roo kangaroo');
      expect(options[3]).toHaveAccessibleName('Boa');
    });

    test('allow to select single option when the choice list is set to single selection', async () => {
      const onFieldChange = jest.fn();

      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          multiple: false
        },
        onFieldChange
      });

      expect(onFieldChange).toHaveBeenCalledTimes(0);

      await userEvent.type(screen.getByRole('combobox'), '{arrowdown}');

      await userEvent.click(screen.getByText('EarthRanger System'));

      expect(onFieldChange).toHaveBeenCalledTimes(1);
      expect(onFieldChange).toHaveBeenCalledWith('a-choice', '0d553bb7-5c4f-43d7-9b82-a561a668ae64');
    });

    test('allow to select multiple options when the choice list is set to multiple selection', async () => {
      const onFieldChange = jest.fn();
      renderChoiceList({
        ...defaultProps,
        onFieldChange
      });

      expect(onFieldChange).toHaveBeenCalledTimes(0);

      const dropdown = screen.getByRole('combobox');

      await userEvent.type(dropdown, '{arrowdown}');

      await userEvent.click(screen.getByText('EarthRanger System'));

      expect(onFieldChange).toHaveBeenCalledWith('a-choice', [
        '0d553bb7-5c4f-43d7-9b82-a561a668ae64'
      ]);

      await userEvent.type(dropdown, '{arrowdown}');

      await userEvent.click(screen.getByText('frank'));

      expect(onFieldChange).toHaveBeenCalledWith('a-choice', [
        '0d9fbeea-5252-4723-ba59-ca696baef2d9'
      ]);

      expect(onFieldChange).toHaveBeenCalledTimes(2);
    });

    test('renders the open menu in a portal on the document body above the modal layer so it is not clipped', async () => {
      renderChoiceList();

      await userEvent.type(screen.getByRole('combobox'), '{arrowdown}');

      let menuPortal = await screen.findByRole('listbox');
      while (menuPortal.parentElement && menuPortal.parentElement !== document.body) {
        menuPortal = menuPortal.parentElement;
      }

      expect(menuPortal.parentElement).toBe(document.body);
      expect(menuPortal).toHaveStyle({ zIndex: BOOTSTRAP_DEFAULTS.MODAL_ZINDEX + 1 });
    });

    test('links the chosen subject to its page', () => {
      renderSubjectChoiceList();

      expect(screen.getByRole('link', { name: 'View DumboAlfonso' })).toHaveAttribute('href', `/subjects/${RANGER_ID}`);
    });

    test('links the chosen subject of a read only field to its page', () => {
      renderSubjectChoiceList({}, { readOnly: true });

      expect(screen.getByRole('link', { name: 'View DumboAlfonso' })).toBeInTheDocument();
    });

    test('links the chip of each chosen subject of a field that takes several', () => {
      renderSubjectChoiceList({ multiple: true }, { value: [RANGER_ID] });

      expect(screen.getByRole('link', { name: 'DumboAlfonso' })).toHaveAttribute('href', `/subjects/${RANGER_ID}`);
      expect(screen.queryByRole('link', { name: /^View/ })).not.toBeInTheDocument();
    });

    test('keeps a chosen subject when Backspace is pressed on the link of its chip', async () => {
      const onFieldChange = jest.fn();
      renderSubjectChoiceList({ multiple: true }, { onFieldChange, value: [RANGER_ID] });

      screen.getByRole('link', { name: 'DumboAlfonso' }).focus();
      await userEvent.keyboard('{Backspace}');

      expect(onFieldChange).not.toHaveBeenCalled();
    });

    test('does not open the menu when the link of a chip is pressed', async () => {
      renderSubjectChoiceList({ multiple: true }, { value: [RANGER_ID] });

      await userEvent.pointer({ keys: '[MouseLeft>]', target: screen.getByRole('link', { name: 'DumboAlfonso' }) });

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });

    test('does not link a subject stored by another attribute than its id', () => {
      renderSubjectChoiceList({
        options: [{ description: 'ranger', display: 'DumboAlfonso', value: 'DumboAlfonso' }],
      }, { value: 'DumboAlfonso' });

      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    test('does not link the choice of a list whose options are not subjects', () => {
      renderSubjectChoiceList({ hasSubjectOptions: false });

      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });
  });

  describe('List', () => {
    test('shows a non read only choice-list field as a List', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST
        }
      });

      expect(screen.getByRole('checkbox', { name: 'DumboAlfonso' })).not.toHaveAttribute('readonly');
      expect(screen.getByRole('checkbox', { name: 'EarthRanger System' })).not.toHaveAttribute('readonly');
      expect(screen.getByRole('checkbox', { name: 'frank' })).not.toHaveAttribute('readonly');
    });

    test('shows a read only choice-list field as a List', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST
        },
        readOnly: true
      });

      expect(screen.getByRole('checkbox', { name: 'DumboAlfonso' })).toHaveAttribute('readonly');
      expect(screen.getByRole('checkbox', { name: 'EarthRanger System' })).toHaveAttribute('readonly');
      expect(screen.getByRole('checkbox', { name: 'frank' })).toHaveAttribute('readonly');
    });

    test('shows a non required choice-list field as a List', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST
        }
      });

      expect(screen.getByRole('checkbox', { name: 'DumboAlfonso' })).not.toBeRequired();
    });

    test('shows a required choice-list field as a List', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST,
          isRequired: true
        }
      });

      expect(screen.getByRole('checkbox', { name: 'DumboAlfonso' })).toBeRequired();
    });

    test('does not show an error state in the label if the value is valid', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST
        }
      });

      expect(screen.getByText('Choice list label')).not.toHaveClass('error');
    });

    test('shows an error state in the label if the value is invalid', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST
        },
        error: {
          message: 'A incredible error message'
        }
      });


      expect(screen.getByRole('group')).toHaveClass('error');
      expect(screen.getByText('A incredible error message')).toBeVisible();
    });

    test('does not show the description', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          description: null,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST
        }
      });

      expect(screen.getByRole('checkbox', { name: 'DumboAlfonso' })).not.toHaveAccessibleDescription();
    });

    test('shows the description', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST
        }
      });

      const description = screen.getByRole('paragraph');

      expect(description).not.toHaveClass('error');
      expect(description).toHaveTextContent('A really great description');
      expect(screen.getByRole('group', { name: 'Choice list label' })).toHaveAccessibleDescription('A really great description');
    });

    test('shows a valid input when there are no errors', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST
        }
      });

      const fieldset = screen.getByRole('group');

      expect(fieldset).toBeValid();
      expect(fieldset).not.toHaveAccessibleErrorMessage();
    });

    test('shows an invalid input when there are errors', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST
        },
        error: {
          message: 'A incredible error message'
        }
      });

      const fieldset = screen.getByRole('group');
      const description = screen.getByText('A incredible error message');

      expect(fieldset).toBeInvalid();
      expect(fieldset).toHaveAccessibleErrorMessage('A incredible error message');
      expect(description).toHaveClass('error');
    });

    test('shows the displayable options in the list', () => {
      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST,
          options: [
            { description: 'wallaby', display: 'Roo', value: 'v-roo-1' },
            { description: 'insect', display: 'Ant', value: 'v-ant' },
            { description: 'kangaroo', display: 'Roo', value: 'v-roo-2' },
            { description: 'reptile', display: 'Boa', value: 'v-boa' },
          ]
        }
      });

      const checkboxes = screen.getAllByRole('checkbox');

      expect(checkboxes).toHaveLength(4);
      expect(checkboxes[0]).toHaveAccessibleName('Roo wallaby');
      expect(checkboxes[1]).toHaveAccessibleName('Ant');
      expect(checkboxes[2]).toHaveAccessibleName('Roo kangaroo');
      expect(checkboxes[3]).toHaveAccessibleName('Boa');
    });

    test('allow to select single option when the choice list is set to single selection', async () => {
      const onFieldChange = jest.fn();

      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST,
          multiple: false
        },
        onFieldChange
      });

      expect(onFieldChange).toHaveBeenCalledTimes(0);

      await userEvent.click(screen.getByText('EarthRanger System'));

      expect(onFieldChange).toHaveBeenCalledTimes(1);
      expect(onFieldChange).toHaveBeenCalledWith('a-choice', '0d553bb7-5c4f-43d7-9b82-a561a668ae64');
    });

    test('allow to select multiple options when the choice list is set to multiple selection', async () => {
      const onFieldChange = jest.fn();

      renderChoiceList({
        ...defaultProps,
        details: {
          ...defaultProps.details,
          inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST
        },
        onFieldChange
      });

      expect(onFieldChange).toHaveBeenCalledTimes(0);

      await userEvent.click(screen.getByText('EarthRanger System'));

      expect(onFieldChange).toHaveBeenCalledWith('a-choice', [
        '0d553bb7-5c4f-43d7-9b82-a561a668ae64'
      ]);

      await userEvent.click(screen.getByText('frank'));

      expect(onFieldChange).toHaveBeenCalledWith('a-choice', [
        '0d9fbeea-5252-4723-ba59-ca696baef2d9'
      ]);

      expect(onFieldChange).toHaveBeenCalledTimes(2);
    });


    test('links each chosen subject to its page, and no other', () => {
      renderSubjectChoiceList(
        { inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST, multiple: true },
        { value: [RANGER_ID] }
      );

      expect(screen.getByRole('link', { name: 'View DumboAlfonso' })).toHaveAttribute('href', `/subjects/${RANGER_ID}`);
      expect(screen.getAllByRole('link')).toHaveLength(1);
    });

    test('links the chosen subject of a single choice list to its page', () => {
      renderSubjectChoiceList({ inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST });

      expect(screen.getByRole('link', { name: 'View DumboAlfonso' })).toHaveAttribute('href', `/subjects/${RANGER_ID}`);
    });

    test('does not link the choices of a list whose options are not subjects', () => {
      renderSubjectChoiceList({ hasSubjectOptions: false, inputType: CHOICE_LIST_ELEMENT_INPUT_TYPES.LIST });

      expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });
  });
});
