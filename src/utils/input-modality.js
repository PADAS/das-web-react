export const INPUT_MODALITIES = { KEYBOARD: 'keyboard', POINTER: 'pointer' };

const setInputModality = (inputModality) => {
  if (document.documentElement.dataset.inputModality !== inputModality) {
    document.documentElement.dataset.inputModality = inputModality;
  }
};

// Some widgets move a focus of their own that the pointer moves too, such as a
// select's options, so their ring shows only while the keyboard is in use.
export const registerInputModalityTracking = () => {
  const listenerOptions = { capture: true, passive: true };

  document.addEventListener('keydown', () => setInputModality(INPUT_MODALITIES.KEYBOARD), listenerOptions);
  document.addEventListener('pointerdown', () => setInputModality(INPUT_MODALITIES.POINTER), listenerOptions);
  document.addEventListener('pointermove', (event) => {
    // Browsers may report a still pointer as moving when the page scrolls, and
    // older ones leave the movement out, so only an explicit 0 counts as still.
    if (event.movementX !== 0 || event.movementY !== 0) {
      setInputModality(INPUT_MODALITIES.POINTER);
    }
  }, listenerOptions);
};
