import { useContext, useEffect, useRef } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router';

import { ATLAS_CAMERA_STATE_KEY } from '../constants';

import { MapContext } from '../../../MapContext';

const ZERO_PADDING = { bottom: 0, left: 0, right: 0, top: 0 };

// Back and Forward to an entry Atlas wrote put the camera where it was. The
// entry the app opened on, after a reload too, is left to the starting jump.
const useJumpToCameraOnHistoryPop = () => {
  const location = useLocation();
  const navigationType = useNavigationType();

  const map = useContext(MapContext);

  const handledLocationKeyRef = useRef(location.key);

  useEffect(() => {
    if (map && handledLocationKeyRef.current !== location.key) {
      handledLocationKeyRef.current = location.key;

      const camera = location.state?.[ATLAS_CAMERA_STATE_KEY];
      if (navigationType === NavigationType.Pop && camera) {
        // The camera was read at the middle of the canvas, so no padding the
        // map holds may shift it.
        map.jumpTo({ center: camera.center, padding: ZERO_PADDING, retainPadding: false, zoom: camera.zoom });
      }
    }
  }, [location.key, location.state, map, navigationType]);
};

export default useJumpToCameraOnHistoryPop;
