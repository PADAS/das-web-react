/**
 * @jest-environment ./jest-config/environments/time-zone.js
 * @jest-environment-options {"timeZone": "America/Santiago"}
 */
import { buildEventLabelDateExpression } from './event-vector-tiles';
import { formatEventSymbolDate } from './datetime';

const labelAt = (expression, eventTimeMs) => {
  const stops = expression.slice(3, -2);
  let label = expression[2];
  for (let i = 0; i < stops.length; i += 2) {
    if (stops[i] <= eventTimeMs) {
      label = stops[i + 1];
    }
  }
  return label;
};

describe('utils - Event vector tiles in America/Santiago', () => {
  test('buildEventLabelDateExpression labels every hour with its local day across a midnight clock change', () => {
    const expression = buildEventLabelDateExpression({
      lower: '2026-09-03T12:00:00.000Z',
      upper: '2026-09-10T12:00:00.000Z',
    });
    const startMs = Date.parse('2026-09-04T12:00:00.000Z');

    for (let hour = 0; hour < 24 * 5; hour += 1) {
      const eventTimeMs = startMs + hour * 60 * 60 * 1000 + 30 * 60 * 1000;

      expect(labelAt(expression, eventTimeMs)).toBe(formatEventSymbolDate(new Date(eventTimeMs)));
    }
  });
});
