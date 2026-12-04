import { useContext, useEffect, useRef } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router';
import pick from 'lodash/pick';

import { ATLAS_CAMERA_STATE_KEY } from '../constants';

import { MapContext } from '../../../MapContext';

const ZERO_PADDING = { bottom: 0, left: 0, right: 0, top: 0 };

// Back and Forward between two entries Atlas wrote put its camera back. The
// entry the app opened on, after a reload too, is left to the starting jump.
const useJumpToCameraOnHistoryPop = () => {
  const location = useLocation();
  const navigationType = useNavigationType();

  const map = useContext(MapContext);

  const handledLocationRef = useRef(location);

  useEffect(() => {
    if (map && handledLocationRef.current.key !== location.key) {
      const leftCamera = handledLocationRef.current.state?.[ATLAS_CAMERA_STATE_KEY];
      handledLocationRef.current = location;

      const camera = location.state?.[ATLAS_CAMERA_STATE_KEY];
      if (navigationType === NavigationType.Pop && leftCamera && camera) {
        // The camera was read at the middle of the canvas, so no padding the
        // map holds may shift it.
        map.jumpTo({
          ...pick(camera, ['bearing', 'center', 'pitch', 'zoom']),
          padding: ZERO_PADDING,
          retainPadding: false,
        });
      }
    }
  }, [location, map, navigationType]);
};

export default useJumpToCameraOnHistoryPop;
