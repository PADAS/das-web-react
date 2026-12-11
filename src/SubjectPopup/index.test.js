import userEvent from '@testing-library/user-event';

import { Provider, useSelector }  from 'react-redux';

import { GPS_FORMATS } from '../utils/location';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../constants';

import { subjectFeatureWithMultipleDeviceProps, subjectFeatureWithOneDeviceProp, staticSubjectFeature } from '../__test-helpers/fixtures/subjects';

import eventCategories from '../__test-helpers/fixtures/event-categories';
import { eventTypes } from '../__test-helpers/fixtures/event-types';
import { getSubjectDefaultDeviceProperty } from '../utils/subjects';
import { render, screen, within } from '../test-utils';
import { mockStore } from '../__test-helpers/MockStore';

import SubjectPopup from './';

jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useSelector: jest.fn(),
}));


describe('SubjectPopup', () => {
  let renderWithWrapper, Wrapper, state;
  beforeEach(() => {
    state = {
      data: {
        eventCategories,
        eventTypes,
        eventFilter: {
          filter: {
            date_range: {
              lower: null,
              upper: null,
            },
          },
        },
        tracks: {},
      },
      view: {
        coordinateReferenceSystems: {
          selectedCoordinateRepresentations: Object.values(GPS_FORMATS),
          storedSystems: [],
        },
        heatmapSubjectIDs: [],
        systemConfig: {},
        timeSliderState: {
          active: false,
          virtualDate: null,
        },
        trackSettings: {
          origin: 'customLength',
          length: 21,
        },
        subjectTrackState: {
          visible: [],
          pinned: [],
        },
        patrolTrackState: {
          hiddenSubjects: {},
          pinned: [],
          visible: [],
        },
        userPreferences: {
          gpsFormat: GPS_FORMATS.DEG,
        },
      },
    };

    useSelector.mockImplementation(selectorFn => selectorFn(state));

  });

  describe('generic popup', () => {
    beforeEach(() => {
      jest.spyOn(document, 'querySelector').mockImplementation(() => ({
        clientHeight: 1000,
        clientWidth: 1000,
      }));

      /* eslint-disable-next-line react/display-name */
      Wrapper = ({ children }) => <Provider store={mockStore(state)}>{children}</Provider>;

      renderWithWrapper = (Component) => render(Component, { wrapper: Wrapper });

      renderWithWrapper(<SubjectPopup data={subjectFeatureWithMultipleDeviceProps} />);
    });

    test('showing the subject name', () => {
      expect(screen.getByText('RD-001')).toBeInTheDocument();
    });

    test('toggling multiple device properties', async () => {
      const additionalPropsToggleBtn = await screen.getByTestId('additional-props-toggle-btn');

      await userEvent.click(additionalPropsToggleBtn);

      const additionalProps = await screen.findByTestId('additional-props');
      const deviceStatusProps = subjectFeatureWithMultipleDeviceProps.properties.device_status_properties;

      deviceStatusProps
        .flatMap((deviceStatusProp) => [deviceStatusProp.label, deviceStatusProp.value])
        .filter((text) => text.length)
        .forEach((text) => expect(additionalProps).toHaveTextContent(text));

      await userEvent.click(additionalPropsToggleBtn);
      expect(additionalProps).not.toBeVisible();
    });

    test('listing individual device properties', async () => {
      const { container } = renderWithWrapper(<SubjectPopup data={subjectFeatureWithOneDeviceProp} />);

      const [statusProp] = subjectFeatureWithOneDeviceProp.properties.device_status_properties;
      const additionalProps = within(container).getByTestId('additional-props');

      expect(additionalProps).toHaveTextContent(statusProp.label);
      expect(additionalProps).toHaveTextContent(statusProp.units);
      expect(additionalProps).toHaveTextContent(statusProp.value);
    });

    test('render additional props with boolean values', async () => {
      const { container } = renderWithWrapper(<SubjectPopup data={subjectFeatureWithOneDeviceProp} />);

      const additionalPropsValues = within(container).getAllByTestId('additional-props-value');
      expect(additionalPropsValues[1]).toHaveTextContent('false');
    });
  });

  describe('Stationary Subjects popup', () => {
    const defaultSubjectProperty = getSubjectDefaultDeviceProperty(staticSubjectFeature);
    const defaultSubjectValue = `${defaultSubjectProperty.value} ${defaultSubjectProperty.units}`;
    staticSubjectFeature.properties.default_status_value = defaultSubjectValue;

    beforeEach(() => {
      renderWithWrapper(<SubjectPopup data={staticSubjectFeature} />);
    });

    test('render default featured property for stationary subjects', async () => {
      const defaultStatusElement = await screen.findByTestId('header-default-status-property');

      expect(defaultStatusElement).toBeDefined();
      expect(defaultStatusElement).toHaveTextContent(defaultSubjectValue);
    });

  });

  describe('subject page link', () => {
    beforeEach(() => {
      jest.spyOn(document, 'querySelector').mockImplementation(() => ({ clientHeight: 1000, clientWidth: 1000 }));
    });

    const renderSubjectPopup = () => render(
      <Provider store={mockStore(state)}><SubjectPopup data={subjectFeatureWithMultipleDeviceProps} /></Provider>
    );

    test('links the subject name to its page while the subject page is available', () => {
      state.view.systemConfig = {
        [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
      };
      renderSubjectPopup();

      expect(screen.getByRole('heading', { name: 'RD-001' }))
        .toContainElement(screen.getByRole('link', { name: 'RD-001' }));
      expect(screen.getByRole('link', { name: 'RD-001' }))
        .toHaveAttribute('href', `/subjects/${subjectFeatureWithMultipleDeviceProps.properties.id}`);
    });

    test('shows the subject name as text while the subject page is unavailable', () => {
      renderSubjectPopup();

      expect(screen.getByRole('heading', { name: 'RD-001' })).toBeVisible();
      expect(screen.queryByRole('link', { name: 'RD-001' })).not.toBeInTheDocument();
    });
  });
});
