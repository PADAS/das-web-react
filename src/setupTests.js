import '@testing-library/jest-dom';
import 'jest-webgl-canvas-mock';
import { clearImmediate, setImmediate } from 'node:timers';
import dotenv from 'dotenv';
import ReactGA4 from 'react-ga4';
import ResizeObserver from 'resize-observer-polyfill';

import './__test-helpers/analytics';
import MockSocketContext, { SocketContext } from './__test-helpers/MockSocketContext';

// Set test environment variables.
dotenv.config({ quiet: true });
process.env.MODE = 'test';
process.env.DEV = 'true';
process.env.PROD = '';
process.env.BASE_URL = '/';

ReactGA4.initialize('dummy', { testMode: true });

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: true,
    media: query,
    onchange: null,
    addListener: jest.fn(), // deprecated
    removeListener: jest.fn(), // deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

Object.defineProperty(navigator, 'languages', { get: () => ['en-US'] });

jest.doMock('./withSocketConnection', () => ({
  SocketContext,
  default: MockSocketContext,
}));

// Its live regions sit in document.body, outside each test's container, so
// tests assert on the announce calls instead.
jest.doMock('./utils/announcer', () => ({
  ...jest.requireActual('./utils/announcer'),
  announce: jest.fn(),
  registerLiveRegions: jest.fn(),
}));

global.console = {
  log: console.log,
  error: jest.fn(),
  warn: console.warn,
  info: console.info,
  debug: console.debug,
};

global.clearImmediate = clearImmediate;
global.setImmediate = setImmediate;

global.IntersectionObserver = class IntersectionObserver {
  disconnect = jest.fn();
  observe = jest.fn();
  takeRecords = jest.fn();
  unobserve = jest.fn();
};

global.PointerEvent = class PointerEvent extends MouseEvent {};

global.ResizeObserver = ResizeObserver;

// jsdom ships no blob url registry, so code that plays media from an object url needs these stubs.
// They are plain functions rather than jest.fn()s because `resetMocks` would strip the return value.
URL.createObjectURL = () => 'blob:fake-object-url';
URL.revokeObjectURL = () => {};

// jest-fixed-jsdom replaces AbortSignal with Node's implementation, which
// jsdom's addEventListener refuses to accept, so the option is honored here.
const { addEventListener } = EventTarget.prototype;
EventTarget.prototype.addEventListener = function (type, listener, options) {
  if (!options?.signal) {
    return addEventListener.call(this, type, listener, options);
  }

  const { signal, ...remainingOptions } = options;
  if (!signal.aborted) {
    addEventListener.call(this, type, listener, remainingOptions);
    signal.addEventListener('abort', () => this.removeEventListener(type, listener, remainingOptions), { once: true });
  }
};
