import userEvent from '@testing-library/user-event';

import { render, screen } from '../test-utils';

import LegacySelect from './';

describe('LegacySelect', () => {
  const OPTIONS = [
    { label: 'Alpha', value: 'alpha' },
    { label: 'Bravo', value: 'bravo' },
  ];

  const renderLegacySelect = (props) => render(<>
    <label htmlFor="team">Team</label>

    <LegacySelect inputId="team" options={OPTIONS} {...props} />
  </>);

  test('marks the option the arrow keys reach as focused', async () => {
    renderLegacySelect();

    await userEvent.click(screen.getByRole('combobox', { name: 'Team' }));
    await userEvent.keyboard('{arrowdown}');

    expect(screen.getByRole('option', { name: 'Alpha' })).not.toHaveClass('optionFocused');
    expect(screen.getByRole('option', { name: 'Bravo' })).toHaveClass('optionFocused');
  });
});
