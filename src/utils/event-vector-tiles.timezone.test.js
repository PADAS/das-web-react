/**
 * @jest-environment ./jest-config/environments/time-zone.js
 * @jest-environment-options {"timeZone": "America/Los_Angeles"}
 */
import { point } from '@turf/turf';

import { buildEventLabelDateExpression, buildEventTypeValueMap, normalizeTileEventFeature } from './event-vector-tiles';

const HOUR_MS = 60 * 60 * 1000;
const dayStops = (expression) => {
  const stops = expression.slice(3, -2);
  return Array.from({ length: stops.length / 2 }, (_, i) => [stops[2 * i], stops[2 * i + 1]]);
};

describe('utils - Event vector tiles in America/Los_Angeles', () => {
  test('normalizeTileEventFeature uses the local day, not the UTC text in the tile', () => {
    const { properties } = normalizeTileEventFeature(
      point([0, 0], {
        id: 'a',
        event_type_value: 'fire',
        event_time_iso: '2026-12-04T03:00:00.000Z',
        event_time_display: 'Dec 04, 03:00 UTC',
      }),
      buildEventTypeValueMap([{ value: 'fire', display: 'Fire' }])
    );

    expect(properties.display_title).toBe('Fire\n03 Dec 26');
  });

  test('buildEventLabelDateExpression labels an evening event with the local day', () => {
    const expression = buildEventLabelDateExpression({
      lower: '2026-12-01T00:00:00-08:00',
      upper: '2026-12-05T00:00:00-08:00',
    });
    const eventTimeMs = Date.parse('2026-12-04T03:00:00.000Z');
    const [, label] = dayStops(expression).filter(([stop]) => stop <= eventTimeMs).pop();

    expect(label).toBe('03 Dec 26');
  });

  test('buildEventLabelDateExpression puts each stop at local midnight across a daylight-saving change', () => {
    const expression = buildEventLabelDateExpression({
      lower: '2026-03-07T12:00:00-08:00',
      upper: '2026-03-09T12:00:00-07:00',
    });
    const stops = dayStops(expression);

    expect(stops).toEqual([
      [Date.parse('2026-03-07T00:00:00-08:00'), '07 Mar 26'],
      [Date.parse('2026-03-08T00:00:00-08:00'), '08 Mar 26'],
      [Date.parse('2026-03-09T00:00:00-07:00'), '09 Mar 26'],
    ]);
    expect(stops[2][0] - stops[1][0]).toBe(23 * HOUR_MS);
  });
});
