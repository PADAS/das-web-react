import pick from 'lodash/pick';

import { ATLAS_CAMERA_STATE_KEY, MOVE_END_TIMEOUT_MS } from '../constants';
import { getCurrentIdFromURL } from '../../../utils/navigation';

// The middle of the canvas, as the padding a move leaves on the map shifts
// what getCenter reports away from it.
const readCamera = (map) => {
  const canvas = map.getCanvas();
  const center = map.unproject([canvas.clientWidth / 2, canvas.clientHeight / 2]);

  return { center: [center.lng, center.lat], zoom: map.getZoom() };
};

// Stopping first ends a running animation, or drag inertia, whose moveend
// would otherwise be taken for the end of this move.
const performMoveToEnd = (map, performMove) => new Promise((resolve) => {
  map.stop();

  const onMoveEnd = () => {
    clearTimeout(timeoutId);
    map.off('moveend', onMoveEnd);
    resolve();
  };
  const timeoutId = setTimeout(onMoveEnd, MOVE_END_TIMEOUT_MS);

  map.on('moveend', onMoveEnd);
  performMove();
});

// One history entry per Atlas reply that moves the map, so Back undoes it.
// Writes skip the app's navigate, whose unsaved edits guard would stop them.
const createCameraHistory = (getEnvironment) => {
  let lastWrittenBatch;
  // A move given up on mid-flight never wrote the camera from before it.
  let unfinishedSession = null;

  const writeCamera = (camera, replace) => {
    const environment = getEnvironment();

    environment.routerNavigate(
      pick(environment.location, ['hash', 'pathname', 'search']),
      { replace, state: { ...environment.location.state, [ATLAS_CAMERA_STATE_KEY]: camera } }
    );
  };

  const isBatchWritten = (batch) => batch !== undefined && batch === lastWrittenBatch;

  const begin = (batch) => {
    const map = getEnvironment().map;
    if (!map) return null;

    const cameraBefore = unfinishedSession && map.isMoving() ? unfinishedSession.cameraBefore : readCamera(map);
    unfinishedSession = null;

    return { batch, cameraBefore, hasNavigated: false };
  };

  // Before a tool navigates, the entry it leaves takes the camera, and the
  // reply's moves then land on the entry it opens.
  const recordNavigation = (batch, session) => {
    const map = getEnvironment().map;

    if (map && !isBatchWritten(batch)) {
      writeCamera(session?.cameraBefore ?? readCamera(map), true);
      lastWrittenBatch = batch;
    }
    if (session) session.hasNavigated = true;
  };

  const move = async (session, performMove, signal) => {
    const map = getEnvironment().map;

    if (session && map) {
      unfinishedSession = session;
      await performMoveToEnd(map, performMove);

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
