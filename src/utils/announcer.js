export const ANNOUNCEMENT_DELAY = 150;
export const ANNOUNCEMENT_DURATION = 7000;
export const LOADING_ANNOUNCEMENT_DELAY = 1000;

const ANNOUNCEMENT_CANCELLATIONS = new Set();

let assertiveLiveRegion = null;
let liveRegionsObserver = null;
let politeLiveRegion = null;

const createLiveRegion = (role) => {
  const liveRegion = document.createElement('div');

  liveRegion.className = 'sr-only';
  liveRegion.setAttribute('role', role);
  // Both roles are atomic by default, which reads every message still shown.
  liveRegion.setAttribute('aria-atomic', 'false');

  return liveRegion;
};

const findTopmostDialog = () => [...document.querySelectorAll('[aria-modal="true"]')]
  .findLast((dialog) => dialog.checkVisibility?.() ?? true);

// Some screen readers ignore every live region outside an open aria-modal
// element, so the regions move into the topmost one.
const placeLiveRegions = () => {
  const container = findTopmostDialog() ?? document.body;

  [politeLiveRegion, assertiveLiveRegion].forEach((liveRegion) => {
    if (liveRegion.parentElement !== container) {
      container.append(liveRegion);
    }
  });
};

export const registerLiveRegions = () => {
  if (!liveRegionsObserver) {
    assertiveLiveRegion = createLiveRegion('alert');
    politeLiveRegion = createLiveRegion('status');
    placeLiveRegions();

    // Dialogs mount as portals in the body, so its own children are enough to
    // watch; announce places the regions again for any other.
    liveRegionsObserver = new MutationObserver(placeLiveRegions);
    liveRegionsObserver.observe(document.body, { childList: true });
  }
};

export const unregisterLiveRegions = () => {
  ANNOUNCEMENT_CANCELLATIONS.forEach((cancelAnnouncement) => cancelAnnouncement());

  liveRegionsObserver?.disconnect();
  liveRegionsObserver = null;

  politeLiveRegion?.remove();
  assertiveLiveRegion?.remove();
};

// Each message is read on its own, so a caller cancels its last one, as an
// effect's cleanup does. Assertive is only for an error that stops the task.
export const announce = (message, { delay = ANNOUNCEMENT_DELAY, isAssertive = false } = {}) => {
  let cancelAnnouncement = () => {};

  if (message) {
    registerLiveRegions();

    const messageElement = document.createElement('div');
    messageElement.textContent = message;

    let timeout = setTimeout(() => {
      placeLiveRegions();
      // A node of its own is read even when the last message was the same.
      (isAssertive ? assertiveLiveRegion : politeLiveRegion).append(messageElement);

      // Removed once read, so it isn't found by browsing the page.
      timeout = setTimeout(cancelAnnouncement, ANNOUNCEMENT_DURATION);
    }, delay);

    cancelAnnouncement = () => {
      clearTimeout(timeout);
      messageElement.remove();
      ANNOUNCEMENT_CANCELLATIONS.delete(cancelAnnouncement);
    };
    ANNOUNCEMENT_CANCELLATIONS.add(cancelAnnouncement);
  }

  return cancelAnnouncement;
};
