import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../__test-helpers/MockStore';
import { render, screen, waitFor, within } from '../test-utils';
import { setIsTimeOfDayColoringActive, TRACK_LENGTH_ORIGINS } from '../ducks/tracks';

import TrackLegend from '.';

jest.mock('../ducks/tracks', () => ({
  ...jest.requireActual('../ducks/tracks'),
  setIsTimeOfDayColoringActive: jest.fn(),
}));

jest.mock('../hooks', () => ({
  ...jest.requireActual('../hooks'),
  useFeatureFlag: () => true,
}));

describe('TrackLegend', () => {
  const onClearItemTracks = jest.fn();
  const onClickClearTracks = jest.fn();

  let setIsTimeOfDayColoringActiveMock, store;
  beforeEach(() => {
    setIsTimeOfDayColoringActiveMock = jest.fn(() => () => {});
    setIsTimeOfDayColoringActive.mockImplementation(setIsTimeOfDayColoringActiveMock);

    store = {
      data: {
        eventFilter: {
          filter: {
            date_range: {
              lower: '2020-01-01T06:00:00.000Z',
            },
          },
        },
      },
      view: {
        trackSettings: {
          isTimeOfDayColoringActive: false,
          length: 21,
          origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
          timeOfDayTimeZone: null,
        },
      },
    };
  });

  const buildTrackLegend = (props, overrideStore) => <Provider store={mockStore({ ...store, ...overrideStore })}>
    <TrackLegend
      description="Description"
      items={[]}
      itemsName="items"
      onClearItemTracks={onClearItemTracks}
      onClickClearTracks={onClickClearTracks}
      {...props}
    />
  </Provider>;

  const renderTrackLegend = (props, overrideStore) => render(buildTrackLegend(props, overrideStore));

  const getControlledPanel = (button) => document.getElementById(button.getAttribute('aria-controls'));

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('shows the track legend if there is at least one item', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    await waitFor(() => expect(screen.getByTestId('trackLegend')).toHaveClass('show'));
  });

  test('does not show the track legend if there are no items', async () => {
    renderTrackLegend();

    expect(screen.queryByTestId('trackLegend')).toBeNull();
  });

  test('shows the icon and title of the item if there is only one item', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    const titleWrapper = screen.getByTestId('trackLegend-titleWrapper');

    expect(within(titleWrapper).getByAltText('Item icon')).toHaveAttribute('src', 'icon');
    expect(titleWrapper).toHaveTextContent('Item title');
  });

  test('shows the title element of a lone item in place of its title', () => {
    renderTrackLegend({
      items: [{
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
        titleElement: <a href="/item">Item title</a>,
      }],
    });

    expect(within(screen.getByTestId('trackLegend-titleWrapper')).getByRole('link', { name: 'Item title' }))
      .toHaveAttribute('href', '/item');
  });

  test('names the lone item and still offers its list when it is made up of other tracks', async () => {
    renderTrackLegend({
      items: [{
        children: [{ description: '3km', icon: null, id: 'child', isHidden: false, title: 'Child title' }],
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    const titleWrapper = screen.getByTestId('trackLegend-titleWrapper');

    expect(within(titleWrapper).getByAltText('Item icon')).toHaveAttribute('src', 'icon');
    expect(titleWrapper).toHaveTextContent('Item title');
    expect(within(titleWrapper).queryByRole('button')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'List of items' }));

    expect(screen.getByText('Child title')).toBeVisible();
  });

  test('shows the tracks icon and a button with the amount of items if there are zero or multiple items', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item 1 description',
        icon: <img alt="Item 1 icon" src="icon-1" />,
        id: '1',
        title: 'Item 1 title',
      }, {
        description: 'Item 2 description',
        icon: <img alt="Item 2 icon" src="icon-2" />,
        id: '2',
        title: 'Item 2 title',
      }],
    });

    const titleWrapper = screen.getByTestId('trackLegend-titleWrapper');

    expect(within(titleWrapper).getByTestId('trackLegend-tracksOffIcon')).toBeVisible();
    expect(titleWrapper).toHaveTextContent('2 items');
  });

  test('shows the icon given for multiple items instead of the tracks one', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item 1 description',
        icon: <img alt="Item 1 icon" src="icon-1" />,
        id: '1',
        title: 'Item 1 title',
      }, {
        description: 'Item 2 description',
        icon: <img alt="Item 2 icon" src="icon-2" />,
        id: '2',
        title: 'Item 2 title',
      }],
      itemsIcon: <img alt="Items icon" src="items-icon" />,
    });

    const titleWrapper = screen.getByTestId('trackLegend-titleWrapper');

    expect(within(titleWrapper).getByAltText('Items icon')).toHaveAttribute('src', 'items-icon');
    expect(within(titleWrapper).queryByTestId('trackLegend-tracksOffIcon')).toBeNull();
  });

  test('opens and closes the tracks list when clicking the button in the title', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item 1 description',
        icon: <img alt="Item 1 icon" src="icon-1" />,
        id: '1',
        title: 'Item 1 title',
      }, {
        description: 'Item 2 description',
        icon: <img alt="Item 2 icon" src="icon-2" />,
        id: '2',
        title: 'Item 2 title',
      }],
    });

    const tracksListButton = screen.getByRole('button', { name: 'List of items' });

    expect(tracksListButton).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(tracksListButton);

    expect(tracksListButton).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(tracksListButton);

    expect(tracksListButton).toHaveAttribute('aria-expanded', 'false');
  });

  test('points the tracks list button at the list only while it is open', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item 1 description',
        icon: <img alt="Item 1 icon" src="icon-1" />,
        id: '1',
        title: 'Item 1 title',
      }, {
        description: 'Item 2 description',
        icon: <img alt="Item 2 icon" src="icon-2" />,
        id: '2',
        title: 'Item 2 title',
      }],
    });

    const tracksListButton = screen.getByRole('button', { name: 'List of items' });

    expect(tracksListButton).not.toHaveAttribute('aria-controls');

    await userEvent.click(tracksListButton);

    expect(getControlledPanel(tracksListButton)).toHaveTextContent('Item 2 title');

    await userEvent.click(tracksListButton);

    expect(tracksListButton).not.toHaveAttribute('aria-controls');
  });

  test('closes the tracks list from the same button that opened it', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item 1 description',
        icon: <img alt="Item 1 icon" src="icon-1" />,
        id: '1',
        title: 'Item 1 title',
      }, {
        description: 'Item 2 description',
        icon: <img alt="Item 2 icon" src="icon-2" />,
        id: '2',
        title: 'Item 2 title',
      }],
    });

    const tracksListButton = screen.getByRole('button', { name: 'List of items' });
    await userEvent.click(tracksListButton);

    expect(tracksListButton).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'List of items' }));

    expect(tracksListButton).toHaveAttribute('aria-expanded', 'false');
  });

  test('clears the tracks of an item from the tracks list', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item 1 description',
        icon: <img alt="Item 1 icon" src="icon-1" />,
        id: '1',
        title: 'Item 1 title',
      }, {
        description: 'Item 2 description',
        icon: <img alt="Item 2 icon" src="icon-2" />,
        id: '2',
        title: 'Item 2 title',
      }],
    });

    await userEvent.click(screen.getByRole('button', { name: 'List of items' }));

    expect(onClearItemTracks).not.toHaveBeenCalled();

    await userEvent.click(screen.getByLabelText('Clear the tracks of Item 2 title'));

    expect(onClearItemTracks).toHaveBeenCalledTimes(1);
    expect(onClearItemTracks).toHaveBeenCalledWith('2');
  });

  test('doest not show the time of day settings button', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
      showTimeOfDaySettings: false,
    });

    expect(screen.queryByRole('button', { name: 'Time of day coloring' })).toBeNull();
  });

  test('shows the time of day settings button', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    expect(screen.getByRole('button', { name: 'Time of day coloring' })).toBeVisible();
  });

  test('activates the time of day coloring when clicking the time of day settings button', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    const timeOfDaySettingsButton = screen.getByRole('button', { name: 'Time of day coloring' });

    expect(timeOfDaySettingsButton).toHaveAttribute('aria-pressed', 'false');
    expect(timeOfDaySettingsButton).not.toHaveClass('active');
    expect(setIsTimeOfDayColoringActive).not.toHaveBeenCalled();

    await userEvent.click(timeOfDaySettingsButton);

    expect(setIsTimeOfDayColoringActive).toHaveBeenCalledTimes(1);
    expect(setIsTimeOfDayColoringActive).toHaveBeenCalledWith(true);
  });

  test('does not point the time of day button at its settings while the coloring is off', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    expect(screen.getByRole('button', { name: 'Time of day coloring' })).not.toHaveAttribute('aria-controls');
  });

  test('points the time of day button at its settings while the coloring is on', async () => {
    store.view.trackSettings.isTimeOfDayColoringActive = true;
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    const timeOfDaySettingsButton = screen.getByRole('button', { name: 'Time of day coloring' });

    expect(within(getControlledPanel(timeOfDaySettingsButton)).getByLabelText('Expand the time of day settings'))
      .toBeVisible();
  });

  test('expands and collapses the time of day settings menu when clicking the chevron', async () => {
    store.view.trackSettings.isTimeOfDayColoringActive = true;
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    const timeOfDaySettingsChevronButton = screen.getByLabelText('Expand the time of day settings');

    expect(timeOfDaySettingsChevronButton).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(timeOfDaySettingsChevronButton);

    expect(timeOfDaySettingsChevronButton).toHaveAttribute('aria-expanded', 'true');
    expect(timeOfDaySettingsChevronButton).toHaveAttribute('aria-label', 'Collapse the time of day settings');

    await userEvent.click(timeOfDaySettingsChevronButton);

    expect(timeOfDaySettingsChevronButton).toHaveAttribute('aria-expanded', 'false');
    expect(timeOfDaySettingsChevronButton).toHaveAttribute('aria-label', 'Expand the time of day settings');
  });

  test('deactivates the time of day coloring when clicking the day night button', async () => {
    store.view.trackSettings.isTimeOfDayColoringActive = true;
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    const timeOfDaySettingsButton = screen.getByRole('button', { name: 'Time of day coloring' });

    expect(timeOfDaySettingsButton).toHaveAttribute('aria-pressed', 'true');
    expect(timeOfDaySettingsButton).not.toHaveAttribute('aria-expanded');
    expect(timeOfDaySettingsButton).toHaveClass('active');
    expect(setIsTimeOfDayColoringActive).not.toHaveBeenCalled();

    await userEvent.click(timeOfDaySettingsButton);

    expect(setIsTimeOfDayColoringActive).toHaveBeenCalledTimes(1);
    expect(setIsTimeOfDayColoringActive).toHaveBeenCalledWith(false);
  });

  test('doest not show the track settings button', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
      showTrackSettings: false,
    });

    expect(screen.queryByRole('button', { name: 'Track settings' })).toBeNull();
  });

  test('shows the track settings button', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    expect(screen.getByRole('button', { name: 'Track settings' })).toBeVisible();
  });

  test('opens and closes the track settings when clicking the gear button', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    const trackSettingsButton = screen.getByRole('button', { name: 'Track settings' });

    expect(trackSettingsButton).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(trackSettingsButton);

    expect(trackSettingsButton).toHaveAttribute('aria-expanded', 'true');
    expect(trackSettingsButton).not.toHaveClass('active');

    await userEvent.click(trackSettingsButton);

    expect(trackSettingsButton).toHaveAttribute('aria-expanded', 'false');
  });

  test('points the gear button at the track settings only while they are open', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    const trackSettingsButton = screen.getByRole('button', { name: 'Track settings' });

    expect(trackSettingsButton).not.toHaveAttribute('aria-controls');

    await userEvent.click(trackSettingsButton);

    expect(getControlledPanel(trackSettingsButton)).toHaveTextContent('Track Settings');

    await userEvent.click(trackSettingsButton);

    expect(trackSettingsButton).not.toHaveAttribute('aria-controls');
  });

  test('clears the tracks when clicking the clear tracks button', async () => {
    renderTrackLegend({
      items: [{
        description: 'Item description',
        icon: <img alt="Item icon" src="icon" />,
        id: 'id',
        title: 'Item title',
      }],
    });

    expect(onClickClearTracks).not.toHaveBeenCalled();

    await userEvent.click(screen.getByText('Clear Tracks'));

    expect(onClickClearTracks).toHaveBeenCalledTimes(1);
  });

  describe('clearing the tracks', () => {
    const items = [{
      description: 'Item 1 description',
      icon: <img alt="Item 1 icon" src="icon-1" />,
      id: '1',
      title: 'Item 1 title',
    }, {
      description: 'Item 2 description',
      icon: <img alt="Item 2 icon" src="icon-2" />,
      id: '2',
      title: 'Item 2 title',
    }];

    test('keeps showing the last items while the legend slides out', async () => {
      const { rerender } = renderTrackLegend({ items });

      await waitFor(() => expect(screen.getByTestId('trackLegend')).toHaveClass('show'));

      rerender(buildTrackLegend({ description: 'No points', items: [] }));

      expect(screen.getByTestId('trackLegend')).not.toHaveClass('show');
      expect(screen.getByTestId('trackLegend')).toHaveAttribute('inert');
      expect(screen.getByTestId('trackLegend-titleWrapper')).toHaveTextContent('2 items');
      expect(screen.getByText('Description')).toBeInTheDocument();
      expect(screen.queryByText('No points')).toBeNull();
    });

    test('unmounts the legend once it has slid out', async () => {
      const { rerender } = renderTrackLegend({ items });

      rerender(buildTrackLegend({ items: [] }));

      await waitFor(() => expect(screen.queryByTestId('trackLegend')).toBeNull());
    });

    test('shows the new items when tracks come back while the legend slides out', async () => {
      const { rerender } = renderTrackLegend({ items });

      rerender(buildTrackLegend({ items: [] }));
      rerender(buildTrackLegend({ items: [items[0]] }));

      expect(screen.getByTestId('trackLegend-titleWrapper')).toHaveTextContent('Item 1 title');
      expect(screen.getByTestId('trackLegend')).not.toHaveAttribute('inert');
      await waitFor(() => expect(screen.getByTestId('trackLegend')).toHaveClass('show'));
    });
  });
});
