import { selectIsFeatureTipSeen } from './';

describe('selectors - user-preferences', () => {
  describe('selectIsFeatureTipSeen', () => {
    test('tells whether a feature tip was seen', () => {
      const state = { view: { userPreferences: { seenFeatureTips: { atlasIntroduction: true } } } };

      expect(selectIsFeatureTipSeen(state, 'atlasIntroduction')).toBe(true);
      expect(selectIsFeatureTipSeen(state, 'otherTip')).toBe(false);
    });

    test('treats every tip as unseen in preferences saved before tips were tracked', () => {
      expect(selectIsFeatureTipSeen({ view: { userPreferences: {} } }, 'atlasIntroduction')).toBe(false);
    });
  });
});
