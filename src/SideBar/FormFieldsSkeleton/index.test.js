import { render } from '../../test-utils';

import FormFieldsSkeleton from './';

describe('SideBar - FormFieldsSkeleton', () => {
  test('renders four fields with an input placeholder each by default', () => {
    const { container } = render(<FormFieldsSkeleton />);

    expect(container.querySelectorAll('.field')).toHaveLength(4);
    expect(container.querySelectorAll('.fieldInput')).toHaveLength(4);
  });

  test('renders the number of fields asked for', () => {
    const { container } = render(<FormFieldsSkeleton fieldCount={1} />);

    expect(container.querySelectorAll('.field')).toHaveLength(1);
  });

  test('renders value placeholders instead of inputs for a read-only form', () => {
    const { container } = render(<FormFieldsSkeleton isReadOnly />);

    expect(container.querySelector('.formFieldsSkeleton')).toHaveClass('readOnly');
    expect(container.querySelectorAll('.fieldValue')).toHaveLength(4);
    expect(container.querySelector('.fieldInput')).toBeNull();
  });

  test('hides every shape from assistive technology', () => {
    const { container } = render(<FormFieldsSkeleton />);

    container.querySelectorAll('.skeleton').forEach((skeleton) => {
      expect(skeleton).toHaveAttribute('aria-hidden', 'true');
    });
  });
});
