import { createEvent, fireEvent } from '../test-utils';

import { INPUT_MODALITIES, registerInputModalityTracking } from './input-modality';

describe('utils - input-modality', () => {
  describe('registerInputModalityTracking', () => {
    const movePointer = (movementX) => {
      const pointerMoveEvent = createEvent.pointerMove(document.body);
      Object.defineProperty(pointerMoveEvent, 'movementX', { value: movementX });
      Object.defineProperty(pointerMoveEvent, 'movementY', { value: 0 });

      fireEvent(document.body, pointerMoveEvent);
    };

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
      movePointer(1);

      expect(document.documentElement).toHaveAttribute('data-input-modality', INPUT_MODALITIES.POINTER);
    });

    test('marks the pointer as in use once the user moves it in a browser that does not report the movement', () => {
      fireEvent.keyDown(document.body, { key: 'ArrowDown' });
      fireEvent.pointerMove(document.body);

      expect(document.documentElement).toHaveAttribute('data-input-modality', INPUT_MODALITIES.POINTER);
    });

    test('keeps the keyboard in use when the pointer reports a move without any movement', () => {
      fireEvent.keyDown(document.body, { key: 'ArrowDown' });
      movePointer(0);

      expect(document.documentElement).toHaveAttribute('data-input-modality', INPUT_MODALITIES.KEYBOARD);
    });

    test('marks the pointer as in use once the user presses it', () => {
      fireEvent.keyDown(document.body, { key: 'ArrowDown' });
      fireEvent.pointerDown(document.body);

      expect(document.documentElement).toHaveAttribute('data-input-modality', INPUT_MODALITIES.POINTER);
    });
  });
});
