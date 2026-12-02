import {
  buildAuthorizedMediaRequest,
  handleMediaAttachmentRequest,
  isMediaAttachmentRequest,
  MEDIA_AUTH_HEADERS_REQUEST,
  requestHeadersFromClient,
} from '../public/media-auth-route';

const ORIGIN = 'https://site.pamdas.org';
const EVENT_ID = 'c1a5b8a4-2f0e-4c35-9a52-0d6c1f2b8e11';
const FILE_ID = '5e0b7c2d-91f4-4a63-8d27-6b3e9f1a4c50';
const EVENT_FILE_PATH = `/api/v1.0/activity/event/${EVENT_ID}/file/${FILE_ID}/clip.mp4`;

const makeRequest = (path, overrides = {}) => ({ destination: 'video', method: 'GET', url: `${ORIGIN}${path}`, ...overrides });

const isMatch = (request) => isMediaAttachmentRequest(request, new URL(request.url), ORIGIN);

class FakeMessageChannel {
  constructor() {
    this.port1 = { close: () => {} };
    this.port2 = { postMessage: (data) => this.port1.onmessage?.({ data }) };
  }
}

const makeAnsweringClient = (headers) => ({
  postMessage: jest.fn((message, ports) => ports[0].postMessage({ headers })),
});

describe('public/media-auth-route', () => {
  beforeEach(() => {
    global.MessageChannel = FakeMessageChannel;
  });

  afterEach(() => {
    delete global.MessageChannel;
  });

  describe('isMediaAttachmentRequest', () => {
    test.each([
      ['an event file', EVENT_FILE_PATH],
      ['a patrol file', `/api/v1.0/activity/patrols/${EVENT_ID}/file/${FILE_ID}/clip.mp4`],
      ['a user content file', `/api/v1.0/usercontent/${FILE_ID}/`],
    ])('matches a video request for %s', (_, path) => {
      expect(isMatch(makeRequest(path))).toBe(true);
    });

    test('matches an audio request', () => {
      expect(isMatch(makeRequest(EVENT_FILE_PATH, { destination: 'audio' }))).toBe(true);
    });

    test.each([
      ['an image attachment', makeRequest(`/api/v1.0/activity/event/${EVENT_ID}/file/${FILE_ID}/photo.jpg`, { destination: 'image' })],
      ['a fetch without a destination', makeRequest(EVENT_FILE_PATH, { destination: '' })],
      ['a request that is not a GET', makeRequest(EVENT_FILE_PATH, { method: 'POST' })],
      ['another origin', { destination: 'video', method: 'GET', url: `https://other.example.com${EVENT_FILE_PATH}` }],
      ['the events list', makeRequest('/api/v1.0/activity/events/')],
      ['a sized image path', makeRequest(`/api/v1.0/activity/event/${EVENT_ID}/file/${FILE_ID}/large/clip.mp4`)],
      ['a lookalike path', makeRequest(`/proxy${EVENT_FILE_PATH}`)],
      ['an id that is not a uuid', makeRequest(`/api/v1.0/activity/event/1234/file/${FILE_ID}/clip.mp4`)],
    ])('does not match %s', (_, request) => {
      expect(isMatch(request)).toBe(false);
    });
  });

  describe('requestHeadersFromClient', () => {
    test('resolves with the headers the tab answers', async () => {
      const client = makeAnsweringClient({ Authorization: 'Bearer token' });

      await expect(requestHeadersFromClient(client)).resolves.toEqual({ Authorization: 'Bearer token' });
      expect(client.postMessage).toHaveBeenCalledWith({ type: MEDIA_AUTH_HEADERS_REQUEST }, [expect.anything()]);
    });

    test('resolves with null when the tab does not answer in time', async () => {
      const client = { postMessage: jest.fn() };

      await expect(requestHeadersFromClient(client, 10)).resolves.toBeNull();
    });

    test('resolves with null without a tab', async () => {
      await expect(requestHeadersFromClient(null)).resolves.toBeNull();
    });
  });

  describe('buildAuthorizedMediaRequest', () => {
    test('adds the headers, keeps the range and skips cookies and the cache', () => {
      const request = new Request(`${ORIGIN}${EVENT_FILE_PATH}`, { headers: { Range: 'bytes=100-' } });

      const authorizedRequest = buildAuthorizedMediaRequest(request, { Authorization: 'Bearer token', 'USER-PROFILE': 'p1' });

      expect(authorizedRequest.url).toBe(request.url);
      expect(authorizedRequest.headers.get('Authorization')).toBe('Bearer token');
      expect(authorizedRequest.headers.get('Range')).toBe('bytes=100-');
      expect(authorizedRequest.headers.get('USER-PROFILE')).toBe('p1');
      expect(authorizedRequest.cache).toBe('no-store');
      expect(authorizedRequest.credentials).toBe('omit');
      expect(authorizedRequest.mode).toBe('cors');
    });
  });

  describe('handleMediaAttachmentRequest', () => {
    let fetchSpy;
    let request;

    beforeEach(() => {
      fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(null, { status: 206 }));
      request = new Request(`${ORIGIN}${EVENT_FILE_PATH}`, { headers: { Range: 'bytes=0-' } });
    });

    test('fetches with the headers of the tab that made the request', async () => {
      const clients = { get: jest.fn(() => Promise.resolve(makeAnsweringClient({ Authorization: 'Bearer token' }))) };

      await handleMediaAttachmentRequest({ clientId: 'tab-1' }, request, clients);

      expect(clients.get).toHaveBeenCalledWith('tab-1');
      expect(fetchSpy.mock.calls[0][0].headers.get('Authorization')).toBe('Bearer token');
      expect(fetchSpy.mock.calls[0][0].headers.get('Range')).toBe('bytes=0-');
    });

    test('fetches the request as it is when the tab answers with no headers', async () => {
      const clients = { get: jest.fn(() => Promise.resolve(makeAnsweringClient({}))) };

      await handleMediaAttachmentRequest({ clientId: 'tab-1' }, request, clients);

      expect(fetchSpy).toHaveBeenCalledWith(request);
    });

    test('asks the tab again when it does not answer in time', async () => {
      jest.useFakeTimers();
      const client = { postMessage: jest.fn() };
      client.postMessage.mockImplementationOnce(() => {})
        .mockImplementationOnce((message, ports) => ports[0].postMessage({ headers: { Authorization: 'Bearer token' } }));
      const clients = { get: jest.fn(() => Promise.resolve(client)) };

      const handled = handleMediaAttachmentRequest({ clientId: 'tab-1' }, request, clients);
      await jest.advanceTimersByTimeAsync(2000);
      await handled;
      jest.useRealTimers();

      expect(client.postMessage).toHaveBeenCalledTimes(2);
      expect(fetchSpy.mock.calls[0][0].headers.get('Authorization')).toBe('Bearer token');
    });

    test('fetches the request as it is without a requesting tab', async () => {
      const clients = { get: jest.fn() };

      await handleMediaAttachmentRequest({ clientId: '' }, request, clients);

      expect(clients.get).not.toHaveBeenCalled();
      expect(fetchSpy).toHaveBeenCalledWith(request);
    });
  });
});
