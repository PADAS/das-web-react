import { render, screen } from '../../test-utils';

import DetailViewLoader from './';

describe('SideBar - DetailViewLoader', () => {
  test('announces what is loading', () => {
    render(<DetailViewLoader label="Loading event data" variant="eventDetail" />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading event data');
  });

  test.each([
    'analyzerLayers',
    'chat',
    'eventDetail',
    'eventFeed',
    'featureLayers',
    'legDetail',
    'legForm',
    'linkTargetFeed',
    'patrolDetail',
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

  test.each([['eventDetail', 3], ['legDetail', 5], ['legForm', 1], ['patrolDetail', 5]])(
    'gives the %s header a placeholder for each of its %i action buttons',
    (variant, actionCount) => {
      render(<DetailViewLoader label="Loading" variant={variant} />);

      expect(screen.getByRole('status').querySelectorAll('.detailTopAction')).toHaveLength(actionCount);
    }
  );

  test('leaves the serial number and subtitle out of a new patrol or leg', () => {
    render(<DetailViewLoader label="Loading" variant="legForm" />);

    expect(screen.getByRole('status').querySelector('.detailSerialNumber')).toBeNull();
    expect(screen.getByRole('status').querySelector('.detailSubtitle')).toBeNull();
  });

  test('hides the skeleton shapes from assistive technology', () => {
    render(<DetailViewLoader label="Loading events" variant="eventFeed" />);

    screen.getByRole('status').querySelectorAll('.skeleton').forEach((skeleton) => {
      expect(skeleton).toHaveAttribute('aria-hidden', 'true');
    });
  });
});
