import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { MapContext } from '../../../../../../../MapContext';
import { createMapMock } from '../../../../../../../__test-helpers/mocks';
import { mockStore } from '../../../../../../../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SYSTEM_CONFIG_FLAGS } from '../../../../../../../constants';
import { render, screen } from '../../../../../../../test-utils';
import { TrackerContext } from '../../../../../../../utils/analytics';

import SubjectsPopover from './';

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

describe('SideBar - PatrolsManager - PatrolOverview - Overview - Legs - TeamAndTracking - SubjectsPopover', () => {
  let map, onClose, store, track, trigger, user;
  beforeEach(() => {
    map = createMapMock();
    onClose = jest.fn();
    store = { data: {}, view: { sideBar: { isNavigationMenuExpanded: false }, systemConfig: {}, userPreferences: {} } };
    track = jest.fn();
    trigger = document.createElement('button');
    user = userEvent.setup();
  });

  const enableSubjectPages = () => {
    store.view.systemConfig = {
      [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
      previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
    };
  };

  const renderSubjectsPopover = (props) => render(
    <Provider store={mockStore(store)}>
      <MapContext.Provider value={map}>
        <TrackerContext.Provider value={{ track }}>
          <SubjectsPopover
            legNumber={1}
            onClose={onClose}
            trackedSubjects={[LEAD, MEMBER, ASSET]}
            trigger={trigger}
            {...props}
          />
        </TrackerContext.Provider>
      </MapContext.Provider>
    </Provider>
  );

  test('lists every subject the leg tracks', () => {
    renderSubjectsPopover();

    expect(screen.getByRole('dialog', { name: 'Subjects tracked by leg 1' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent))
      .toEqual(['Ranger AmaraTeam lead', 'Ranger Nadia', 'Land Cruiser 42']);
  });

  test('marks the team lead among the subjects', () => {
    renderSubjectsPopover();

    expect(screen.getByText('Team lead')).toBeInTheDocument();
  });

  test('offers no action other than jumping to a subject location', () => {
    renderSubjectsPopover();

    expect(screen.getAllByRole('button', { name: /Jump to the location of/ })).toHaveLength(2);
  });

  test('offers no jump to location for a subject nothing has located', () => {
    renderSubjectsPopover();

    expect(screen.queryByRole('button', { name: 'Jump to the location of Ranger Nadia' })).not.toBeInTheDocument();
  });

  test('jumps to the location of a subject', async () => {
    renderSubjectsPopover();

    await user.click(screen.getByRole('button', { name: 'Jump to the location of Land Cruiser 42' }));

    expect(map.easeTo).toHaveBeenCalledWith(expect.objectContaining({ center: ASSET.coordinates, zoom: 17 }));
    expect(track).toHaveBeenCalledWith('Click "jump to tracked subject location" from patrol overview');
  });

  test('links every subject to its page', () => {
    enableSubjectPages();
    renderSubjectsPopover();

    expect(screen.getByRole('link', { name: 'Ranger Amara' })).toHaveAttribute('href', '/subjects/lead-1');
    expect(screen.getByRole('link', { name: 'Ranger Nadia' })).toHaveAttribute('href', '/subjects/member-1');
    expect(screen.getByRole('link', { name: 'Land Cruiser 42' })).toHaveAttribute('href', '/subjects/asset-1');
  });
});
