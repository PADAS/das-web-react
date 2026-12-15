import { fireEvent } from '../test-utils';

import { INPUT_MODALITIES, registerInputModalityTracking } from './input-modality';

describe('utils - input-modality', () => {
  describe('registerInputModalityTracking', () => {
    beforeAll(() => {
      registerInputModalityTracking();
    });

    beforeEach(() => {
      delete document.documentElement.dataset.inputModality;
    });

    test('marks the keyboard as in use once the user presses a key', () => {
      fireEvent.keyDown(document.body, { key: 'ArrowDown' });

      expect(document.documentElement).toHaveAttribute('data-input-modality', INPUT_MODALITIES.KEYBOARD);
    });

    test('marks the pointer as in use once the user moves it', () => {
      fireEvent.keyDown(document.body, { key: 'ArrowDown' });
      fireEvent.pointerMove(document.body);

      expect(document.documentElement).toHaveAttribute('data-input-modality', INPUT_MODALITIES.POINTER);
    });

    test('marks the pointer as in use once the user presses it', () => {
      fireEvent.keyDown(document.body, { key: 'ArrowDown' });
      fireEvent.pointerDown(document.body);

      expect(document.documentElement).toHaveAttribute('data-input-modality', INPUT_MODALITIES.POINTER);
    });
  });
});
