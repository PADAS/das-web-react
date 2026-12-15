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

  test('lays out a button with an icon by default', () => {
    render(<FooterActionButtonSkeleton label="Note" />);

    expect(screen.getByTestId('footerActionButtonSkeleton')).toHaveClass('iconButton');
    expect(screen.queryByTestId('footerActionButtonSkeleton-menuToggle')).not.toBeInTheDocument();
  });

  test('lays out a text button when it has no icon', () => {
    render(<FooterActionButtonSkeleton hasIcon={false} label="Save" />);

    expect(screen.getByTestId('footerActionButtonSkeleton')).toHaveClass('textButton');
    expect(screen.getByTestId('footerActionButtonSkeleton')).toHaveTextContent('Save');
  });

  test('draws a menu toggle beside its label when it has one', () => {
    render(<FooterActionButtonSkeleton hasIcon={false} hasMenuToggle label="Save" />);

    expect(screen.getByTestId('footerActionButtonSkeleton-menuToggle')).toBeInTheDocument();
  });
});
