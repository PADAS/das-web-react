import { selectIsFeatureSetListLoading, selectStoredFeature } from './';

describe('selectors - features', () => {
  describe('selectIsFeatureSetListLoading', () => {
    const createState = ({ featureSets = [], isLoaded = false } = {}) => ({
      data: { featureSets: { data: featureSets }, featureSetsStatus: { error: null, isLoaded } },
    });

    test('is true while the featuresets load and none are stored', () => {
      expect(selectIsFeatureSetListLoading(createState())).toBe(true);
    });

    test('is false while the featuresets load again over the stored ones', () => {
      expect(selectIsFeatureSetListLoading(createState({ featureSets: [{ id: 'featureset-1' }] }))).toBe(false);
    });

    test('is false once the featuresets request settles, even with none', () => {
      expect(selectIsFeatureSetListLoading(createState({ isLoaded: true }))).toBe(false);
    });
  });

  describe('selectStoredFeature', () => {
    test('gives the stored feature with the id', () => {
      const feature = { attributes: { status: 'Open' } };

      expect(selectStoredFeature({ data: { featureStore: { 'feature-1': feature } } }, 'feature-1')).toBe(feature);
    });
  });
});
