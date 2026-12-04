import filterEvents from './filterEvents';
import filterPatrols from './filterPatrols';
import fitBounds from './fitBounds';
import jumpTo from './jumpTo';
import openEvent from './openEvent';
import openPatrol from './openPatrol';
import searchMapLayers from './searchMapLayers';
import setEventsHeatmap from './setEventsHeatmap';
import setSubjectsVisibility from './setSubjectsVisibility';
import showAnalyzer from './showAnalyzer';
import showFeature from './showFeature';
import showSubject from './showSubject';
import showSubjectAtTime from './showSubjectAtTime';
import showSubjectsHeatmap from './showSubjectsHeatmap';
import showSubjectTracks from './showSubjectTracks';

const HANDLERS_BY_TOOL_NAME = {
  'filter-events': filterEvents,
  'filter-patrols': filterPatrols,
  'fit-bounds': fitBounds,
  'jump-to': jumpTo,
  'open-event': openEvent,
  'open-patrol': openPatrol,
  'search-map-layers': searchMapLayers,
  'set-events-heatmap': setEventsHeatmap,
  'set-subjects-visibility': setSubjectsVisibility,
  'show-analyzer': showAnalyzer,
  'show-feature': showFeature,
  'show-subject': showSubject,
  'show-subject-at-time': showSubjectAtTime,
  'show-subject-tracks': showSubjectTracks,
  'show-subjects-heatmap': showSubjectsHeatmap,
};

export default HANDLERS_BY_TOOL_NAME;
