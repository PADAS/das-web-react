import {
  ATLAS_OTHER_SUBJECT_ID,
  ATLAS_SUBJECT_ID,
  createAtlasSubject,
  createAtlasToolsState,
  createToolContextMock,
} from '../../../__test-helpers/atlasTools';
import { fetchSubject } from '../../../ducks/subjects';

import loadSubjects from './';

jest.mock('../../../ducks/subjects', () => ({
  ...jest.requireActual('../../../ducks/subjects'),
  fetchSubject: jest.fn(),
}));

describe('AtlasTools - utils - loadSubjects', () => {
  let fetchedSubjects;
  beforeEach(() => {
    fetchedSubjects = {};
    fetchSubject.mockImplementation((id) => async () => {
      if (!fetchedSubjects[id]) throw new Error('Not found');

      return fetchedSubjects[id];
    });
  });

  const createContext = (subjectStore) => createToolContextMock(
    createAtlasToolsState({ data: { subjectStore } })
  ).context;

  test('takes a subject the map holds from the store', async () => {
    const subject = createAtlasSubject();

    const result = await loadSubjects(createContext({ [ATLAS_SUBJECT_ID]: subject }), [ATLAS_SUBJECT_ID]);

    expect(result).toEqual({ leftOutReasons: [], subjects: [subject] });
    expect(fetchSubject).not.toHaveBeenCalled();
  });

  test('fetches a subject the map does not hold', async () => {
    fetchedSubjects[ATLAS_SUBJECT_ID] = createAtlasSubject();

    const result = await loadSubjects(createContext({}), [ATLAS_SUBJECT_ID]);

    expect(result.subjects).toEqual([fetchedSubjects[ATLAS_SUBJECT_ID]]);
  });

  test('leaves out a subject that could not be loaded', async () => {
    const result = await loadSubjects(createContext({}), [ATLAS_SUBJECT_ID]);

    expect(result).toEqual({ leftOutReasons: [`subject ${ATLAS_SUBJECT_ID} could not be loaded`], subjects: [] });
  });

  test('leaves out fishing gear', async () => {
    const gear = createAtlasSubject({ subject_subtype: 'ropeless_buoy_gearset' });

    const result = await loadSubjects(createContext({ [ATLAS_SUBJECT_ID]: gear }), [ATLAS_SUBJECT_ID]);

    expect(result.leftOutReasons).toEqual([`subject ${ATLAS_SUBJECT_ID} is fishing gear, shown in the Gear tab`]);
  });

  test('leaves out static sensors and subjects without tracks only when a track is needed', async () => {
    const sensor = createAtlasSubject({ is_static: true });
    const trackless = createAtlasSubject({ id: ATLAS_OTHER_SUBJECT_ID, tracks_available: false });
    const context = createContext({ [ATLAS_OTHER_SUBJECT_ID]: trackless, [ATLAS_SUBJECT_ID]: sensor });

    const withTrack = await loadSubjects(context, [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID], { needsTrack: true });
    const withoutTrack = await loadSubjects(context, [ATLAS_SUBJECT_ID, ATLAS_OTHER_SUBJECT_ID]);

    expect(withTrack.leftOutReasons).toEqual([
      `subject ${ATLAS_SUBJECT_ID} has no track to show`,
      `subject ${ATLAS_OTHER_SUBJECT_ID} has no track to show`,
    ]);
    expect(withoutTrack.subjects).toEqual([sensor, trackless]);
  });

  test('fetches no more than ten subjects at once, keeping their order', async () => {
    const ids = Array.from({ length: 25 }, (_, index) => `subject-${index}`);
    ids.forEach((id) => {
      fetchedSubjects[id] = createAtlasSubject({ id });
    });
    let fetchesInFlight = 0, maxFetchesInFlight = 0;
    fetchSubject.mockImplementation((id) => async () => {
      fetchesInFlight += 1;
      maxFetchesInFlight = Math.max(maxFetchesInFlight, fetchesInFlight);
      await new Promise((resolve) => setTimeout(resolve, 1));
      fetchesInFlight -= 1;

      return fetchedSubjects[id];
    });

    const result = await loadSubjects(createContext({}), ids);

    expect(maxFetchesInFlight).toBe(10);
    expect(result.subjects.map((subject) => subject.id)).toEqual(ids);
  });
});
