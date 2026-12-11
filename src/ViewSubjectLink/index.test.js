import { Provider } from 'react-redux';
import { useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../constants';
import { render, screen } from '../test-utils';

import ViewSubjectLink from './';

const LocationDisplay = () => <span data-testid="viewSubjectLink-location">{useLocation().pathname}</span>;

describe('ViewSubjectLink', () => {
  let store, subject;
  beforeEach(() => {
    store = {
      view: {
        systemConfig: {
          [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
          previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
        },
      },
    };
    subject = { id: 'subject-id', name: 'Ranger 1', subject_subtype: 'ranger' };
  });

  const renderViewSubjectLink = (props = {}) => render(
    <Provider store={mockStore(store)}>
      <ViewSubjectLink subject={subject} subjectName="Ranger 1" {...props} />

      <LocationDisplay />
    </Provider>
  );

  test('opens the subject page', async () => {
    renderViewSubjectLink();

    await userEvent.click(screen.getByRole('link', { name: 'View Ranger 1' }));

    expect(screen.getByTestId('viewSubjectLink-location')).toHaveTextContent('/subjects/subject-id');
  });

  test('says where it leads in its tooltip', () => {
    renderViewSubjectLink();

    expect(screen.getByRole('link', { name: 'View Ranger 1' })).toHaveAttribute('title', 'View subject');
  });

  test('does not render for gear, which has no subject page', () => {
    subject.subject_subtype = 'ropeless_buoy_gearset';
    renderViewSubjectLink();

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  test('does not render while subject pages are off', () => {
    store.view.systemConfig.previewFeatures = {};
    renderViewSubjectLink();

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
