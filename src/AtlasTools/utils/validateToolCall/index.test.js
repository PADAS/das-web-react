import validateToolCall from './';

const SUBJECT_ID = '6f1c2d3e-4b5a-4c7d-8e9f-0a1b2c3d4e5f';

describe('AtlasTools - utils - validateToolCall', () => {
  test('accepts valid arguments', () => {
    expect(validateToolCall('jump-to', { coordinates: [36.8, -1.3], zoom: 12 }))
      .toEqual({ isValid: true, params: { coordinates: [36.8, -1.3], zoom: 12 } });
  });

  test('lowers the case of ids and drops their urn prefix', () => {
    expect(validateToolCall('show-subject', { id: `URN:UUID:${SUBJECT_ID.toUpperCase()}` }))
      .toEqual({ isValid: true, params: { id: SUBJECT_ID } });
  });

  test('drops duplicate ids and enum values', () => {
    expect(validateToolCall('show-subject-tracks', { ids: [SUBJECT_ID, SUBJECT_ID.toUpperCase()] }).params)
      .toEqual({ ids: [SUBJECT_ID] });
    expect(validateToolCall('filter-patrols', { status: ['done', 'done', 'active'] }).params)
      .toEqual({ status: ['done', 'active'] });
  });

  test('converts date-times with an offset to UTC', () => {
    expect(validateToolCall('filter-events', {
      since: '2026-01-01T10:00:00+0530',
      until: '2026-01-02T08:00:00.5-03:00',
    }).params).toEqual({ since: '2026-01-01T04:30:00.000Z', until: '2026-01-02T11:00:00.500Z' });
  });

  test('reads lowercase separators and zones', () => {
    expect(validateToolCall('show-subject-at-time', { id: SUBJECT_ID, time: '2026-01-01t10:00:00.123456z' }).params)
      .toEqual({ id: SUBJECT_ID, time: '2026-01-01T10:00:00.123Z' });
  });

  test('keeps a null until', () => {
    expect(validateToolCall('filter-events', { until: null }).params).toEqual({ until: null });
  });

  test('rejects a date-time without an offset or seconds, or that does not exist', () => {
    const message = 'Invalid arguments for filter-events: since must be an RFC 3339 date-time with an offset, '
      + 'such as 2026-11-20T08:00:00+03:00.';

    ['2026-01-01T10:00:00', '2026-01-01T10:00Z', '2026-02-30T10:00:00Z'].forEach((since) => {
      expect(validateToolCall('filter-events', { since })).toEqual({ isValid: false, message });
    });
  });

  test('rejects an id that is not a UUID', () => {
    expect(validateToolCall('set-subjects-visibility', { hide: ['abc'] })).toEqual({
      isValid: false,
      message: 'Invalid arguments for set-subjects-visibility: hide[0] must be a UUID.',
    });
  });

  test('names an unknown argument before any other error', () => {
    expect(validateToolCall('set-subjects-visibility', { hidden: [] })).toEqual({
      isValid: false,
      message: 'Invalid arguments for set-subjects-visibility: hidden is not one of its arguments.',
    });
  });

  test('names an unknown key of a nested argument', () => {
    expect(validateToolCall('filter-events', { sort: { dir: 'up', field: 'updated_at', x: 1 } })).toEqual({
      isValid: false,
      message: 'Invalid arguments for filter-events: sort has no key x.',
    });
  });

  test('asks for exactly one of the alternatives when none or several are given', () => {
    const message = 'Invalid arguments for set-subjects-visibility: arguments needs exactly one of only, hide or show.';

    expect(validateToolCall('set-subjects-visibility', {})).toEqual({ isValid: false, message });
    expect(validateToolCall('set-subjects-visibility', { hide: [SUBJECT_ID], only: [SUBJECT_ID] }))
      .toEqual({ isValid: false, message });
  });

  test('describes a wrong type in words', () => {
    expect(validateToolCall('filter-events', { until: 5 })).toEqual({
      isValid: false,
      message: 'Invalid arguments for filter-events: until must be a string or null.',
    });
  });

  test('rejects coordinates out of range', () => {
    expect(validateToolCall('jump-to', { coordinates: [200, 1] })).toEqual({
      isValid: false,
      message: 'Invalid arguments for jump-to: coordinates[0] must be <= 180.',
    });
  });

  test('rejects a range whose since is after its until, compared in UTC', () => {
    expect(validateToolCall('filter-events', {
      since: '2026-01-01T10:00:00Z',
      until: '2026-01-01T12:00:00+03:00',
    })).toEqual({ isValid: false, message: 'Invalid arguments for filter-events: since is after until.' });
  });

  test('rejects a bbox whose corners are swapped', () => {
    expect(validateToolCall('fit-bounds', { bbox: [10, 1, 5, 2] })).toEqual({
      isValid: false,
      message: 'Invalid arguments for fit-bounds: bbox needs west <= east and south <= north.',
    });
  });

  test('compiles a tool\'s schema only when the tool is first called', () => {
    let compile;

    jest.isolateModules(() => {
      compile = jest.spyOn(jest.requireActual('ajv/dist/2020').default.prototype, 'compile');
      const isolatedValidateToolCall = jest.requireActual('./').default;

      expect(compile).not.toHaveBeenCalled();

      isolatedValidateToolCall('jump-to', { coordinates: [36.8, -1.3] });
      isolatedValidateToolCall('jump-to', { coordinates: [36.9, -1.3] });
    });

    expect(compile).toHaveBeenCalledTimes(1);
    compile.mockRestore();
  });
});
