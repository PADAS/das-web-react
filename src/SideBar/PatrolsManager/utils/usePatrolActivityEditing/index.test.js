import { Provider } from 'react-redux';

import { ABORT_CONTROLLERS, REMOVE_UPLOAD, uploadFile } from '../../../../ducks/user-content';
import { act, renderHook } from '../../../../test-utils';
import { mockStore } from '../../../../__test-helpers/MockStore';

import usePatrolActivityEditing from './';

jest.mock('../../../../ducks/user-content', () => ({
  ...jest.requireActual('../../../../ducks/user-content'),
  uploadFile: jest.fn(),
}));

describe('SideBar - PatrolsManager - utils - usePatrolActivityEditing', () => {
  const EXISTING_NOTE = { id: 'note-1', text: 'A saved note' };

  let patrol, state, store, tracker;
  beforeEach(() => {
    patrol = { files: [], id: 'patrol-1', notes: [EXISTING_NOTE] };
    state = { data: { userContent: {} } };
    store = mockStore(() => state);
    tracker = { track: jest.fn() };

    uploadFile.mockImplementation((file) => () => `upload-${file.name}`);
  });

  afterEach(() => {
    ABORT_CONTROLLERS.clear();
  });

  const renderActivityEditing = (patrolOverride) => renderHook(
    () => usePatrolActivityEditing(patrolOverride ?? patrol, tracker),
    { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> }
  );

  const setUploadStates = (uploadStatesById) => act(() => {
    state = { data: { userContent: { ...state.data.userContent, ...uploadStatesById } } };
    store.dispatch({ type: 'TEST_UPLOAD_STATES_CHANGED' });
  });

  test('holds what it returns stable while nothing the caller staged has changed', () => {
    const { rerender, result } = renderActivityEditing();

    const firstResult = result.current;
    rerender();

    expect(result.current).toBe(firstResult);
  });

  test('returns a new value once the caller stages something', () => {
    const { result } = renderActivityEditing();

    const firstResult = result.current;
    act(() => result.current.onAddNote());

    expect(result.current).not.toBe(firstResult);
  });

  test('lists the notes of the patrol', () => {
    const { result } = renderActivityEditing();

    expect(result.current.editedNotes).toEqual([{ ...EXISTING_NOTE, isUnsaved: false, originalText: 'A saved note' }]);
  });

  test('tolerates a patrol that carries no notes or files', () => {
    const { result } = renderActivityEditing({ id: 'patrol-1' });

    expect(result.current.editedNotes).toEqual([]);
    expect(result.current.patrolAttachments).toEqual([]);
  });

  test('has nothing staged to begin with', () => {
    const { result } = renderActivityEditing();

    expect(result.current.hasStagedChanges).toBe(false);
    expect(result.current.notesUpdate).toBeNull();
  });

  test('stages a new note, which does not count as a change until it has text', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddNote());

    expect(result.current.newNotes).toHaveLength(1);
    expect(result.current.hasStagedChanges).toBe(false);
    expect(result.current.isAddNoteDisabled).toBe(true);
  });

  test('adds a written new note to the notes update', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddNote());
    act(() => result.current.onChangeNote(result.current.newNotes[0], { target: { value: 'A new note' } }));

    expect(result.current.hasStagedChanges).toBe(true);
    expect(result.current.notesUpdate).toEqual([EXISTING_NOTE, { text: 'A new note' }]);
  });

  test('marks a new note as written once it is done', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddNote());
    act(() => result.current.onChangeNote(result.current.newNotes[0], { target: { value: 'A new note' } }));
    act(() => result.current.onDoneNote(result.current.newNotes[0]));

    expect(result.current.isAddNoteDisabled).toBe(false);
  });

  test('drops a new note', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddNote());
    act(() => result.current.onDeleteNote(result.current.newNotes[0]));

    expect(result.current.newNotes).toEqual([]);
  });

  test('edits an existing note and puts the edition in the notes update', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onChangeNote(result.current.editedNotes[0], { target: { value: 'An edited note' } }));

    expect(result.current.editedNotes[0].isUnsaved).toBe(true);
    expect(result.current.notesUpdate).toEqual([{ ...EXISTING_NOTE, text: 'An edited note' }]);
  });

  test('gives an edited existing note its saved text back when the edition is cancelled', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onChangeNote(result.current.editedNotes[0], { target: { value: 'An edited note' } }));
    act(() => result.current.onCancelNote(result.current.editedNotes[0]));

    expect(result.current.editedNotes[0].text).toBe('A saved note');
    expect(result.current.notesUpdate).toBeNull();
  });

  test('stages the attachments it is given', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddAttachments([new File([''], 'photo.png')]));

    expect(result.current.newAttachments.map((newAttachment) => newAttachment.file.name)).toEqual(['photo.png']);
    expect(result.current.hasStagedChanges).toBe(true);
  });

  test('drops a staged attachment', () => {
    const file = new File([''], 'photo.png');
    const { result } = renderActivityEditing();

    act(() => result.current.onAddAttachments([file]));
    act(() => result.current.onDeleteAttachment(file));

    expect(result.current.newAttachments).toEqual([]);
  });

  test('starts the upload of each attachment when it is staged', () => {
    const file = new File([''], 'photo.png');
    const { result } = renderActivityEditing();

    act(() => result.current.onAddAttachments([file]));

    expect(uploadFile).toHaveBeenCalledWith(file, null, expect.any(String));
    expect(result.current.newAttachments[0].uploadId).toBe('upload-photo.png');
  });

  test('stops the upload of a staged attachment when it is dropped', () => {
    const abortController = new AbortController();
    const file = new File([''], 'photo.png');
    const { result } = renderActivityEditing();

    act(() => result.current.onAddAttachments([file]));
    ABORT_CONTROLLERS.set('upload-photo.png', abortController);
    act(() => result.current.onDeleteAttachment(file));

    expect(abortController.signal.aborted).toBe(true);
  });

  test('reports uploads in progress until every staged attachment finishes uploading', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddAttachments([new File([''], 'a.png'), new File([''], 'b.png')]));
    setUploadStates({
      'upload-a.png': { status: 'complete', uploadId: 'upload-a.png' },
      'upload-b.png': { status: 'in_progress', uploadId: 'upload-b.png' },
    });

    expect(result.current.hasUploadsInProgress).toBe(true);

    setUploadStates({ 'upload-b.png': { status: 'failed', uploadId: 'upload-b.png' } });

    expect(result.current.hasUploadsInProgress).toBe(false);
  });

  test('lists only the staged attachments whose upload completed', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddAttachments([new File([''], 'a.png'), new File([''], 'b.png')]));
    setUploadStates({
      'upload-a.png': { status: 'complete', uploadId: 'upload-a.png' },
      'upload-b.png': { status: 'failed', uploadId: 'upload-b.png' },
    });

    expect(result.current.completedNewAttachments.map((newAttachment) => newAttachment.uploadId))
      .toEqual(['upload-a.png']);
  });

  test('does not count a staged attachment whose upload failed as a change to save', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddAttachments([new File([''], 'photo.png')]));
    setUploadStates({ 'upload-photo.png': { status: 'failed', uploadId: 'upload-photo.png' } });

    expect(result.current.hasStagedChanges).toBe(false);
  });

  test('lets the user stage a file again after its upload failed, in place of the failed one', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddAttachments([new File([''], 'photo.png')]));
    setUploadStates({ 'upload-photo.png': { status: 'failed', uploadId: 'upload-photo.png' } });
    act(() => result.current.onAddAttachments([new File([''], 'photo.png')]));

    expect(uploadFile).toHaveBeenCalledTimes(2);
    expect(result.current.newAttachments).toHaveLength(1);
    expect(store.getActions()).toContainEqual({ payload: { uploadId: 'upload-photo.png' }, type: REMOVE_UPLOAD });
  });

  test('clears the notes a save persisted', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddNote());
    act(() => result.current.onChangeNote(result.current.newNotes[0], { target: { value: 'A new note' } }));
    act(() => result.current.onChangeNote(result.current.editedNotes[0], { target: { value: 'An edited note' } }));
    act(() => result.current.onNotesSaved());

    expect(result.current.newNotes).toEqual([]);
    expect(result.current.notesUpdate).toBeNull();
  });

  test('clears only the attachments that were uploaded', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddAttachments([new File([''], 'uploaded.png'), new File([''], 'failed.png')]));
    act(() => result.current.onAttachmentsUploaded([result.current.newAttachments[0]]));

    expect(result.current.newAttachments.map((newAttachment) => newAttachment.file.name)).toEqual(['failed.png']);
  });

  test('drops the attachments whose upload failed once a save went through, and removes their uploads', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddAttachments([
      new File([''], 'attached.png'),
      new File([''], 'failed.png'),
      new File([''], 'unattached.png'),
    ]));
    setUploadStates({
      'upload-attached.png': { status: 'complete', uploadId: 'upload-attached.png' },
      'upload-failed.png': { status: 'failed', uploadId: 'upload-failed.png' },
      'upload-unattached.png': { status: 'complete', uploadId: 'upload-unattached.png' },
    });
    act(() => result.current.onAttachmentsUploaded([result.current.newAttachments[0]]));

    expect(result.current.newAttachments.map((newAttachment) => newAttachment.file.name)).toEqual(['unattached.png']);
    expect(store.getActions().filter((action) => action.type === REMOVE_UPLOAD)).toEqual([
      { payload: { uploadId: 'upload-attached.png' }, type: REMOVE_UPLOAD },
      { payload: { uploadId: 'upload-failed.png' }, type: REMOVE_UPLOAD },
    ]);
  });

  test('stops its own uploads, and no others, when it unmounts', () => {
    const formController = new AbortController();
    const ownController = new AbortController();
    const { result, unmount } = renderActivityEditing();

    act(() => result.current.onAddAttachments([new File([''], 'photo.png')]));
    const ownerId = uploadFile.mock.calls[0][2];
    setUploadStates({
      'form-upload': { ownerId: null, status: 'in_progress', uploadId: 'form-upload' },
      'upload-photo.png': { ownerId, status: 'in_progress', uploadId: 'upload-photo.png' },
    });
    ABORT_CONTROLLERS.set('form-upload', formController);
    ABORT_CONTROLLERS.set('upload-photo.png', ownController);

    unmount();

    expect(ownController.signal.aborted).toBe(true);
    expect(formController.signal.aborted).toBe(false);
  });

  test('reports what the user staged to the analytics tracker', () => {
    const { result } = renderActivityEditing();

    act(() => result.current.onAddNote());
    act(() => result.current.onAddAttachments([new File([''], 'photo.png')]));

    expect(tracker.track).toHaveBeenCalledWith('Added Note');
    expect(tracker.track).toHaveBeenCalledWith('Added Attachment');
  });
});
