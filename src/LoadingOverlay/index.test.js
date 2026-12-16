import i18n from '../i18nForTests';
import { announce, LOADING_ANNOUNCEMENT_DELAY } from '../utils/announcer';
import { render, screen } from '../test-utils';

import LoadingOverlay from './';

describe('LoadingOverlay', () => {
  const renderLoadingOverlay = (props = {}) => render(<section aria-label="Alerts">
    <LoadingOverlay {...props} />
  </section>);

  test('shows the message given by the caller', () => {
    renderLoadingOverlay({ message: 'Loading something' });

    expect(screen.getByText('Loading something')).toBeVisible();
  });

  test('cancels the announcement once it is gone', () => {
    const cancelAnnouncement = jest.fn();
    announce.mockReturnValue(cancelAnnouncement);
    const { rerender } = renderLoadingOverlay();

    rerender(<section aria-label="Alerts" />);

    expect(cancelAnnouncement).toHaveBeenCalledTimes(1);
  });

  test('announces the message given by the caller politely', () => {
    renderLoadingOverlay({ message: 'Loading something' });

    expect(announce).toHaveBeenCalledWith('Loading something', { delay: LOADING_ANNOUNCEMENT_DELAY });
  });

  test('announces a default message when the caller gives none', () => {
    renderLoadingOverlay();

    expect(announce).toHaveBeenCalledWith('Loading', { delay: LOADING_ANNOUNCEMENT_DELAY });
  });

  test('announces a default message before the translations load', () => {
    const componentsTranslations = i18n.getResourceBundle('en-US', 'components');
    i18n.removeResourceBundle('en-US', 'components');

    renderLoadingOverlay();

    expect(announce).toHaveBeenCalledWith('Loading', { delay: LOADING_ANNOUNCEMENT_DELAY });

    i18n.addResourceBundle('en-US', 'components', componentsTranslations);
  });

  test('gives the spinner a text alternative when the caller gives no message', () => {
    renderLoadingOverlay();

    expect(screen.getByText('Loading')).toHaveClass('sr-only');
  });

  test('announces a new message given while it shows', () => {
    const { rerender } = renderLoadingOverlay({ message: 'Loading something' });

    rerender(<section aria-label="Alerts"><LoadingOverlay message="Saving something" /></section>);

    expect(announce).toHaveBeenLastCalledWith('Saving something', { delay: LOADING_ANNOUNCEMENT_DELAY });
  });

  test('marks the element it covers as busy while it shows', () => {
    renderLoadingOverlay();

    expect(screen.getByRole('region', { name: 'Alerts' })).toHaveAttribute('aria-busy', 'true');
  });

  test('stops marking the element it covers as busy once it is gone', () => {
    const { rerender } = renderLoadingOverlay();

    rerender(<section aria-label="Alerts" />);

    expect(screen.getByRole('region', { name: 'Alerts' })).not.toHaveAttribute('aria-busy');
  });

  test('keeps a busy state that the element it covers already has once it is gone', () => {
    const { rerender } = render(<section aria-busy="true" aria-label="Alerts"><LoadingOverlay /></section>);

    rerender(<section aria-busy="true" aria-label="Alerts" />);

    expect(screen.getByRole('region', { name: 'Alerts' })).toHaveAttribute('aria-busy', 'true');
  });

  test('leaves the announcement and the busy state to controls the message describes', () => {
    renderLoadingOverlay({
      children: ({ messageId }) => <button aria-describedby={messageId} type="button">Cancel</button>,
      message: 'Getting your location',
    });

    expect(announce).not.toHaveBeenCalled();
    expect(screen.getByRole('region', { name: 'Alerts' })).not.toHaveAttribute('aria-busy');
  });

  test('leaves the announcement and the busy state to the caller of a decorative overlay', () => {
    renderLoadingOverlay({ isDecorative: true });

    expect(announce).not.toHaveBeenCalled();
    expect(screen.getByRole('region', { name: 'Alerts' })).not.toHaveAttribute('aria-busy');
    expect(screen.queryByText('Loading', { ignore: '[aria-hidden] *' })).not.toBeInTheDocument();
  });

  test('renders the children given by the caller', () => {
    renderLoadingOverlay({ children: <button type="button">Cancel</button>, message: 'Loading something' });

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeVisible();
  });

  test('gives the id of the message to children rendered as a function', () => {
    renderLoadingOverlay({
      children: ({ messageId }) => <button aria-describedby={messageId} type="button">Cancel</button>,
      message: 'Loading something',
    });

    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveAccessibleDescription('Loading something');
  });

  test('does not give an id to children rendered as a function when there is no message', () => {
    renderLoadingOverlay({
      children: ({ messageId }) => <button aria-describedby={messageId} type="button">Cancel</button>,
    });

    expect(screen.getByRole('button', { name: 'Cancel' })).not.toHaveAttribute('aria-describedby');
  });
});
