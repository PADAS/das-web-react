import { ATLAS_TOOL_NAMES, TOOL_NAMES_NEEDING_MAP } from '../utils/constants';

import HANDLERS_BY_TOOL_NAME from './';

describe('AtlasTools - handlers', () => {
  test('has a function for every tool of the contract, and nothing else', () => {
    expect(Object.keys(HANDLERS_BY_TOOL_NAME).sort()).toEqual([...ATLAS_TOOL_NAMES].sort());
    Object.values(HANDLERS_BY_TOOL_NAME).forEach((handler) => expect(handler).toEqual(expect.any(Function)));
  });

  test('says only tools of the contract need the map', () => {
    expect(ATLAS_TOOL_NAMES).toEqual(expect.arrayContaining([...TOOL_NAMES_NEEDING_MAP]));
  });
});
