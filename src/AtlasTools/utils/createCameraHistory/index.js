import isEqual from 'lodash/isEqual';
import omit from 'lodash/omit';
import pick from 'lodash/pick';

import { ATLAS_CAMERA_STATE_KEY, MOVE_END_TIMEOUT_MS } from '../constants';
import { FIRST_HISTORY_ENTRY_STATE_KEY } from '../../../constants';
import { getCurrentIdFromURL } from '../../../utils/navigation';

// The middle of the canvas, as the padding a move leaves on the map shifts
// what getCenter reports away from it.
const readCamera = (map) => {
  const canvas = map.getCanvas();
  const center = map.unproject([canvas.clientWidth / 2, canvas.clientHeight / 2]);

  return { bearing: map.getBearing(), center: [center.lng, center.lat], pitch: map.getPitch(), zoom: map.getZoom() };
};

// Stopping first ends a running animation, or drag inertia, whose moveend
// would otherwise be taken for the end of this move. A move with no moveend
// ends at the timeout unless the map is still moving, and a call given up on
// stops its flight there.
const performMoveToEnd = (map, performMove, signal) => new Promise((resolve) => {
  let timeoutId;

  const finish = () => {
    clearTimeout(timeoutId);
    map.off('moveend', finish);
    signal?.removeEventListener('abort', onAbort);
    resolve();
  };

  const onAbort = () => {
    map.stop();
    finish();
  };

  const finishUnlessMoving = () => {
    if (map.isMoving()) {
      timeoutId = setTimeout(finishUnlessMoving, MOVE_END_TIMEOUT_MS);
    } else {
      finish();
    }
  };

  map.stop();
  timeoutId = setTimeout(finishUnlessMoving, MOVE_END_TIMEOUT_MS);
  map.on('moveend', finish);
  signal?.addEventListener('abort', onAbort);
  performMove();
});

// One history entry per Atlas reply that moves the map, so Back undoes it.
// Writes skip the app's navigate, whose unsaved edits guard would stop them.
const createCameraHistory = (getEnvironment) => {
  let lastWrittenBatch;
  // A move given up on mid-flight never wrote the camera from before it.
  let unfinishedSession = null;

  // Replacing the entry the app opened on drops its 'default' key, so the
  // state keeps saying it is the first.
  const writeCamera = (camera, replace) => {
    const location = getEnvironment().location;
    const isFirstEntry = replace && (location.key === 'default' || !!location.state?.[FIRST_HISTORY_ENTRY_STATE_KEY]);

    getEnvironment().routerNavigate(
      pick(location, ['hash', 'pathname', 'search']),
      {
        replace,
        state: {
          ...omit(location.state, FIRST_HISTORY_ENTRY_STATE_KEY),
          [ATLAS_CAMERA_STATE_KEY]: camera,
          ...(isFirstEntry && { [FIRST_HISTORY_ENTRY_STATE_KEY]: true }),
        },
      }
    );
  };

  const isBatchWritten = (batch) => batch !== undefined && batch === lastWrittenBatch;

  const begin = (batch) => {
    const map = getEnvironment().map;
    if (!map) return null;

    // Back undoes a move given up on too, unless the user moved the map since.
    const camera = readCamera(map);
    const cameraBefore = unfinishedSession && isEqual(unfinishedSession.cameraWhenGivenUp, camera)
      ? unfinishedSession.cameraBefore
      : camera;
    unfinishedSession = null;

    return { batch, cameraBefore, hasNavigated: false };
  };

  // Before a tool navigates, the entry it leaves takes the camera: the one
  // from before the reply, or for a later navigation of it, the current one.
  const recordNavigation = (batch, session) => {
    const map = getEnvironment().map;

    if (map) {
      writeCamera(isBatchWritten(batch) ? readCamera(map) : session?.cameraBefore ?? readCamera(map), true);
      lastWrittenBatch = batch;
    }
    if (session) session.hasNavigated = true;
  };

  const move = async (session, performMove, signal) => {
    const map = getEnvironment().map;

    if (session && map) {
      unfinishedSession = session;
      // Read at once, as the next call may begin before this one resumes.
      signal?.addEventListener('abort', () => {
        session.cameraWhenGivenUp = readCamera(map);
      }, { once: true });
      await performMoveToEnd(map, performMove, signal);

      if (!signal?.aborted) {
        unfinishedSession = null;

        // Back on a record's page leaves the record, so a move there replaces.
        const isNewEntry = !session.hasNavigated
          && !isBatchWritten(session.batch)
          && !getCurrentIdFromURL(getEnvironment().location.pathname);

        if (isNewEntry) writeCamera(session.cameraBefore, true);
        writeCamera(readCamera(map), !isNewEntry);
        lastWrittenBatch = session.batch;
      }
    } else {
      performMove();
    }
  };

  return { begin, move, recordNavigation };
};

export default createCameraHistory;
