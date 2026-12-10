import { render, screen } from '../../test-utils';

import FormFieldsSkeleton from './';

describe('SideBar - FormFieldsSkeleton', () => {
  test('renders four fields with an input placeholder each by default', () => {
    render(<FormFieldsSkeleton />);

    expect(screen.getAllByTestId('formFieldsSkeleton-field')).toHaveLength(4);
    expect(screen.getAllByTestId('formFieldsSkeleton-input')).toHaveLength(4);
  });

  test('renders the number of fields asked for', () => {
    render(<FormFieldsSkeleton fieldCount={1} />);

    expect(screen.getAllByTestId('formFieldsSkeleton-field')).toHaveLength(1);
  });

  test('renders value placeholders instead of inputs for a read-only form', () => {
    render(<FormFieldsSkeleton isReadOnly />);

    expect(screen.getAllByTestId('formFieldsSkeleton-value')).toHaveLength(4);
    expect(screen.queryByTestId('formFieldsSkeleton-input')).not.toBeInTheDocument();
  });

  test('passes other props to its element', () => {
    render(<FormFieldsSkeleton aria-label="Loading the form" />);

    expect(screen.getByTestId('formFieldsSkeleton')).toHaveAttribute('aria-label', 'Loading the form');
  });
});
