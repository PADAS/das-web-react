import { Provider } from 'react-redux';

import { mockStore } from '../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../constants';
import { render, screen } from '../test-utils';

import SubjectMessagesPopup from './';

jest.mock('../hooks/usePermissions', () => ({
  ...jest.requireActual('../hooks/usePermissions'),
  useMessagesPermissions: () => ({ hasMessagesCreatePermission: false }),
}));
jest.mock('../MessageList/ParamFedMessageList', () => {
  const MockParamFedMessageList = () => null;

  return MockParamFedMessageList;
});

describe('SubjectMessagesPopup', () => {
  const store = {
    view: {
      systemConfig: {
        [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
      },
    },
  };

  test('links the subject heading the thread to its page', () => {
    render(<Provider store={mockStore(store)}>
      <SubjectMessagesPopup data={{ properties: { id: 'ranger-id', name: 'Ranger 1' } }} />
    </Provider>);

    expect(screen.getByRole('heading', { name: 'Ranger 1' }))
      .toContainElement(screen.getByRole('link', { name: 'Ranger 1' }));
    expect(screen.getByRole('link', { name: 'Ranger 1' })).toHaveAttribute('href', '/subjects/ranger-id');
  });
});
