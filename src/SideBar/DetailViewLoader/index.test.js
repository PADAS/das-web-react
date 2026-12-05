import { render, screen } from '../../test-utils';

import DetailViewLoader from './';

describe('SideBar - DetailViewLoader', () => {
  test('announces what is loading', () => {
    render(<DetailViewLoader label="Loading event data" />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading event data');
  });

  test('replaces the spinner with a skeleton of the detail view', () => {
    render(<DetailViewLoader label="Loading event data" />);

    expect(screen.getByRole('status')).toHaveClass('detail');
    expect(screen.getByRole('status').querySelectorAll('.skeleton').length).toBeGreaterThan(0);
  });

  test.each([
    'analyzerLayers',
    'chat',
    'eventFeed',
    'featureLayers',
    'linkTargetFeed',
    'patrolFeed',
    'subjectLayers',
  ])('renders the %s skeleton when asked for it', (variant) => {
    render(<DetailViewLoader label="Loading" variant={variant} />);

    expect(screen.getByRole('status')).toHaveClass(variant);
    expect(screen.getByRole('status').querySelectorAll('.skeleton').length).toBeGreaterThan(0);
  });

  test.each([['eventFeed', 2], ['linkTargetFeed', 1], ['patrolFeed', 3]])(
    'gives each %s row a placeholder for its %i action buttons',
    (variant, actionCount) => {
      render(<DetailViewLoader label="Loading" variant={variant} />);

      expect(screen.getByRole('status').querySelector('.feedRowActions').children).toHaveLength(actionCount);
    }
  );

  test('hides the skeleton shapes from assistive technology', () => {
    render(<DetailViewLoader label="Loading events" variant="eventFeed" />);

    screen.getByRole('status').querySelectorAll('.skeleton').forEach((skeleton) => {
      expect(skeleton).toHaveAttribute('aria-hidden', 'true');
    });
  });
});
