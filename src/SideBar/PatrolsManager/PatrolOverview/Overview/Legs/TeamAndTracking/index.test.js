import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { MapContext } from '../../../../../../MapContext';
import { createMapMock } from '../../../../../../__test-helpers/mocks';
import { mockStore } from '../../../../../../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../../../../../../constants';
import { render, screen } from '../../../../../../test-utils';
import { TrackerContext } from '../../../../../../utils/analytics';

import TeamAndTracking from './';

const LEAD = {
  coordinates: [37.482, 0.232],
  isTeamLead: true,
  subject: { id: 'lead-1', image_url: '/static/ranger-black.svg', name: 'Ranger Amara' },
};

const MEMBER = {
  coordinates: null,
  isTeamLead: false,
  subject: { id: 'member-1', image_url: null, name: 'Ranger Nadia' },
};

const ASSET = {
  coordinates: [37.48, 0.23],
  isTeamLead: false,
  subject: { id: 'asset-1', image_url: '/static/suv.svg', name: 'Land Cruiser 42' },
};

describe('SideBar - PatrolsManager - PatrolOverview - Overview - Legs - TeamAndTracking', () => {
  const map = createMapMock();
  const track = jest.fn();

  let store, user;
  beforeEach(() => {
    store = { data: {}, view: { sideBar: { isNavigationMenuExpanded: false }, systemConfig: {}, userPreferences: {} } };
    user = userEvent.setup();
  });

  const enableSubjectPages = () => {
    store.view.systemConfig = {
      [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
      previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
    };
  };

  const renderTeamAndTracking = (props) => render(
    <Provider store={mockStore(store)}>
      <MapContext.Provider value={map}>
        <TrackerContext.Provider value={{ track }}>
          <TeamAndTracking legNumber={1} trackedSubjects={[LEAD, MEMBER, ASSET]} {...props} />

          <button data-testid="teamAndTracking-outsideControl" type="button">Outside</button>
        </TrackerContext.Provider>
      </MapContext.Provider>
    </Provider>
  );

  const openPopover = async () => {
    await user.click(screen.getByRole('button', { expanded: false }));
  };

  test('shows the first tracked subject and how many others there are', () => {
    renderTeamAndTracking();

    expect(screen.getByRole('button', { expanded: false })).toHaveAccessibleName('Ranger Amara +2');
  });

  test('shows the only tracked subject without a count', () => {
    renderTeamAndTracking({ trackedSubjects: [LEAD] });

    expect(screen.getByRole('button', { expanded: false })).toHaveTextContent('Ranger Amara');
    expect(screen.getByRole('button', { expanded: false })).not.toHaveTextContent('+');
  });

  test('shows a dash when the leg tracks nothing', () => {
    renderTeamAndTracking({ trackedSubjects: [] });

    expect(screen.queryByRole('button', { expanded: false })).not.toBeInTheDocument();
    expect(screen.getByText('-')).toBeInTheDocument();
  });

  test('does not show the tracked subjects until the popover is opened', () => {
    renderTeamAndTracking();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('opens the tracked subjects in a popover that takes the focus', async () => {
    renderTeamAndTracking();

    await openPopover();

    expect(screen.getByRole('dialog', { name: 'Subjects tracked by leg 1' })).toHaveFocus();
    expect(screen.getByRole('button', { expanded: true })).toHaveAttribute('aria-haspopup', 'dialog');
  });

  test('keeps the focus among the subject links and the jump to location buttons with the tab key', async () => {
    enableSubjectPages();
    renderTeamAndTracking();

    await openPopover();
    await user.tab();

    expect(screen.getByRole('link', { name: 'Ranger Amara' })).toHaveFocus();

    await user.tab();

    expect(screen.getByRole('button', { name: 'Jump to the location of Ranger Amara' })).toHaveFocus();

    await user.tab({ shift: true });
    await user.tab({ shift: true });

    expect(screen.getByRole('button', { name: 'Jump to the location of Land Cruiser 42' })).toHaveFocus();

    await user.tab();

    expect(screen.getByRole('link', { name: 'Ranger Amara' })).toHaveFocus();
  });

  test('closes the popover and restores the focus with the escape key', async () => {
    renderTeamAndTracking();

    await openPopover();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { expanded: false })).toHaveFocus();
  });

  test('closes the popover when the user clicks outside it', async () => {
    renderTeamAndTracking();

    await openPopover();
    await user.click(screen.getByTestId('teamAndTracking-outsideControl'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('closes the popover on tab and lets the focus move on when it holds nothing to focus', async () => {
    renderTeamAndTracking({ trackedSubjects: [MEMBER] });

    await openPopover();
    await user.tab();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('teamAndTracking-outsideControl')).toHaveFocus();
  });
});
