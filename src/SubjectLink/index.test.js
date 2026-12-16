import { Provider } from 'react-redux';
import { useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SUBJECT_FEATURE_CONTENT_TYPE, SYSTEM_CONFIG_FLAGS } from '../constants';
import { render, screen } from '../test-utils';

import SubjectLink from './';

const LocationDisplay = () => <span data-testid="subjectLink-location">{useLocation().pathname}</span>;

describe('SubjectLink', () => {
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

  const renderSubjectLink = (props = {}) => render(
    <Provider store={mockStore(store)}>
      <SubjectLink subject={subject} {...props}>Ranger 1</SubjectLink>

      <LocationDisplay />
    </Provider>
  );

  test('opens the subject page', async () => {
    renderSubjectLink();

    await userEvent.click(screen.getByRole('link', { name: 'Ranger 1' }));

    expect(screen.getByTestId('subjectLink-location')).toHaveTextContent('/subjects/subject-id');
  });

  test('links a reporter that is a subject', () => {
    subject.content_type = SUBJECT_FEATURE_CONTENT_TYPE;
    renderSubjectLink();

    expect(screen.getByRole('link', { name: 'Ranger 1' })).toHaveAttribute('href', '/subjects/subject-id');
  });

  test('shows only the text of a user', () => {
    subject.content_type = 'accounts.user';
    renderSubjectLink();

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Ranger 1')).toBeVisible();
  });

  test('shows only the text of gear, which has no subject page', () => {
    subject.subject_subtype = 'ropeless_buoy_gearset';
    renderSubjectLink();

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Ranger 1')).toBeVisible();
  });

  test('shows only the text while the subjects flag is off', () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS] = false;
    renderSubjectLink();

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Ranger 1')).toBeVisible();
  });

  test('shows only the text while the subject schemas preview feature is off', () => {
    store.view.systemConfig.previewFeatures = {};
    renderSubjectLink();

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Ranger 1')).toBeVisible();
  });

  test('shows the fallback instead of the text when there is no subject page', () => {
    store.view.systemConfig.previewFeatures = {};
    renderSubjectLink({ fallback: null });

    expect(screen.queryByText('Ranger 1')).not.toBeInTheDocument();
  });
});
