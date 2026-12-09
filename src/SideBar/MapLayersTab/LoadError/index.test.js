import userEvent from '@testing-library/user-event';

import { render, screen } from '../../../test-utils';

import LoadError from './';

describe('SideBar - MapLayersTab - LoadError', () => {
  let onRetry;
  beforeEach(() => {
    onRetry = jest.fn();
  });

  const renderLoadError = () => render(<LoadError
    message="The features couldn't be loaded."
    onRetry={onRetry}
  />);

  test('alerts the user with the message', () => {
    renderLoadError();

    expect(screen.getByRole('alert')).toHaveTextContent("The features couldn't be loaded.");
  });

  test('retries when the user clicks Try again', async () => {
    renderLoadError();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
