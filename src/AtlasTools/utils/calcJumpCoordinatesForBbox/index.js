// A bbox without area would make fitBounds zoom all the way in, so it becomes
// a single point that jumpToLocation centres on instead.
const calcJumpCoordinatesForBbox = (bbox) => bbox[0] === bbox[2] && bbox[1] === bbox[3]
  ? [bbox[0], bbox[1]]
  : [[bbox[0], bbox[1]], [bbox[2], bbox[3]]];

export default calcJumpCoordinatesForBbox;
