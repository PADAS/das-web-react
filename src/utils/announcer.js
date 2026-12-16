export const ANNOUNCEMENT_DELAY = 150;
export const ANNOUNCEMENT_DURATION = 7000;
export const LOADING_ANNOUNCEMENT_DELAY = 1000;

const LIVE_REGION_TIMEOUTS = new Map();

let assertiveLiveRegion = null;
let liveRegionsObserver = null;
let politeLiveRegion = null;

const createLiveRegion = (role) => {
  const liveRegion = document.createElement('div');

  liveRegion.className = 'sr-only';
  liveRegion.setAttribute('role', role);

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
  liveRegionsObserver?.disconnect();
  liveRegionsObserver = null;

  [politeLiveRegion, assertiveLiveRegion].forEach((liveRegion) => {
    clearTimeout(LIVE_REGION_TIMEOUTS.get(liveRegion));
    liveRegion?.remove();
  });
};

// Reads a translated status to screen readers without moving focus: a settled
// outcome, such as a count once a search ends, never each keystroke, nor what
// loads with the page. Calls a moment apart read only the last, a repeat reads
// again, and assertive is only for an error that stops the user's task. A
// loading message waits LOADING_ANNOUNCEMENT_DELAY and is cancelled once
// loaded, so only a wait long enough to notice is read.
export const announce = (message, { delay = ANNOUNCEMENT_DELAY, isAssertive = false } = {}) => {
  let cancelAnnouncement = () => {};

  if (message) {
    registerLiveRegions();
    placeLiveRegions();

    const liveRegion = isAssertive ? assertiveLiveRegion : politeLiveRegion;

    // Emptied first, so a message equal to the last one is still a change.
    clearTimeout(LIVE_REGION_TIMEOUTS.get(liveRegion));
    liveRegion.textContent = '';

    const announcementTimeout = setTimeout(() => {
      liveRegion.textContent = message;

      // Emptied again once read, so it isn't found by browsing the page.
      LIVE_REGION_TIMEOUTS.set(liveRegion, setTimeout(() => {
        liveRegion.textContent = '';
      }, ANNOUNCEMENT_DURATION));
    }, delay);
    LIVE_REGION_TIMEOUTS.set(liveRegion, announcementTimeout);

    cancelAnnouncement = () => {
      if (LIVE_REGION_TIMEOUTS.get(liveRegion) === announcementTimeout) {
        clearTimeout(announcementTimeout);
      }
    };
  }

  return cancelAnnouncement;
};
