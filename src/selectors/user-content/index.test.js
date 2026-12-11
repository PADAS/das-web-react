import { selectUploadStatesByIds, selectUploadStatusesByIds } from './';

describe('Selectors - User content', () => {
  const state = {
    data: {
      userContent: {
        'upload-id-1': { status: 'uploading', progress: 50 },
        'upload-id-2': { status: 'done' },
        'upload-id-3': { status: 'error', message: 'Network failure' },
      },
    },
  };

  describe('selectUploadStatesByIds', () => {
    test('returns the upload states by ids', () => {
      expect(selectUploadStatesByIds(state, ['upload-id-1', 'upload-id-2'])).toEqual({
        'upload-id-1': { status: 'uploading', progress: 50 },
        'upload-id-2': { status: 'done' },
      });
    });

    test('omits ids not present in userContent', () => {
      expect(selectUploadStatesByIds(state, ['upload-id-1', 'non-existent-id'])).toEqual({
        'upload-id-1': { status: 'uploading', progress: 50 },
      });
    });

    test('returns an empty object when given an empty ids array', () => {
      expect(selectUploadStatesByIds(state, [])).toEqual({});
    });
  });

  describe('selectUploadStatusesByIds', () => {
    test('returns the upload statuses by ids', () => {
      expect(selectUploadStatusesByIds(state, ['upload-id-1', 'upload-id-3'])).toEqual({
        'upload-id-1': 'uploading',
        'upload-id-3': 'error',
      });
    });

    test('returns the same object when only the progress of an upload changes', () => {
      const uploadIds = ['upload-id-1', 'upload-id-2'];
      const progressedState = {
        data: { userContent: { ...state.data.userContent, 'upload-id-1': { status: 'uploading', progress: 75 } } },
      };

      expect(selectUploadStatusesByIds(progressedState, uploadIds)).toBe(selectUploadStatusesByIds(state, uploadIds));
    });
  });
});
