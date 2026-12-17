import { Provider } from 'react-redux';
import userEvent from '@testing-library/user-event';

import { mockStore } from '../__test-helpers/MockStore';
import { render, screen } from '../test-utils';
import { setTimeSliderState } from '../ducks/timeslider';
import { TIME_SLIDER_RANGE_ID } from '../constants';

import TimeSliderMapControl from './';

jest.mock('../ducks/timeslider', () => ({
  ...jest.requireActual('../ducks/timeslider'),
  setTimeSliderState: jest.fn(),
}));

describe('TimeSliderMapControl', () => {
  let store;
  beforeEach(() => {
    setTimeSliderState.mockImplementation(() => () => {});

    store = { data: {}, view: { timeSliderState: { active: false, virtualDate: null } } };
  });

  const renderTimeSliderMapControl = () => render(<>
    <Provider store={mockStore(store)}>
      <TimeSliderMapControl />
    </Provider>

    <input aria-label="Time slider" id={TIME_SLIDER_RANGE_ID} type="range" />
  </>);

  test('opens the time slider and moves the focus to its range', async () => {
    renderTimeSliderMapControl();

    await userEvent.click(screen.getByRole('button', { name: 'Timeslider' }));

    expect(setTimeSliderState).toHaveBeenCalledWith(true);
    expect(screen.getByRole('slider', { name: 'Time slider' })).toHaveFocus();
  });

  test('closes the time slider and keeps the focus on the control', async () => {
    store.view.timeSliderState.active = true;
    renderTimeSliderMapControl();

    await userEvent.click(screen.getByRole('button', { name: 'Timeslider' }));

    expect(setTimeSliderState).toHaveBeenCalledWith(false);
    expect(screen.getByRole('button', { name: 'Timeslider' })).toHaveFocus();
  });

  test('tells whether the time slider is open', () => {
    store.view.timeSliderState.active = true;
    renderTimeSliderMapControl();

    expect(screen.getByRole('button', { name: 'Timeslider' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Timeslider' })).toHaveAttribute('aria-controls', 'time-slider');
  });
});
