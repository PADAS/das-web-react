import { ATLAS_TOOL_NAMES } from '../utils/constants';

import TOOLS_BY_NAME from './';

describe('AtlasTools - tools', () => {
  test('has a function for every tool of the contract, and nothing else', () => {
    expect(Object.keys(TOOLS_BY_NAME).sort()).toEqual([...ATLAS_TOOL_NAMES].sort());
    Object.values(TOOLS_BY_NAME).forEach((tool) => expect(tool).toEqual(expect.any(Function)));
  });
});
