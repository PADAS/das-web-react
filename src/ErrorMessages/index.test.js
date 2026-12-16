import userEvent from '@testing-library/user-event';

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

  test('shows the title in an alert', () => {
    renderErrorMessages();

    expect(screen.getByRole('alert')).toHaveTextContent('Error saving event.');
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
