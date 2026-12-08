import { render, screen } from '../../test-utils';

import DetailViewLoader from './';

describe('SideBar - DetailViewLoader', () => {
  test('announces what is loading', () => {
    render(<DetailViewLoader label="Loading event data" />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading event data');
  });

  test('shows the skeleton it is given', () => {
    render(<DetailViewLoader label="Loading event data"><p>Event skeleton</p></DetailViewLoader>);

    expect(screen.getByText('Event skeleton')).toBeInTheDocument();
    expect(screen.queryByTestId('formFieldsSkeleton')).not.toBeInTheDocument();
  });

  test('shows form fields when it is given no skeleton', () => {
    render(<DetailViewLoader label="Loading event data" />);

    expect(screen.getByTestId('formFieldsSkeleton')).toBeInTheDocument();
  });

  test('passes other props to its element', () => {
    render(<DetailViewLoader data-testid="detailViewLoader-wrapper" label="Loading event data" />);

    expect(screen.getByTestId('detailViewLoader-wrapper')).toHaveAttribute('role', 'status');
  });
});
