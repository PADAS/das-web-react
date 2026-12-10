import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';

import {
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createToolContextMock,
} from '../../__test-helpers/atlasTools';
import { ATLAS_TOOL_NAMES, STATUS_META_KEY, TOOL_STATUSES } from '../utils/constants';
import { PATROLS_API_URL } from '../../ducks/patrols';
import { scheduledPatrol } from '../../__test-helpers/fixtures/patrols';

import HANDLERS_BY_TOOL_NAME from './';

const EVENT_ID = 'd45cb504-4612-41fe-9ea5-f1b423ac3ba4';

const PARAMS_BY_TOOL_NAME = {
  'filter-events': { text: 'snare' },
  'filter-patrols': { text: 'north' },
  'open-event': { id: EVENT_ID },
  'open-patrol': { id: scheduledPatrol.id },
  'search-map-layers': { text: 'fence' },
  'set-events-heatmap': { on: true },
  'set-subjects-visibility': { hide: [ATLAS_SUBJECT_ID] },
};

const MAP_MISSING_TEXT = 'the map is not available, so it did not move';

const server = setupServer(
  http.get(`${PATROLS_API_URL}:id`, () => HttpResponse.json({ data: scheduledPatrol }))
);

describe('AtlasTools - handlers', () => {
  let warn;
  beforeAll(() => server.listen());

  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
    server.resetHandlers();
  });

  afterAll(() => server.close());

  const runWithoutMap = (name) => {
    const state = createAtlasToolsState({
      data: {
        eventStore: {
          [EVENT_ID]: {
            event_details: {},
            files: [],
            geojson: { geometry: { coordinates: [36.8, -1.3], type: 'Point' }, type: 'Feature' },
            id: EVENT_ID,
            is_collection: false,
            notes: [],
            updates: [],
          },
        },
        subjectStore: { [ATLAS_SUBJECT_ID]: createAtlasSubject() },
      },
    });
    const toolContextMock = createToolContextMock(state, { environment: { map: null } });

    return HANDLERS_BY_TOOL_NAME[name].handler(PARAMS_BY_TOOL_NAME[name], toolContextMock.context);
  };

  const toolNamesNotNeedingMap = Object.keys(HANDLERS_BY_TOOL_NAME)
    .filter((name) => !HANDLERS_BY_TOOL_NAME[name].needsMap);

  test('has a handler for every tool of the contract, and nothing else, saying whether it needs the map', () => {
    expect(Object.keys(HANDLERS_BY_TOOL_NAME).sort()).toEqual([...ATLAS_TOOL_NAMES].sort());
    Object.values(HANDLERS_BY_TOOL_NAME).forEach((tool) => {
      expect(tool.handler).toEqual(expect.any(Function));
      expect(tool.needsMap).toEqual(expect.any(Boolean));
    });
  });

  test.each(toolNamesNotNeedingMap)('runs %s without the map', async (name) => {
    expect(PARAMS_BY_TOOL_NAME).toHaveProperty([name]);

    const result = await runWithoutMap(name);

    expect(result._meta[STATUS_META_KEY]).toBe(TOOL_STATUSES.APPLIED);
  });

  test('opens an event without the map, saying it did not move', async () => {
    const result = await runWithoutMap('open-event');

    expect(result.content[0].text).toBe(`Opened event ${EVENT_ID}; ${MAP_MISSING_TEXT}.`);
  });

  test('opens a patrol without the map, saying it did not move', async () => {
    const result = await runWithoutMap('open-patrol');

    expect(result.content[0].text).toMatch(`Opened patrol ${scheduledPatrol.id} and `);
    expect(result.content[0].text).toMatch(`; ${MAP_MISSING_TEXT}.`);
  });
});
