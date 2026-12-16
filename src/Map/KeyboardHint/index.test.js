import userEvent from '@testing-library/user-event';

import { createMapMock } from '../../__test-helpers/mocks';
import { MapContext } from '../../MapContext';
import { render, screen } from '../../test-utils';

import KeyboardHint from './';

const HINT = 'Use the arrow keys to move the map, and + or − to zoom';

describe('Map - KeyboardHint', () => {
  let canvas, map;
  beforeEach(() => {
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-label', 'Map');
    canvas.setAttribute('tabindex', '0');
    document.body.appendChild(canvas);

    map = createMapMock({ getCanvas: jest.fn(() => canvas) });
  });

  afterEach(() => {
    canvas.remove();
  });

  const renderKeyboardHint = () => render(<MapContext.Provider value={map}>
    <KeyboardHint />
  </MapContext.Provider>);

  test('does not show the hint while the map has no focus', () => {
    renderKeyboardHint();

    expect(screen.queryByText(HINT)).not.toBeVisible();
  });

  test('shows the hint while the user has moved the focus to the map with the keyboard', async () => {
    renderKeyboardHint();

    await userEvent.tab();

    expect(canvas).toHaveFocus();
    expect(screen.getByText(HINT)).toBeVisible();
  });

  test('hides the hint once the map loses the focus', async () => {
    renderKeyboardHint();

    await userEvent.tab();
    await userEvent.tab();

    expect(screen.queryByText(HINT)).not.toBeVisible();
  });

  test('describes the map with the hint', () => {
    renderKeyboardHint();

    expect(canvas).toHaveAccessibleDescription(HINT);
  });
});
