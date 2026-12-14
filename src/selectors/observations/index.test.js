import { selectSourceProviderNamesByKey } from './';

describe('selectors - observations', () => {
  describe('selectSourceProviderNamesByKey', () => {
    test('maps the key of each source provider to its name', () => {
      const state = {
        data: { sourceProviders: [{ display_name: 'Savannah Tracking', provider_key: 'savannah-tracking' }] },
      };

      expect(selectSourceProviderNamesByKey(state)).toEqual(new Map([['savannah-tracking', 'Savannah Tracking']]));
    });

    test('returns null until the source providers load', () => {
      expect(selectSourceProviderNamesByKey({ data: { sourceProviders: null } })).toBeNull();
    });
  });
});
