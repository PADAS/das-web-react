import { act, screen, waitFor, within } from '../test-utils';

import {
  announce,
  ANNOUNCEMENT_DELAY,
  ANNOUNCEMENT_DURATION,
  LOADING_ANNOUNCEMENT_DELAY,
  registerLiveRegions,
  unregisterLiveRegions,
} from './announcer';

jest.unmock('./announcer');

describe('utils - announcer', () => {
  const openDialog = () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('role', 'dialog');
    document.body.append(dialog);

    return dialog;
  };

  const waitForAnnouncement = () => act(() => jest.advanceTimersByTime(ANNOUNCEMENT_DELAY));

  beforeAll(() => {
    registerLiveRegions();
  });

  afterAll(() => {
    unregisterLiveRegions();
  });

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    act(() => jest.advanceTimersByTime(ANNOUNCEMENT_DELAY + ANNOUNCEMENT_DURATION));
    jest.useRealTimers();

    document.querySelectorAll('[aria-modal]').forEach((dialog) => dialog.remove());
  });

  describe('registerLiveRegions', () => {
    test('keeps an empty polite and an empty assertive live region in the page', () => {
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
      expect(screen.getByRole('alert')).toBeEmptyDOMElement();
    });

    test('hides the live regions from sight', () => {
      expect(screen.getByRole('status')).toHaveClass('sr-only');
      expect(screen.getByRole('alert')).toHaveClass('sr-only');
    });

    test('reads only the message added, not every other message still in its live region', () => {
      expect(screen.getByRole('status')).toHaveAttribute('aria-atomic', 'false');
      expect(screen.getByRole('alert')).toHaveAttribute('aria-atomic', 'false');
    });

    test('moves the live regions into a dialog once it opens', async () => {
      const dialog = openDialog();

      await waitFor(() => expect(within(dialog).getByRole('status')).toBeInTheDocument());
      expect(within(dialog).getByRole('alert')).toBeInTheDocument();
    });

    test('moves the live regions back to the page once the dialog closes', async () => {
      const dialog = openDialog();
      await waitFor(() => expect(within(dialog).getByRole('status')).toBeInTheDocument());

      dialog.remove();

      await waitFor(() => expect(screen.getByRole('status').parentElement).toBe(document.body));
      expect(screen.getByRole('alert').parentElement).toBe(document.body);
    });

    test('moves the live regions into the dialog opened last', async () => {
      openDialog();
      const otherDialog = openDialog();

      await waitFor(() => expect(within(otherDialog).getByRole('status')).toBeInTheDocument());
    });
  });

  describe('announce', () => {
    test('announces the message politely once a moment has passed', () => {
      announce('3 results');

      expect(screen.getByRole('status')).toBeEmptyDOMElement();

      waitForAnnouncement();

      expect(screen.getByRole('status')).toHaveTextContent('3 results');
      expect(screen.getByRole('alert')).toBeEmptyDOMElement();
    });

    test('announces the message assertively when asked to', () => {
      announce('The events could not be loaded', { isAssertive: true });
      waitForAnnouncement();

      expect(screen.getByRole('alert')).toHaveTextContent('The events could not be loaded');
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    test('announces each of the messages given together', () => {
      announce('Loading the event types');
      announce('3 results');
      waitForAnnouncement();

      expect(within(screen.getByRole('status')).getByText('Loading the event types')).toBeInTheDocument();
      expect(within(screen.getByRole('status')).getByText('3 results')).toBeInTheDocument();
    });

    test('announces only the message that replaced a cancelled one', () => {
      const cancelAnnouncement = announce('1 result');
      cancelAnnouncement();
      announce('2 results');
      waitForAnnouncement();

      expect(screen.getByRole('status')).toHaveTextContent(/^2 results$/);
    });

    test('announces the same message again', () => {
      announce('Saved');
      waitForAnnouncement();

      announce('Saved');
      waitForAnnouncement();

      expect(within(screen.getByRole('status')).getAllByText('Saved')).toHaveLength(2);
    });

    test('empties the live region once the message has had time to be read', () => {
      announce('Saved');
      waitForAnnouncement();

      act(() => jest.advanceTimersByTime(ANNOUNCEMENT_DURATION));

      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    test('keeps the previous message when given an empty one', () => {
      announce('Saved');
      waitForAnnouncement();

      announce('');

      expect(screen.getByRole('status')).toHaveTextContent('Saved');
    });

    test('waits the delay given by the caller before announcing', () => {
      announce('Loading events', { delay: LOADING_ANNOUNCEMENT_DELAY });
      waitForAnnouncement();

      expect(screen.getByRole('status')).toBeEmptyDOMElement();

      act(() => jest.advanceTimersByTime(LOADING_ANNOUNCEMENT_DELAY - ANNOUNCEMENT_DELAY));

      expect(screen.getByRole('status')).toHaveTextContent('Loading events');
    });

    test('announces nothing once cancelled before the message is read', () => {
      const cancelAnnouncement = announce('Loading events', { delay: LOADING_ANNOUNCEMENT_DELAY });

      cancelAnnouncement();
      act(() => jest.advanceTimersByTime(LOADING_ANNOUNCEMENT_DELAY));

      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    test('removes a message already announced once cancelled', () => {
      const cancelAnnouncement = announce('Loading events');
      waitForAnnouncement();

      cancelAnnouncement();

      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    test('keeps waiting to announce a message when one given after it is cancelled', () => {
      announce('Loading the patrol fields', { delay: LOADING_ANNOUNCEMENT_DELAY });
      const cancelAnnouncement = announce('Loading the patrol type', { delay: LOADING_ANNOUNCEMENT_DELAY });

      act(() => jest.advanceTimersByTime(LOADING_ANNOUNCEMENT_DELAY / 2));
      cancelAnnouncement();
      act(() => jest.advanceTimersByTime(LOADING_ANNOUNCEMENT_DELAY / 2));

      expect(screen.getByRole('status')).toHaveTextContent(/^Loading the patrol fields$/);
    });

    test('keeps a newer message when an older one is cancelled', () => {
      const cancelAnnouncement = announce('Loading events', { delay: LOADING_ANNOUNCEMENT_DELAY });
      announce('3 results');

      cancelAnnouncement();
      waitForAnnouncement();

      expect(screen.getByRole('status')).toHaveTextContent('3 results');
    });

    test('announces inside the dialog that is open', () => {
      const dialog = openDialog();

      announce('No matches');
      waitForAnnouncement();

      expect(within(dialog).getByRole('status')).toHaveTextContent('No matches');
    });

    test('announces inside a dialog that opens deeper in the page', () => {
      const container = document.createElement('div');
      document.body.append(container);
      const dialog = document.createElement('div');
      dialog.setAttribute('aria-modal', 'true');
      container.append(dialog);

      announce('No matches');
      waitForAnnouncement();

      expect(within(dialog).getByRole('status')).toHaveTextContent('No matches');

      container.remove();
    });

    test('announces inside a dialog that opens before the message is announced', () => {
      const container = document.createElement('div');
      document.body.append(container);

      announce('No matches');

      const dialog = document.createElement('div');
      dialog.setAttribute('aria-modal', 'true');
      container.append(dialog);
      waitForAnnouncement();

      expect(within(dialog).getByRole('status')).toHaveTextContent('No matches');

      container.remove();
    });

    test('announces in the page when the open dialog is hidden', () => {
      const dialog = openDialog();
      dialog.checkVisibility = () => false;

      announce('Location set');
      waitForAnnouncement();

      expect(screen.getByRole('status').parentElement).toBe(document.body);
      expect(screen.getByRole('status')).toHaveTextContent('Location set');
    });
  });

  describe('unregisterLiveRegions', () => {
    test('removes the live regions from the page', () => {
      unregisterLiveRegions();

      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      registerLiveRegions();
    });

    test('drops the messages not announced yet', () => {
      announce('Loading events', { delay: LOADING_ANNOUNCEMENT_DELAY });

      unregisterLiveRegions();
      registerLiveRegions();
      act(() => jest.advanceTimersByTime(LOADING_ANNOUNCEMENT_DELAY));

      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });
  });
});
