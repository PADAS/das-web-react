import '../store';
import { userPrefPersistenceConfig } from '.';

describe('reducers', () => {
  describe('userPrefPersistenceConfig', () => {
    test('restores a saved Atlas tab width stored under its old key', async () => {
      const storedState = { otusTabWidth: 480, _persist: { rehydrated: true, version: -1 } };

      const migratedState = await userPrefPersistenceConfig.migrate(storedState, userPrefPersistenceConfig.version);

      expect(migratedState.atlasTabWidth).toBe(480);
    });
  });
});
