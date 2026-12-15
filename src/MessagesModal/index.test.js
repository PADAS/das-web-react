import { Provider } from 'react-redux';

import { mockStore } from '../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../constants';
import { render, screen } from '../test-utils';

import MessagesModal from './';

jest.mock('../hooks/usePermissions', () => ({
  ...jest.requireActual('../hooks/usePermissions'),
  useMessagesPermissions: () => ({ hasMessagesCreatePermission: false }),
}));
jest.mock('../MessageList/MessageSummaryList', () => {
  const MockMessageSummaryList = () => null;

  return MockMessageSummaryList;
});
jest.mock('../MessageList/ParamFedMessageList', () => {
  const MockParamFedMessageList = () => null;

  return MockParamFedMessageList;
});

describe('MessagesModal', () => {
  const store = {
    view: {
      systemConfig: {
        [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
      },
    },
  };

  test('links the subject of the open thread to its page', () => {
    render(<Provider store={mockStore({ ...store, data: { subjectStore: {} } })}>
      <MessagesModal
        onSelectSubject={jest.fn()}
        selectedSubject={{ id: 'ranger-id', messaging: [{}], name: 'Ranger 1' }}
      />
    </Provider>);

    expect(screen.getByRole('link', { name: 'Ranger 1' })).toHaveAttribute('href', '/subjects/ranger-id');
  });
});
