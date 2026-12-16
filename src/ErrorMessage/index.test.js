import userEvent from '@testing-library/user-event';

import { announce } from '../utils/announcer';
import { render, screen } from '../test-utils';

import ErrorMessage from './';

describe('ErrorMessage', () => {
  const renderErrorMessage = (props = {}) => render(<ErrorMessage {...props} />);

  test('shows the message given by the caller', () => {
    renderErrorMessage({ message: 'Could not load the events.' });

    expect(screen.getByText('Could not load the events.')).toBeVisible();
  });

  test('shows a default message when the caller gives none', () => {
    renderErrorMessage();

    expect(screen.getByText('An error has occurred')).toBeVisible();
  });

  test('announces the message assertively when it appears', () => {
    renderErrorMessage({ message: 'Could not load the events.' });

    expect(announce).toHaveBeenCalledWith('Could not load the events.', { isAssertive: true });
  });

  test('announces a new message that replaces the previous one', () => {
    const { rerender } = renderErrorMessage({ message: 'Could not load the events.' });

    rerender(<ErrorMessage message="Could not load the patrols." />);

    expect(announce).toHaveBeenLastCalledWith('Could not load the patrols.', { isAssertive: true });
  });

  test('withdraws its announcement once it is gone', () => {
    const cancelAnnouncement = jest.fn();
    announce.mockReturnValue(cancelAnnouncement);
    const { unmount } = renderErrorMessage({ message: 'Could not load the events.' });

    unmount();

    expect(cancelAnnouncement).toHaveBeenCalledTimes(1);
  });

  test('does not render its message as a heading', () => {
    renderErrorMessage({ message: 'Could not load the events.' });

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  test('does not render a details button when there are no details', () => {
    renderErrorMessage({ message: 'Could not load the events.' });

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('hides the details until the user asks for them', () => {
    renderErrorMessage({ details: 'Request failed with status code 500', message: 'Could not load the events.' });

    expect(screen.getByRole('button', { name: 'See details' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Request failed with status code 500')).not.toBeVisible();
  });

  test('shows the details when the user presses the details button', async () => {
    renderErrorMessage({ details: 'Request failed with status code 500', message: 'Could not load the events.' });

    await userEvent.click(screen.getByRole('button', { name: 'See details' }));

    expect(screen.getByRole('button', { name: 'Hide details' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Request failed with status code 500')).toBeVisible();
  });

  test('hides the details again when the user presses the details button twice', async () => {
    renderErrorMessage({ details: 'Request failed with status code 500', message: 'Could not load the events.' });

    await userEvent.click(screen.getByRole('button', { name: 'See details' }));
    await userEvent.click(screen.getByRole('button', { name: 'Hide details' }));

    expect(screen.getByText('Request failed with status code 500')).not.toBeVisible();
  });

  test('ties the details button to the details it shows', () => {
    renderErrorMessage({ details: 'Request failed with status code 500', message: 'Could not load the events.' });

    expect(screen.getByRole('button', { name: 'See details' })).toHaveAttribute(
      'aria-controls',
      screen.getByText('Request failed with status code 500').id
    );
  });
});
