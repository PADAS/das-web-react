import { useContext, useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';

import { MapContext } from '../MapContext';

const MapCompassControl = ({ className = '', ...otherProps }) => {
  const map = useContext(MapContext);

  const containerRef = useRef(null);

  const [compassControl] = useState(() => new mapboxgl.NavigationControl({ showZoom: false }));

  // Hosted here, not by Mapbox, so focus reaches it after the coordinates.
  useEffect(() => {
    containerRef.current.append(compassControl.onAdd(map));

    return () => compassControl.onRemove();
  }, [compassControl, map]);

  return <div className={className} ref={containerRef} {...otherProps} />;
};

export default MapCompassControl;
