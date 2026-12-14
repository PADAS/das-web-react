import { Provider } from 'react-redux';

import { mockStore } from '../../__test-helpers/MockStore';
import { renderHook } from '../../test-utils';

import useChoiceListSubject from './';

const SUBJECT_ID = '048fdcef-f599-4205-8b44-1536d46645aa';

describe('useChoiceListSubject', () => {
  let subjectStore;

  beforeEach(() => {
    subjectStore = {};
  });

  const renderUseChoiceListSubject = (value) => renderHook(() => useChoiceListSubject(value), {
    wrapper: ({ children }) => <Provider store={mockStore({ data: { subjectStore } })}>{children}</Provider>,
  });

  test('returns the stored subject a choice is the id of', () => {
    subjectStore = { [SUBJECT_ID]: { id: SUBJECT_ID, name: 'Ranger 1' } };

    expect(renderUseChoiceListSubject(SUBJECT_ID).result.current).toBe(subjectStore[SUBJECT_ID]);
  });

  test('returns a subject by its id alone when it is not stored', () => {
    expect(renderUseChoiceListSubject(SUBJECT_ID).result.current).toEqual({ id: SUBJECT_ID });
  });

  test('returns null for a choice that is not an id', () => {
    expect(renderUseChoiceListSubject('Ranger 1').result.current).toBeNull();
    expect(renderUseChoiceListSubject(undefined).result.current).toBeNull();
  });
});
