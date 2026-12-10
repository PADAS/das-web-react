import { fireEvent } from '@testing-library/dom';
import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { createAtlasToolsState, createAtlasToolsStore } from '../../__test-helpers/atlasTools';
import { mockStore } from '../../__test-helpers/MockStore';
import { render, screen } from '../../test-utils';
import { setDisplayTimeZone } from '../../utils/datetime';
import { setTrackLength, setTrackLengthOrigin, TRACK_LENGTH_ORIGINS } from '../../ducks/tracks';

import TrackSettings from '.';

jest.mock('../../ducks/tracks', () => ({
  ...jest.requireActual('../../ducks/tracks'),
  setTrackLength: jest.fn(),
  setTrackLengthOrigin: jest.fn(),
}));

describe('TrackLegend - TrackSettings', () => {
  let setTrackLengthMock, setTrackLengthOriginMock, store;
  beforeEach(() => {
    setTrackLengthMock = jest.fn(() => () => {});
    setTrackLength.mockImplementation(setTrackLengthMock);
    setTrackLengthOriginMock = jest.fn(() => () => {});
    setTrackLengthOrigin.mockImplementation(setTrackLengthOriginMock);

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
          length: 21,
          origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
        },
      },
    };
  });

  const renderTrackSettings = (props, overrideStore) => render(
    <Provider store={mockStore({ ...store, ...overrideStore })}>
      <TrackSettings {...props} />
    </Provider>
  );

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    setDisplayTimeZone(null);
  });

  test('shows a custom length set while it is open', () => {
    const { rerender } = renderTrackSettings();

    const storeWithNewLength = { ...store, view: { trackSettings: { ...store.view.trackSettings, length: 7 } } };
    rerender(<Provider store={mockStore(storeWithNewLength)}>
      <TrackSettings />
    </Provider>);

    expect(screen.getByRole('slider', { name: 'Track length in days' })).toHaveValue('7');
  });

  test('shows the length and origin set for the session over the user\'s own', () => {
    store.view.trackSettings = {
      length: 21,
      origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER,
      sessionLengthAndOrigin: { length: 4, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
    };
    renderTrackSettings();

    expect(screen.getByRole('slider', { name: 'Track length in days' })).toHaveValue('4');
    expect(screen.getAllByRole('radio')[1]).toBeChecked();
  });

  test('applies the user\'s own length, not the session\'s, when the user picks the custom length', async () => {
    store.view.trackSettings = {
      length: 21,
      origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
      sessionLengthAndOrigin: { length: 4, origin: TRACK_LENGTH_ORIGINS.EVENT_FILTER },
    };
    renderTrackSettings();

    await userEvent.click(screen.getAllByRole('radio')[1]);

    expect(setTrackLength).toHaveBeenLastCalledWith(21);
  });

  test('restores the user\'s own length when the user picks the event filter, then a custom length', async () => {
    const actualTracksDuck = jest.requireActual('../../ducks/tracks');
    setTrackLength.mockImplementation(actualTracksDuck.setTrackLength);
    setTrackLengthOrigin.mockImplementation(actualTracksDuck.setTrackLengthOrigin);
    const realStore = createAtlasToolsStore(createAtlasToolsState({
      view: {
        trackSettings: {
          length: 21,
          origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH,
          sessionLengthAndOrigin: { length: 3, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH },
        },
      },
    }));
    render(<Provider store={realStore}>
      <TrackSettings />
    </Provider>);

    await userEvent.click(screen.getByRole('radio', { name: /Match event filter/ }));
    await userEvent.click(screen.getByRole('radio', { name: 'Custom length' }));

    expect(realStore.getState().view.trackSettings)
      .toMatchObject({ length: 21, origin: TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH, sessionLengthAndOrigin: null });
    expect(screen.getByRole('slider', { name: 'Track length in days' })).toHaveValue('21');
  });

  test('does not render a control to close the track settings', async () => {
    renderTrackSettings();

    expect(screen.queryByRole('button', { name: /close/i })).toBeNull();
  });

  test('changes the track length origin to the lower event filter date range', async () => {
    renderTrackSettings();

    expect(setTrackLengthOrigin).not.toHaveBeenCalled();

    await userEvent.click(screen.getAllByRole('radio')[0]);

    expect(setTrackLengthOrigin).toHaveBeenCalledTimes(1);
    expect(setTrackLengthOrigin).toHaveBeenCalledWith(TRACK_LENGTH_ORIGINS.EVENT_FILTER);
  });

  test('changes the track length origin to a custom length', async () => {
    store.view.trackSettings.origin = TRACK_LENGTH_ORIGINS.EVENT_FILTER;
    renderTrackSettings();

    expect(setTrackLengthOrigin).not.toHaveBeenCalled();

    await userEvent.click(screen.getAllByRole('radio')[1]);

    expect(setTrackLengthOrigin).toHaveBeenCalledTimes(1);
    expect(setTrackLengthOrigin).toHaveBeenCalledWith(TRACK_LENGTH_ORIGINS.CUSTOM_LENGTH);
  });

  test('disables the track length inputs if the track length origin is the event filter', async () => {
    store.view.trackSettings.origin = TRACK_LENGTH_ORIGINS.EVENT_FILTER;
    renderTrackSettings();

    expect(screen.getByRole('slider')).toBeDisabled();
    expect(screen.getAllByLabelText('Track length in days')[1]).toBeDisabled();
  });

  test('does not disable the track length inputs if the track length origin is a custom length', async () => {
    renderTrackSettings();

    expect(screen.getByRole('slider')).toBeEnabled();
    expect(screen.getAllByLabelText('Track length in days')[1]).toBeEnabled();
  });

  test('changes the track length when the user interacts with the slider', async () => {
    renderTrackSettings();

    fireEvent.change(screen.getByRole('slider'), { target: { value: 60 } });

    expect(setTrackLength).toHaveBeenCalledTimes(1);
    expect(setTrackLength).toHaveBeenCalledWith(60);
  });

  test('changes the track length when the user interacts with the numeric input', async () => {
    renderTrackSettings();

    await userEvent.type(screen.getAllByLabelText('Track length in days')[1], '{backspace}');

    expect(setTrackLength).toHaveBeenCalledTimes(1);
    expect(setTrackLength).toHaveBeenCalledWith(2);
  });

  test('does not change the track length until the user asks it to', () => {
    renderTrackSettings();

    expect(setTrackLength).not.toHaveBeenCalled();
  });

  test('changes the track length to the custom one when the user picks the custom length option', async () => {
    store.view.trackSettings.origin = TRACK_LENGTH_ORIGINS.EVENT_FILTER;
    renderTrackSettings();

    await userEvent.click(screen.getByRole('radio', { name: 'Custom length' }));

    expect(setTrackLength).toHaveBeenCalledWith(21);
  });

  test('shows an error if the custom length inputs have an invalid value', async () => {
    renderTrackSettings();

    fireEvent.change(screen.getAllByLabelText('Track length in days')[1], { target: { value: 0 } });
    const customLenghtSlider = screen.getByRole('slider');
    const customLenghtNumericInput = screen.getAllByLabelText('Track length in days')[1];

    expect(screen.getByText('Please enter a track length between 1 and 365.')).toBeVisible();
    expect(customLenghtSlider).toBeInvalid();
    expect(customLenghtSlider).toHaveAccessibleErrorMessage('Please enter a track length between 1 and 365.');
    expect(customLenghtNumericInput).toBeInvalid();
    expect(customLenghtNumericInput).toHaveAccessibleErrorMessage('Please enter a track length between 1 and 365.');
  });

  test('does not show an error if the custom length inputs have a valid value', async () => {
    renderTrackSettings();

    const customLenghtSlider = screen.getByRole('slider');
    const customLenghtNumericInput = screen.getAllByLabelText('Track length in days')[1];

    expect(screen.queryByText('Please enter a track length between 1 and 365.')).toBeNull();
    expect(customLenghtSlider).toBeValid();
    expect(customLenghtSlider).not.toHaveAttribute('aria-errormessage');
    expect(customLenghtNumericInput).toBeValid();
    expect(customLenghtNumericInput).not.toHaveAttribute('aria-errormessage');
  });

  test('counts the days from the event filter start to today in the display time zone', () => {
    jest.useFakeTimers({ now: new Date('2021-01-01T03:00:00.000Z') });
    setDisplayTimeZone('America/Los_Angeles');
    store.data.eventFilter.filter.date_range.lower = '2020-12-25T08:00:00.000Z';

    renderTrackSettings();

    expect(screen.getByRole('radio', { name: 'Match event filter "from" date (6 days)' })).toBeInTheDocument();
  });
});
