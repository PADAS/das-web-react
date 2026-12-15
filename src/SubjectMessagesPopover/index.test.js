import { Provider } from 'react-redux';
import { useNavigate } from 'react-router';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../constants';
import { act, render, screen } from '../test-utils';

import SubjectMessagesPopover from './';

jest.mock('../hooks/usePermissions', () => ({
  ...jest.requireActual('../hooks/usePermissions'),
  useMessagesPermissions: () => ({ hasMessagesCreatePermission: false }),
}));
jest.mock('../MessageList/ParamFedMessageList', () => {
  const MockParamFedMessageList = () => null;

  return MockParamFedMessageList;
});

describe('SubjectMessagesPopover', () => {
  let navigate;

  const store = {
    view: {
      systemConfig: {
        [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
        previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
      },
    },
  };

  const NavigateCapturer = () => {
    navigate = useNavigate();

    return null;
  };

  const renderSubjectMessagesPopover = () => render(<Provider store={mockStore(store)}>
    <SubjectMessagesPopover subject={{ id: 'ranger-id', name: 'Ranger 1' }} />

    <NavigateCapturer />
  </Provider>);

  test('links the subject heading the thread to its page', async () => {
    renderSubjectMessagesPopover();

    await userEvent.click(screen.getByRole('button', { name: 'Messaging' }));

    expect(screen.getByRole('heading', { name: 'Ranger 1' }))
      .toContainElement(screen.getByRole('link', { name: 'Ranger 1' }));
    expect(screen.getByRole('link', { name: 'Ranger 1' })).toHaveAttribute('href', '/subjects/ranger-id');
  });

  test('closes once the subject link is followed', async () => {
    renderSubjectMessagesPopover();

    await userEvent.click(screen.getByRole('button', { name: 'Messaging' }));
    await userEvent.click(screen.getByRole('link', { name: 'Ranger 1' }));

    expect(screen.queryByRole('heading', { name: 'Ranger 1' })).not.toBeInTheDocument();
  });

  test('stays open when the app navigates without a link in it, such as when Atlas moves the map', async () => {
    renderSubjectMessagesPopover();

    await userEvent.click(screen.getByRole('button', { name: 'Messaging' }));
    act(() => navigate('/', { state: { camera: { zoom: 12 } } }));

    expect(screen.getByRole('tooltip')).toHaveClass('show');
  });
});
