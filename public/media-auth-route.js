// Loaded by sw-custom.js with importScripts: injectManifest does not bundle.
// Media elements cannot send auth headers, so the worker asks the tab for them.
(function (root) {
  var MEDIA_AUTH_HEADERS_REQUEST = 'MEDIA_AUTH_HEADERS_REQUEST';
  // A request sent without headers fails mid-playback, so wait out a busy tab.
  var HEADERS_TIMEOUT_MS = 2000;

  var UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
  // From das urls.py; the worker cannot read REACT_APP_DAS_API_URL.
  var MEDIA_ATTACHMENT_PATHS = [
    new RegExp('^/api/v1\\.0/activity/event/' + UUID + '/file/' + UUID + '/[^/]*$'),
    new RegExp('^/api/v1\\.0/activity/patrols/' + UUID + '/file/' + UUID + '/[^/]*$'),
    new RegExp('^/api/v1\\.0/usercontent/' + UUID + '/$'),
  ];

  var isMediaAttachmentRequest = function (request, url, origin) {
    return request.method === 'GET'
      && (request.destination === 'video' || request.destination === 'audio')
      && url.origin === origin
      && MEDIA_ATTACHMENT_PATHS.some(function (path) { return path.test(url.pathname); });
  };

  // Null when the tab does not answer in time.
  var requestHeadersFromClient = function (client, timeoutMs) {
    if (!client) {
      return Promise.resolve(null);
    }

    return new Promise(function (resolve) {
      var channel = new MessageChannel();
      var timeoutId = setTimeout(function () {
        channel.port1.close();
        resolve(null);
      }, timeoutMs === undefined ? HEADERS_TIMEOUT_MS : timeoutMs);

      channel.port1.onmessage = function (event) {
        clearTimeout(timeoutId);
        channel.port1.close();
        resolve((event.data && event.data.headers) || null);
      };

      client.postMessage({ type: MEDIA_AUTH_HEADERS_REQUEST }, [channel.port2]);
    });
  };

  // Keeps the request's own headers, such as Range.
  var buildAuthorizedMediaRequest = function (request, headers) {
    var mergedHeaders = new Headers(request.headers);
    Object.keys(headers).forEach(function (name) {
      mergedHeaders.set(name, headers[name]);
    });

    return new Request(request.url, {
      cache: 'no-store',
      credentials: 'omit',
      headers: mergedHeaders,
      method: 'GET',
      mode: 'cors',
    });
  };

  var handleMediaAttachmentRequest = function (event, request, clients) {
    return Promise.resolve(event.clientId ? clients.get(event.clientId) : null)
      .then(function (client) {
        // A tab that did not answer in time gets one more chance.
        return requestHeadersFromClient(client).then(function (headers) {
          return headers || requestHeadersFromClient(client);
        });
      })
      .then(function (headers) {
        if (!headers || !Object.keys(headers).length) {
          return fetch(request);
        }

        return fetch(buildAuthorizedMediaRequest(request, headers));
      });
  };

  var mediaAuthRoute = {
    MEDIA_AUTH_HEADERS_REQUEST: MEDIA_AUTH_HEADERS_REQUEST,
    buildAuthorizedMediaRequest: buildAuthorizedMediaRequest,
    handleMediaAttachmentRequest: handleMediaAttachmentRequest,
    isMediaAttachmentRequest: isMediaAttachmentRequest,
    requestHeadersFromClient: requestHeadersFromClient,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = mediaAuthRoute;
  } else {
    root.mediaAuthRoute = mediaAuthRoute;
  }
})(this);
