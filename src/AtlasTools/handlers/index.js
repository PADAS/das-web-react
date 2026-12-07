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

// Opening an event or a patrol still helps without the map, which they then
// say did not move.
const HANDLERS_BY_TOOL_NAME = {
  'filter-events': { handler: filterEvents, needsMap: false },
  'filter-patrols': { handler: filterPatrols, needsMap: false },
  'fit-bounds': { handler: fitBounds, needsMap: true },
  'jump-to': { handler: jumpTo, needsMap: true },
  'open-event': { handler: openEvent, needsMap: false },
  'open-patrol': { handler: openPatrol, needsMap: false },
  'search-map-layers': { handler: searchMapLayers, needsMap: false },
  'set-events-heatmap': { handler: setEventsHeatmap, needsMap: false },
  'set-subjects-visibility': { handler: setSubjectsVisibility, needsMap: false },
  'show-analyzer': { handler: showAnalyzer, needsMap: true },
  'show-feature': { handler: showFeature, needsMap: true },
  'show-subject': { handler: showSubject, needsMap: true },
  'show-subject-at-time': { handler: showSubjectAtTime, needsMap: true },
  'show-subject-tracks': { handler: showSubjectTracks, needsMap: true },
  'show-subjects-heatmap': { handler: showSubjectsHeatmap, needsMap: true },
};

export default HANDLERS_BY_TOOL_NAME;
