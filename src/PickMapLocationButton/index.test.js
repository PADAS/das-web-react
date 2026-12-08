import { useState } from 'react';
import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { act, render, screen, within } from '../test-utils';
import { createMapMock } from '../__test-helpers/mocks';
import { hideSideBar, showSideBar } from '../ducks/side-bar';
import { MapContext } from '../MapContext';
import { mockStore } from '../__test-helpers/MockStore';
import { setIsPickingLocation } from '../ducks/map-ui';
import { setModalVisibilityState } from '../ducks/modals';

import PickMapLocationButton from './';

jest.mock('mapbox-gl', () => ({
  ...jest.requireActual('mapbox-gl'),
  Popup: class {
    addTo() {}
    on() {}
    remove() {}
    setDOMContent() {}
    setOffset() {}
    trackPointer() {}
  },
}));

jest.mock('../ducks/side-bar', () => ({
  ...jest.requireActual('../ducks/side-bar'),
  hideSideBar: jest.fn(),
  showSideBar: jest.fn(),
}));

jest.mock('../ducks/map-ui', () => ({
  ...jest.requireActual('../ducks/map-ui'),
  setIsPickingLocation: jest.fn(),
}));

jest.mock('../ducks/modals', () => ({
  ...jest.requireActual('../ducks/modals'),
  setModalVisibilityState: jest.fn(),
}));

describe('PickMapLocationButton', () => {
  const onPick = jest.fn();

  let hideSideBarMock, map, setIsPickingLocationMock, setModalVisibilityStateMock, showSideBarMock;
  beforeEach(() => {
    hideSideBarMock = jest.fn(() => () => {});
    hideSideBar.mockImplementation(hideSideBarMock);
    setIsPickingLocationMock = jest.fn(() => () => {});
    setIsPickingLocation.mockImplementation(setIsPickingLocationMock);
    setModalVisibilityStateMock = jest.fn(() => () => {});
    setModalVisibilityState.mockImplementation(setModalVisibilityStateMock);
    showSideBarMock = jest.fn(() => () => {});
    showSideBar.mockImplementation(showSideBarMock);

    map = createMapMock();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const renderPickMapLocationButton = (props, overrideMap = map) => render(
    <Provider store={mockStore({})}>
      <MapContext.Provider value={overrideMap}>
        <PickMapLocationButton onPick={onPick} {...props} />
      </MapContext.Provider>
    </Provider>
  );

  test('configures the button with other props', async () => {
    renderPickMapLocationButton({ className: 'className' });

    expect(screen.getByLabelText('Pick a location on the map')).toHaveClass('className');
  });

  test('starts the picking location mode when the user clicks the button', async () => {
    const onClick = jest.fn();
    renderPickMapLocationButton({ onClick });

    expect(setIsPickingLocation).not.toHaveBeenCalled();
    expect(setModalVisibilityState).not.toHaveBeenCalled();
    expect(hideSideBar).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();

    await userEvent.click(screen.getByLabelText('Pick a location on the map'));

    expect(setIsPickingLocation).toHaveBeenCalledTimes(1);
    expect(setIsPickingLocation).toHaveBeenCalledWith(true);
    expect(setModalVisibilityState).toHaveBeenCalledTimes(1);
    expect(setModalVisibilityState).toHaveBeenCalledWith(false);
    expect(hideSideBar).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('picks a location by clicking the map', async () => {
    renderPickMapLocationButton();

    await userEvent.click(screen.getByLabelText('Pick a location on the map'));

    expect(setIsPickingLocation).toHaveBeenCalledTimes(1);
    expect(setIsPickingLocation).toHaveBeenCalledWith(true);
    expect(setModalVisibilityState).toHaveBeenCalledTimes(1);
    expect(setModalVisibilityState).toHaveBeenCalledWith(false);
    expect(showSideBar).not.toHaveBeenCalled();
    expect(onPick).not.toHaveBeenCalled();

    map.__test__.fireHandlers('click', { lngLat: { lng: 10.012657, lat: 11.666666 } });

    expect(setIsPickingLocation).toHaveBeenCalledTimes(2);
    expect(setIsPickingLocation).toHaveBeenCalledWith(false);
    expect(setModalVisibilityState).toHaveBeenCalledTimes(2);
    expect(setModalVisibilityState).toHaveBeenCalledWith(true);
    expect(showSideBar).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick.mock.calls[0][0].lngLat).toEqual({ lng: 10.012657, lat: 11.666666 });
  });

  test('cancels the picking operation when the user presses a key', async () => {
    const onCancel = jest.fn();
    renderPickMapLocationButton({ onCancel });

    await userEvent.click(screen.getByLabelText('Pick a location on the map'));

    expect(setIsPickingLocation).toHaveBeenCalledTimes(1);
    expect(setIsPickingLocation).toHaveBeenCalledWith(true);
    expect(setModalVisibilityState).toHaveBeenCalledTimes(1);
    expect(setModalVisibilityState).toHaveBeenCalledWith(false);
    expect(showSideBar).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();

    await userEvent.keyboard('{Escape}');

    expect(setIsPickingLocation).toHaveBeenCalledTimes(2);
    expect(setIsPickingLocation).toHaveBeenCalledWith(false);
    expect(setModalVisibilityState).toHaveBeenCalledTimes(2);
    expect(setModalVisibilityState).toHaveBeenCalledWith(true);
    expect(showSideBar).toHaveBeenCalledTimes(1);
    expect(onPick).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('returns focus to the button when the user cancels picking after focus was lost', async () => {
    renderPickMapLocationButton();

    const button = screen.getByRole('button', { name: 'Pick a location on the map' });
    await userEvent.click(button);
    act(() => button.blur());
    await userEvent.keyboard('{Escape}');

    expect(button).toHaveFocus();
  });

  test('returns focus to the button when the user cancels picking from a caller that disables it meanwhile', async () => {
    const DisablingCaller = () => {
      const [isPicking, setIsPicking] = useState(false);

      return <>
        <PickMapLocationButton
          disabled={isPicking}
          onCancel={() => setIsPicking(false)}
          onClick={() => setIsPicking(true)}
          onPick={onPick}
        />

        <button type="button">Other</button>
      </>;
    };
    render(<Provider store={mockStore({})}>
      <MapContext.Provider value={map}>
        <DisablingCaller />
      </MapContext.Provider>
    </Provider>);

    const button = screen.getByRole('button', { name: 'Pick a location on the map' });
    await userEvent.click(button);
    act(() => screen.getByRole('button', { name: 'Other' }).focus());
    await userEvent.keyboard('{Escape}');

    expect(button).toHaveFocus();
  });

  test('renders the button content', async () => {
    renderPickMapLocationButton({ renderContent: () => <div data-testid="content" /> });

    const button = screen.getByLabelText('Pick a location on the map');

    expect(within(button).getByTestId('content')).toBeVisible();
  });

  test('renders a default button content', async () => {
    renderPickMapLocationButton();

    expect(screen.getByTestId('location-icon')).toBeVisible();
  });
});
