import mapLayerFilterReducer, {
  hideAnalyzers,
  hideFeatures,
  hideSubjects,
  hideSubjectsForSession,
  INITIAL_FILTER_STATE,
  setMapLayersFilterText,
  setMapLayersFilterTextForSession,
  showFeaturesForSession,
  showSubjectsForSession,
} from '../../ducks/map-layer-filter';

import { selectUserHiddenIDs, selectUserMapLayersFilterText } from './';

describe('selectors - map-layer-filter', () => {
  describe('selectUserMapLayersFilterText', () => {
    test('reads the text the user searched for, not one searched for the session', () => {
      const mapLayerFilter = [setMapLayersFilterText('fence'), setMapLayersFilterTextForSession('rhino')]
        .reduce(mapLayerFilterReducer, INITIAL_FILTER_STATE);

      expect(selectUserMapLayersFilterText({ data: { mapLayerFilter } })).toBe('fence');
    });
  });

  describe('selectUserHiddenIDs', () => {
    const selectAfter = (hiddenIDsKey, ...actions) => selectUserHiddenIDs(
      { data: { mapLayerFilter: actions.reduce(mapLayerFilterReducer, INITIAL_FILTER_STATE) } },
      hiddenIDsKey
    );

    test('keeps a subject the user hid that was shown for the session', () => {
      expect(selectAfter('hiddenSubjectIDs', hideSubjects('subject-1'), showSubjectsForSession('subject-1')))
        .toEqual(['subject-1']);
    });

    test('leaves out a subject hidden only for the session', () => {
      expect(selectAfter('hiddenSubjectIDs', hideSubjectsForSession('subject-1'))).toEqual([]);
    });

    test('keeps a feature the user hid that was shown for the session', () => {
      expect(selectAfter('hiddenFeatureIDs', hideFeatures('feature-1'), showFeaturesForSession('feature-1')))
        .toEqual(['feature-1']);
    });

    test('reads the analyzers the user hid', () => {
      expect(selectAfter('hiddenAnalyzerIDs', hideAnalyzers('analyzer-1'))).toEqual(['analyzer-1']);
    });
  });
});
