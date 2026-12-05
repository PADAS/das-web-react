import { booleanPointInPolygon, point, polygon } from '@turf/turf';
import i18next from 'i18next';

import '../i18nForTests';

import {
  buildEventIconLayout,
  buildEventLabelDateExpression,
  buildEventTimeSliderFadeColor,
  buildEventTimeSliderHideFilter,
  buildEventTypeValueMap,
  interiorPointOnSurface,
  isFeatureVisibleAtVirtualDate,
  normalizeTileEventFeature,
  resolveEventTimeSliderParameters,
  EVENT_LABEL_DATE_MAX_STOPS,
  TIME_SLIDER_DEFAULT_LABEL_COLOR,
} from './event-vector-tiles';
import { COLOR_TOKENS } from './colors';
import { formatEventSymbolDate, setDisplayTimeZone } from './datetime';
import { addTitleWithDateToGeoJson } from './map';
import { MAP_ICON_SCALE } from '../constants';

const HOUR_MS = 60 * 60 * 1000;

describe('utils - Event vector tiles', () => {
  describe('buildEventIconLayout', () => {
    // Sentinel that records the size args, so the assertions verify the shared ramp without
    // re-implementing the generic-test expression.
    const ifIsGeneric = (generic, nonGeneric) => ({ generic, nonGeneric });

    test('builds icon-image from the injected icon-id expression (+ priority/width/height suffix)', () => {
      const layout = buildEventIconLayout({ iconIdExpression: ['get', 'icon_id'], ifIsGeneric });

      expect(layout['icon-image']).toEqual([
        'concat',
        'event-icon|',
        ['get', 'icon_id'],
        '|',
        ['get', 'priority'],
        ['case', ['has', 'width'], ['concat', '|', ['get', 'width']], ''],
        ['case', ['has', 'height'], ['concat', '|', ['get', 'height']], ''],
      ]);
    });

    test('builds the shared icon-size ramp, wrapping each size in the injected generic test', () => {
      const layout = buildEventIconLayout({ iconIdExpression: ['get', 'icon_id'], ifIsGeneric });

      expect(layout['icon-size']).toEqual([
        'interpolate', ['exponential', 0.5], ['zoom'],
        0, { generic: 0.125 / MAP_ICON_SCALE, nonGeneric: 0.25 / MAP_ICON_SCALE },
        12, { generic: 0.5 / MAP_ICON_SCALE, nonGeneric: 1 / MAP_ICON_SCALE },
      ]);
    });

    test('sets the shared marker boilerplate (overlap + empty text)', () => {
      const layout = buildEventIconLayout({ iconIdExpression: ['get', 'icon_id'], ifIsGeneric });

      expect(layout).toMatchObject({
        'icon-allow-overlap': true,
        'text-allow-overlap': true,
        'text-field': '',
        'text-size': 0,
      });
    });
  });

  describe('resolveEventTimeSliderParameters', () => {
    const dateRange = { lower: '2026-06-01T00:00:00.000Z', upper: '2026-06-25T00:00:00.000Z' };

    test('returns inactive when the slider is off', () => {
      expect(resolveEventTimeSliderParameters({ active: false, virtualDate: null }, dateRange))
        .toEqual({ active: false });
    });

    test('falls back to now when active without a virtual date (parity with the flag-OFF path)', () => {
      const parameters = resolveEventTimeSliderParameters({ active: true, virtualDate: null }, dateRange);

      expect(parameters.active).toBe(true);
      expect(typeof parameters.virtualDateMs).toBe('number');
      expect(typeof parameters.virtualDateIso).toBe('string');
    });

    test('returns the normalized iso/ms and the filter-range length when active', () => {
      const parameters = resolveEventTimeSliderParameters(
        { active: true, virtualDate: '2026-06-20T00:00:00.000Z' },
        dateRange
      );

      expect(parameters).toEqual({
        active: true,
        virtualDateIso: '2026-06-20T00:00:00.000Z',
        virtualDateMs: new Date('2026-06-20T00:00:00.000Z').getTime(),
        totalRangeDistance: new Date(dateRange.upper) - new Date(dateRange.lower),
      });
    });
  });

  describe('buildEventTimeSliderHideFilter', () => {
    test('returns null when inactive', () => {
      expect(buildEventTimeSliderHideFilter(false)).toBeNull();
    });

    test('keeps events at or before the virtual date when active', () => {
      expect(buildEventTimeSliderHideFilter(true, '2026-06-20T00:00:00.000Z')).toEqual(
        ['<=', ['coalesce', ['get', 'event_time_iso'], ''], '2026-06-20T00:00:00.000Z']
      );
    });
  });

  describe('buildEventTypeValueMap', () => {
    test('indexes event types by value and tolerates a missing list', () => {
      const map = buildEventTypeValueMap([
        { value: 'fire', icon_id: 'fire-icon', display: 'Fire' },
        { icon_id: 'no-value' },
      ]);

      expect(map.get('fire')).toEqual({ value: 'fire', icon_id: 'fire-icon', display: 'Fire' });
      expect(map.size).toBe(1);
      expect(buildEventTypeValueMap(undefined).size).toBe(0);
    });
  });

  describe('normalizeTileEventFeature', () => {
    const valueMap = buildEventTypeValueMap([{ value: 'fire', icon_id: 'fire-icon', display: 'Fire' }]);

    test('keys on `id` by default (point events)', () => {
      const feature = point([0, 0], { id: 'point-id', event_id: 'should-be-ignored', event_type_value: 'fire' });

      expect(normalizeTileEventFeature(feature, valueMap).properties.id).toBe('point-id');
    });

    test('keys on `event_id` when idField is event_id (polygon centroids/geometries)', () => {
      // On the centroid layer `id` is the EventGeometry id; the normalized feature must carry the
      // real event id so clustering/click/exclusion treat it like the underlying event.
      const feature = point([0, 0], { id: 'geometry-id', event_id: 'evt-id', event_type_value: 'fire' });

      expect(normalizeTileEventFeature(feature, valueMap, { idField: 'event_id' }).properties.id).toBe('evt-id');
    });

    test('resolves icon_id/display_title/event_type/updated_at from tile fields', () => {
      const feature = point([0, 0], {
        id: 'a',
        event_type_value: 'fire',
        priority: 200,
        title: 'Burn',
        event_time_display: 'Jun 10, 00:00 UTC',
        event_time_iso: '2026-06-10T00:00:00.000Z',
        updated_at_iso: '2026-06-10T00:00:00.000Z',
      });

      const { properties } = normalizeTileEventFeature(feature, valueMap);

      expect(properties.icon_id).toBe('fire-icon');
      expect(properties.display_title).toBe('Burn\n10 Jun 26');
      expect(properties.event_type).toBe('fire');
      expect(properties.updated_at).toBe('2026-06-10T00:00:00.000Z');
    });

    test('uses the type display when there is no title, generic icon when type is unknown', () => {
      const titled = normalizeTileEventFeature(
        point([0, 0], { id: 'a', event_type_value: 'fire' }),
        valueMap
      );
      expect(titled.properties.display_title).toBe('Fire');

      const unknown = normalizeTileEventFeature(
        point([0, 0], { id: 'b', event_type_value: 'mystery' }),
        valueMap
      );
      expect(unknown.properties.icon_id).toBe('generic');
    });

    test('does not prepend a blank line to display_title when there is no title or type display', () => {
      const { properties } = normalizeTileEventFeature(
        point([0, 0], { id: 'a', event_type_value: 'mystery', event_time_iso: '2026-06-10T00:00:00.000Z' }),
        valueMap
      );

      expect(properties.display_title).toBe('10 Jun 26');
    });

    test('adds no date line when event_time_iso is missing or not a valid date', () => {
      ['not-a-date', '', undefined].forEach((eventTimeIso) => {
        const { properties } = normalizeTileEventFeature(
          point([0, 0], { id: 'a', event_type_value: 'fire', event_time_iso: eventTimeIso, event_time_display: 'x' }),
          valueMap
        );

        expect(properties.display_title).toBe('Fire');
      });
    });

    test('display_title matches the label of the same event with tiles off', () => {
      const eventTime = '2026-06-10T18:45:00.000Z';
      const tileFeature = normalizeTileEventFeature(
        point([0, 0], { id: 'a', event_type_value: 'fire', title: 'Burn', event_time_iso: eventTime }),
        valueMap
      );
      const nonTileFeature = addTitleWithDateToGeoJson(point([0, 0], { time: eventTime }), 'Burn');

      expect(tileFeature.properties.display_title).toBe(nonTileFeature.properties.display_title);
    });

    test('display_title is just the title when there is no timestamp', () => {
      const { properties } = normalizeTileEventFeature(
        point([0, 0], { id: 'a', event_type_value: 'fire' }),
        valueMap
      );

      expect(properties.display_title).toBe('Fire');
    });

    test('captures geometry exposed as a getter (querySourceFeatures returns Mapbox Feature objects)', () => {
      const geometry = { type: 'Point', coordinates: [1, 2] };
      const mapboxLikeFeature = {
        type: 'Feature',
        properties: { id: 'a', event_type_value: 'fire', priority: 200 },
        get geometry() { return geometry; },
      };

      const normalized = normalizeTileEventFeature(mapboxLikeFeature, valueMap);

      expect(normalized.geometry).toEqual(geometry);
      expect(Object.prototype.hasOwnProperty.call(normalized, 'geometry')).toBe(true);
    });
  });

  describe('interiorPointOnSurface', () => {
    test('returns the centre for a convex polygon (matches centerOfMass there)', () => {
      const square = polygon([[[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]]);

      expect(interiorPointOnSurface(square).geometry.coordinates).toEqual([0.5, 0.5]);
    });

    test('returns a point INSIDE a concave (U-shaped) polygon, unlike centerOfMass', () => {
      // centerOfMass lands in the notch (outside); the interior point must be inside an arm.
      const u = polygon([[[0, 0], [3, 0], [3, 3], [2, 3], [2, 1], [1, 1], [1, 3], [0, 3], [0, 0]]]);

      const result = interiorPointOnSurface(u);
      expect(booleanPointInPolygon(result, u)).toBe(true);
    });

    test('returns a point INSIDE the ring of a donut polygon (not in the hole)', () => {
      const donut = polygon([
        [[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]],
        [[1, 1], [3, 1], [3, 3], [1, 3], [1, 1]],
      ]);

      const result = interiorPointOnSurface(donut);
      expect(booleanPointInPolygon(result, donut)).toBe(true);
    });

    test('accepts a bare geometry as well as a Feature', () => {
      const geometry = { type: 'Polygon', coordinates: [[[0, 0], [0, 2], [2, 2], [2, 0], [0, 0]]] };

      expect(interiorPointOnSurface(geometry).geometry.coordinates).toEqual([1, 1]);
    });

    test('falls back to the first vertex for a degenerate (zero-area) ring', () => {
      const degenerate = { type: 'Polygon', coordinates: [[[5, 7], [5, 7], [5, 7]]] };

      expect(interiorPointOnSurface(degenerate).geometry.coordinates).toEqual([5, 7]);
    });

    test('returns null (not a [0,0] anchor) for missing/empty geometry', () => {
      expect(interiorPointOnSurface(undefined)).toBeNull();
      expect(interiorPointOnSurface({ type: 'Polygon', coordinates: [] })).toBeNull();
      expect(interiorPointOnSurface({ geometry: { type: 'Polygon', coordinates: [[]] } })).toBeNull();
    });

    test('returns null for a non-Polygon geometry (e.g. MultiPolygon) rather than misreading it', () => {
      const multi = { type: 'MultiPolygon', coordinates: [[[[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]]] };

      expect(interiorPointOnSurface(multi)).toBeNull();
    });
  });

  describe('isFeatureVisibleAtVirtualDate', () => {
    const feature = (event_time_iso) => point([0, 0], { event_time_iso });

    test('keeps everything when the slider is inactive', () => {
      expect(isFeatureVisibleAtVirtualDate(feature('2030-01-01T00:00:00.000Z'), { active: false })).toBe(true);
    });

    test('hides events after the virtual date and keeps timeless events', () => {
      const params = { active: true, virtualDateIso: '2026-06-10T00:00:00.000Z' };
      expect(isFeatureVisibleAtVirtualDate(feature('2026-06-05T00:00:00.000Z'), params)).toBe(true);
      expect(isFeatureVisibleAtVirtualDate(feature('2026-06-30T00:00:00.000Z'), params)).toBe(false);
      expect(isFeatureVisibleAtVirtualDate(feature(undefined), params)).toBe(true);
    });
  });

  describe('buildEventTimeSliderFadeColor', () => {
    test('returns the default label color when inactive', () => {
      expect(buildEventTimeSliderFadeColor(false)).toBe(TIME_SLIDER_DEFAULT_LABEL_COLOR);
    });

    test('returns the default label color when the range length is zero', () => {
      expect(buildEventTimeSliderFadeColor(true, 0, 1000))
        .toBe(TIME_SLIDER_DEFAULT_LABEL_COLOR);
    });

    test('interpolates on the event age when active, guarding features without event_time_ms', () => {
      expect(buildEventTimeSliderFadeColor(true, 10000, 5000)).toEqual([
        'case',
        ['has', 'event_time_ms'],
        [
          'interpolate',
          ['linear'],
          ['/', ['abs', ['-', 5000, ['get', 'event_time_ms']]], 10000],
          0, COLOR_TOKENS['yellow-4'],
          0.3, TIME_SLIDER_DEFAULT_LABEL_COLOR,
        ],
        TIME_SLIDER_DEFAULT_LABEL_COLOR,
      ]);
    });
  });

  describe('buildEventLabelDateExpression', () => {
    const dayStops = (expression) => {
      const stops = expression.slice(3, -2);
      return Array.from({ length: stops.length / 2 }, (_, i) => [stops[2 * i], stops[2 * i + 1]]);
    };

    test('steps on event_time_ms with one stop per local day and blank outside the range', () => {
      const expression = buildEventLabelDateExpression({
        lower: '2026-06-10T10:00:00.000Z',
        upper: '2026-06-12T05:00:00.000Z',
      });

      expect(expression.slice(0, 3)).toEqual(['step', ['get', 'event_time_ms'], '']);
      expect(dayStops(expression)).toEqual([
        [Date.parse('2026-06-10T00:00:00.000Z'), '10 Jun 26'],
        [Date.parse('2026-06-11T00:00:00.000Z'), '11 Jun 26'],
        [Date.parse('2026-06-12T00:00:00.000Z'), '12 Jun 26'],
      ]);
      expect(expression.slice(-2)).toEqual([Date.parse('2026-06-13T00:00:00.000Z'), '']);
    });

    test('with no upper, covers future events up to 366 days after now', () => {
      const now = new Date('2026-06-20T08:00:00.000Z');
      const expression = buildEventLabelDateExpression({ lower: '2026-06-19T00:00:00.000Z', upper: null }, now);
      const stops = dayStops(expression);

      expect(stops[0]).toEqual([Date.parse('2026-06-19T00:00:00.000Z'), '19 Jun 26']);
      expect(stops[stops.length - 1]).toEqual([Date.parse('2027-06-21T00:00:00.000Z'), '21 Jun 27']);
    });

    test('with no upper and a start after now, covers 366 days from the start', () => {
      const now = new Date('2026-12-03T08:00:00.000Z');
      const expression = buildEventLabelDateExpression({ lower: '2028-01-01T00:00:00.000Z', upper: null }, now);
      const stops = dayStops(expression);

      expect(stops[0]).toEqual([Date.parse('2028-01-01T00:00:00.000Z'), '01 Jan 28']);
      expect(stops[stops.length - 1]).toEqual([Date.parse('2029-01-01T00:00:00.000Z'), '01 Jan 29']);
    });

    test('returns an empty string when lower is missing, invalid or after the end', () => {
      expect(buildEventLabelDateExpression({ lower: null, upper: '2026-06-12T00:00:00.000Z' })).toBe('');
      expect(buildEventLabelDateExpression({ lower: 'nope', upper: '2026-06-12T00:00:00.000Z' })).toBe('');
      expect(buildEventLabelDateExpression({
        lower: '2026-06-13T00:00:00.000Z', upper: '2026-06-12T00:00:00.000Z',
      })).toBe('');
      expect(buildEventLabelDateExpression({ lower: '2026-06-10T00:00:00.000Z', upper: 'nope' })).toBe('');
    });

    test('keeps the most recent days at the cap and warns once', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const upper = '2026-06-20T00:00:00.000Z';

      const expression = buildEventLabelDateExpression({ lower: '2010-01-01T00:00:00.000Z', upper });
      const stops = dayStops(expression);

      expect(stops).toHaveLength(EVENT_LABEL_DATE_MAX_STOPS);
      expect(stops[stops.length - 1]).toEqual([Date.parse(upper), '20 Jun 26']);
      expect(warn).toHaveBeenCalledTimes(1);
    });

    test('walks only the capped days for a range of thousands of years', () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});

      const expression = buildEventLabelDateExpression({
        lower: '2000-01-01T00:00:00.000Z',
        upper: '+200000-01-01T00:00:00.000Z',
      });

      expect(dayStops(expression)).toHaveLength(EVENT_LABEL_DATE_MAX_STOPS);
    });

    test('uses the current language for month names, as the label with tiles off does', async () => {
      await i18next.changeLanguage('es');
      try {
        const day = '2026-12-03T00:00:00.000Z';
        const expression = buildEventLabelDateExpression({ lower: day, upper: day });
        const nonTileFeature = addTitleWithDateToGeoJson(point([0, 0], { time: day }), 'Burn');

        expect(dayStops(expression)).toEqual([[Date.parse(day), '03 dic 26']]);
        expect(nonTileFeature.properties.display_title).toBe('Burn\n03 dic 26');
      } finally {
        await i18next.changeLanguage('en-US');
      }
    });

    describe('with a display time zone', () => {
      afterEach(() => {
        setDisplayTimeZone(null);
      });

      test('steps at midnight in the display time zone', () => {
        setDisplayTimeZone('America/Los_Angeles');

        const expression = buildEventLabelDateExpression({
          lower: '2026-06-10T10:00:00.000Z',
          upper: '2026-06-12T05:00:00.000Z',
        });

        expect(dayStops(expression)).toEqual([
          [Date.parse('2026-06-10T07:00:00.000Z'), '10 Jun 26'],
          [Date.parse('2026-06-11T07:00:00.000Z'), '11 Jun 26'],
        ]);
        expect(expression.slice(-2)).toEqual([Date.parse('2026-06-12T07:00:00.000Z'), '']);
      });

      test('labels every hour with its day across a midnight clock change in the display time zone', () => {
        setDisplayTimeZone('America/Santiago');

        const expression = buildEventLabelDateExpression({
          lower: '2026-09-03T12:00:00.000Z',
          upper: '2026-09-10T12:00:00.000Z',
        });
        const startMs = Date.parse('2026-09-04T12:00:00.000Z');

        for (let hour = 0; hour < 24 * 5; hour += 1) {
          const eventTimeMs = startMs + hour * HOUR_MS + HOUR_MS / 2;
          const label = dayStops(expression).findLast(([dayStartMs]) => dayStartMs <= eventTimeMs)[1];

          expect(label).toBe(formatEventSymbolDate(new Date(eventTimeMs)));
        }
      });
    });
  });
});
