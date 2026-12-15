import { render, screen } from '../../test-utils';

import FooterActionButtonSkeleton from './';

describe('SideBar - FooterActionButtonSkeleton', () => {
  test('holds the label of its button, hidden from assistive technologies', () => {
    render(<FooterActionButtonSkeleton label="Note" />);

    expect(screen.getByTestId('footerActionButtonSkeleton')).toHaveTextContent('Note');
    expect(screen.getByTestId('footerActionButtonSkeleton')).toHaveAttribute('aria-hidden', 'true');
  });

  test('passes other props to its element', () => {
    render(<FooterActionButtonSkeleton className="extra" data-testid="addNoteSkeleton" label="Note" />);

    expect(screen.getByTestId('addNoteSkeleton')).toHaveClass('footerActionButtonSkeleton', 'extra');
  });
});
