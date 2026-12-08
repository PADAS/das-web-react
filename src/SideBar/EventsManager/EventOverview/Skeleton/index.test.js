import { render, screen } from '../../../../test-utils';

import EventOverviewSkeleton from './';

describe('SideBar - EventsManager - EventOverview - Skeleton', () => {
  test('announces that the event data is loading', () => {
    render(<EventOverviewSkeleton />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading event data');
  });

  test('links back to the events feed', () => {
    render(<EventOverviewSkeleton />);

    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/events');
  });

  test('links back through the crumbs of the flow that opened the event', () => {
    render(<EventOverviewSkeleton parentCrumbs={[{ label: 'Patrols', to: '/patrols' }]} />);

    expect(screen.getByRole('link', { name: 'Patrols' })).toHaveAttribute('href', '/patrols');
    expect(screen.queryByRole('link', { name: 'Events' })).not.toBeInTheDocument();
  });

  test('keeps the close button of the header working', () => {
    render(<EventOverviewSkeleton />);

    expect(screen.getByRole('link', { name: 'Close sidebar' })).toHaveAttribute('href', '/');
  });

  test('draws the section links', () => {
    render(<EventOverviewSkeleton />);

    expect(screen.getByTestId('eventOverviewSkeleton-sectionLinks')).toBeInTheDocument();
  });

  test('leaves out the navigation and section links of a community event', () => {
    render(<EventOverviewSkeleton isCommunity />);

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByTestId('eventOverviewSkeleton-sectionLinks')).not.toBeInTheDocument();
  });
});
