import { selectUpdatedEventCount } from './';

describe('selectors - updated events', () => {
  describe('selectUpdatedEventCount', () => {
    test('counts the events created or updated while the Events tab was not shown', () => {
      const state = { view: { updatedEvents: { eventIds: ['event-1', 'event-2'] } } };

      expect(selectUpdatedEventCount(state)).toBe(2);
    });
  });
});
