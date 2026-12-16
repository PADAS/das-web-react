import userEvent from '@testing-library/user-event';

import { announce } from '../utils/announcer';
import { render, screen, within } from '../test-utils';

import ErrorMessages from './';

describe('ErrorMessages', () => {
  let errorData, onClose;
  beforeEach(() => {
    errorData = [
      { label: 'National Park', message: 'is a required property' },
      { label: 'Black rhinos', message: '' },
    ];
    onClose = jest.fn();
  });

  const renderErrorMessages = (props = {}) => render(<ErrorMessages
    errorData={errorData}
    onClose={onClose}
    title="Error saving event."
    {...props}
  />);

  test('shows the title', () => {
    renderErrorMessages();

    expect(screen.getByText('Error saving event.')).toBeVisible();
  });

  test('announces the title assertively', () => {
    renderErrorMessages();

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Error saving event.', { isAssertive: true });
  });

  test('announces the title again when the errors of a new failure arrive', () => {
    const { rerender } = renderErrorMessages();

    rerender(<ErrorMessages errorData={[...errorData]} onClose={onClose} title="Error saving event." />);

    expect(announce).toHaveBeenCalledTimes(2);
  });

  test('withdraws the announcement of a failure a new one replaces', () => {
    const cancelAnnouncement = jest.fn();
    announce.mockReturnValue(cancelAnnouncement);
    const { rerender } = renderErrorMessages();

    rerender(<ErrorMessages errorData={[...errorData]} onClose={onClose} title="Error saving event." />);

    expect(cancelAnnouncement).toHaveBeenCalledTimes(1);
  });

  test('does not announce anything when the user toggles the details', async () => {
    renderErrorMessages();

    await userEvent.click(screen.getByRole('button', { name: 'See details' }));
    await userEvent.click(screen.getByRole('button', { name: 'Hide details' }));

    expect(announce).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('hides the list of errors until the user asks for it', () => {
    renderErrorMessages();

    expect(screen.getByRole('button', { name: 'See details' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('shows each error with its field label when the user presses the details button', async () => {
    renderErrorMessages();

    await userEvent.click(screen.getByRole('button', { name: 'See details' }));

    const errors = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(errors[0]).toHaveTextContent('National Park: is a required property');
    expect(errors[1]).toHaveTextContent(/^Black rhinos$/);
  });

  test('exposes the list of errors as expanded once shown', async () => {
    renderErrorMessages();

    await userEvent.click(screen.getByRole('button', { name: 'See details' }));

    expect(screen.getByRole('button', { name: 'Hide details' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Hide details' }))
      .toHaveAttribute('aria-controls', screen.getByRole('list').id);
  });

  test('hides the list of errors again when the user presses the details button twice', async () => {
    renderErrorMessages();

    await userEvent.click(screen.getByRole('button', { name: 'See details' }));
    await userEvent.click(screen.getByRole('button', { name: 'Hide details' }));

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('adds no heading and no menu item to the page', () => {
    renderErrorMessages();

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
  });

  test('closes when the user presses the close button', async () => {
    renderErrorMessages();

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
