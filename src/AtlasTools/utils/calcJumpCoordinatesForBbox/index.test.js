import calcJumpCoordinatesForBbox from './';

describe('AtlasTools - utils - calcJumpCoordinatesForBbox', () => {
  test('turns a bbox with an area into its south west and north east corners', () => {
    expect(calcJumpCoordinatesForBbox([36.1, -1.5, 36.9, -1.1])).toEqual([[36.1, -1.5], [36.9, -1.1]]);
  });

  test('turns a bbox without an area into its single point', () => {
    expect(calcJumpCoordinatesForBbox([36.1, -1.5, 36.1, -1.5])).toEqual([36.1, -1.5]);
  });

  test('keeps a bbox that is only a line as two corners', () => {
    expect(calcJumpCoordinatesForBbox([36.1, -1.5, 36.1, -1.1])).toEqual([[36.1, -1.5], [36.1, -1.1]]);
  });
});
