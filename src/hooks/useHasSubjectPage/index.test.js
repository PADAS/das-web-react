import { Provider } from 'react-redux';

import { mockStore } from '../../__test-helpers/MockStore';
import { PREVIEW_FEATURES, SUBJECT_FEATURE_CONTENT_TYPE, SYSTEM_CONFIG_FLAGS } from '../../constants';
import { renderHook } from '../../test-utils';

import useHasSubjectPage from './';

describe('useHasSubjectPage', () => {
  let store;
  let subject;

  beforeEach(() => {
    store = {
      view: {
        systemConfig: {
          [SYSTEM_CONFIG_FLAGS.SUBJECTS]: true,
          previewFeatures: { [PREVIEW_FEATURES.SUBJECT_SCHEMAS]: true },
        },
      },
    };
    subject = { id: 'subject-id', name: 'Ranger 1', subject_subtype: 'ranger' };
  });

  const renderUseHasSubjectPage = () => renderHook(() => useHasSubjectPage(subject), {
    wrapper: ({ children }) => <Provider store={mockStore(store)}>{children}</Provider>,
  });

  test('tells a subject has a page', () => {
    const { result } = renderUseHasSubjectPage();

    expect(result.current).toBe(true);
  });

  test('tells a subject that names its content type has a page', () => {
    subject.content_type = SUBJECT_FEATURE_CONTENT_TYPE;
    const { result } = renderUseHasSubjectPage();

    expect(result.current).toBe(true);
  });

  test('tells nothing has a page while the site has no subjects', () => {
    store.view.systemConfig[SYSTEM_CONFIG_FLAGS.SUBJECTS] = false;
    const { result } = renderUseHasSubjectPage();

    expect(result.current).toBe(false);
  });

  test('tells nothing has a page while the subject schemas preview feature is off', () => {
    store.view.systemConfig.previewFeatures[PREVIEW_FEATURES.SUBJECT_SCHEMAS] = false;
    const { result } = renderUseHasSubjectPage();

    expect(result.current).toBe(false);
  });

  test('tells gear has no page', () => {
    subject.subject_subtype = 'ropeless_buoy_gearset';
    const { result } = renderUseHasSubjectPage();

    expect(result.current).toBe(false);
  });

  test('tells a user, such as a reporter, has no page', () => {
    subject.content_type = 'accounts.user';
    const { result } = renderUseHasSubjectPage();

    expect(result.current).toBe(false);
  });

  test('tells nothing has a page without a subject', () => {
    subject = null;
    const { result } = renderUseHasSubjectPage();

    expect(result.current).toBe(false);
  });
});
