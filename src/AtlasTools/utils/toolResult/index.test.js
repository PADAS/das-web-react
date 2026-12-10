import { STATUS_META_KEY, TOOL_STATUSES } from '../constants';

import toolResult from './';

describe('AtlasTools - utils - toolResult', () => {
  test('builds an applied result that is not an error by default', () => {
    expect(toolResult('Moved the map.')).toEqual({
      _meta: { [STATUS_META_KEY]: TOOL_STATUSES.APPLIED },
      content: [{ text: 'Moved the map.', type: 'text' }],
      isError: false,
    });
  });

  test('marks every other status as an error', () => {
    Object.values(TOOL_STATUSES)
      .filter((status) => status !== TOOL_STATUSES.APPLIED)
      .forEach((status) => {
        expect(toolResult('Nothing changed.', status)).toEqual({
          _meta: { [STATUS_META_KEY]: status },
          content: [{ text: 'Nothing changed.', type: 'text' }],
          isError: true,
        });
      });
  });
});
