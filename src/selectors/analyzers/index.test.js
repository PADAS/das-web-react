import { selectIsAnalyzerListLoading } from './';

describe('selectors - analyzers', () => {
  describe('selectIsAnalyzerListLoading', () => {
    const createState = ({ analyzers = [], isLoaded = false } = {}) => ({
      data: {
        analyzerFeatures: { data: analyzers, hasFailures: false },
        analyzersStatus: { error: null, isLoaded },
      },
    });

    test('is true while the analyzers load and none are stored', () => {
      expect(selectIsAnalyzerListLoading(createState())).toBe(true);
    });

    test('is false while the analyzers load again over the stored ones', () => {
      expect(selectIsAnalyzerListLoading(createState({ analyzers: [{ id: 'analyzer-1' }] }))).toBe(false);
    });

    test('is false once the analyzers request settles, even with none', () => {
      expect(selectIsAnalyzerListLoading(createState({ isLoaded: true }))).toBe(false);
    });
  });
});
