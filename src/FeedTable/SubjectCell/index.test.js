import { Provider } from 'react-redux';

import { mockStore } from '../../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../../constants';
import { render, screen } from '../../test-utils';

import SubjectCell from './';

describe('FeedTable - SubjectCell', () => {
  const store = {
    view: {
      systemConfig: {
        [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
      },
    },
  };

  const renderSubjectCell = (reporter) => render(<Provider store={mockStore(store)}>
    <SubjectCell data={{ reported_by: reporter }} getSubject={(event) => event.reported_by} value={reporter.name} />
  </Provider>);

  test('links a subject to its page', () => {
    renderSubjectCell({ content_type: 'observations.subject', id: 'ranger-id', name: 'Ranger 1' });

    expect(screen.getByRole('link', { name: 'Ranger 1' })).toHaveAttribute('href', '/subjects/ranger-id');
  });

  test('shows a user as text', () => {
    renderSubjectCell({ content_type: 'accounts.user', id: 'user-id', name: 'Admin' });

    expect(screen.getByText('Admin')).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
