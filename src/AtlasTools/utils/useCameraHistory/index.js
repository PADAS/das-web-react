import { useContext, useEffect, useMemo, useRef } from 'react';
import pick from 'lodash/pick';
import { useLocation, useNavigate as useRouterNavigate } from 'react-router';

import { ATLAS_CAMERA_STATE_KEY, MOVE_END_TIMEOUT_MS } from '../constants';

import { MapContext } from '../../../MapContext';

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

// The camera stays out of the URL so a reload or a link opens where the user
// is, and skips the app's navigate, whose unsaved edits guard would stop it.
const useCameraHistory = () => {
  const location = useLocation();
  const routerNavigate = useRouterNavigate();

  const map = useContext(MapContext);

  const environmentRef = useRef({});
  const lastWrittenBatchRef = useRef(undefined);

  useEffect(() => {
    environmentRef.current = { location, map, routerNavigate };
  });

  return useMemo(() => {
    const writeCamera = ({ replace }) => {
      const environment = environmentRef.current;

      environment.routerNavigate(
        pick(environment.location, ['hash', 'pathname', 'search']),
        { replace, state: { ...environment.location.state, [ATLAS_CAMERA_STATE_KEY]: readCamera(environment.map) } }
      );
    };

    const begin = (batch) => {
      const environment = environmentRef.current;
      if (!environment.map) return null;

      const isSameBatch = batch !== undefined && batch === lastWrittenBatchRef.current;
      if (!isSameBatch) writeCamera({ replace: true });

      return { batch, isSameBatch, pathname: environment.location.pathname };
    };

    const move = async (session, performMove, { signal } = {}) => {
      const environment = environmentRef.current;

      if (session && environment.map) {
        await performMoveToEnd(environment.map, performMove);

        if (!signal?.aborted) {
          const hasNavigated = environmentRef.current.location.pathname !== session.pathname;

          writeCamera({ replace: session.isSameBatch || hasNavigated });
          lastWrittenBatchRef.current = session.batch;
        }
      } else {
        performMove();
      }
    };

    return { begin, move };
  }, []);
};

export default useCameraHistory;
