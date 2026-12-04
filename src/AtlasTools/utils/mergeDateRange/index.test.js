import mergeDateRange from './';

const DATE_RANGE = { lower: '2026-11-01T00:00:00.000Z', upper: '2026-11-10T00:00:00.000Z' };

describe('AtlasTools - utils - mergeDateRange', () => {
  test('keeps the bound a call leaves out', () => {
    expect(mergeDateRange(DATE_RANGE, { since: '2026-11-05T00:00:00.000Z' })).toEqual({
      dateRange: { lower: '2026-11-05T00:00:00.000Z', upper: DATE_RANGE.upper },
      isReversed: false,
    });
  });

  test('clears the end when until is null', () => {
    expect(mergeDateRange(DATE_RANGE, { until: null })).toEqual({
      dateRange: { lower: DATE_RANGE.lower, upper: null },
      isReversed: false,
    });
  });

  test('flags a range that would end before it starts', () => {
    expect(mergeDateRange(DATE_RANGE, { since: '2026-11-20T00:00:00.000Z' })).toEqual({
      dateRange: { lower: '2026-11-20T00:00:00.000Z', upper: DATE_RANGE.upper },
      isReversed: true,
    });
  });
});
