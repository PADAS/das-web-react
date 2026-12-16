import { render, screen, within } from '../../../../test-utils';

import EventOverviewSkeleton from './';

describe('SideBar - EventsManager - EventOverview - Skeleton', () => {
  test('announces that the event data is loading', () => {
    render(<EventOverviewSkeleton />);

    expect(screen.getByText('Loading event data')).toBeInTheDocument();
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

  test('draws the serial number', () => {
    render(<EventOverviewSkeleton />);

    expect(screen.getByTestId('eventOverviewSkeleton-serialNumber')).toBeInTheDocument();
  });

  test('leaves out the serial number of a community event, which is always new', () => {
    render(<EventOverviewSkeleton isCommunity />);

    expect(screen.queryByTestId('eventOverviewSkeleton-serialNumber')).not.toBeInTheDocument();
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

  test('draws the details title', () => {
    render(<EventOverviewSkeleton />);

    expect(screen.getByTestId('eventOverviewSkeleton-detailsTitle')).toBeInTheDocument();
  });

  test('leaves out the details title, the add event button and the split save button of a community event', () => {
    render(<EventOverviewSkeleton isCommunity />);

    expect(screen.queryByTestId('eventOverviewSkeleton-detailsTitle')).not.toBeInTheDocument();
    expect(screen.queryByTestId('eventOverviewSkeleton-addEventButton')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('eventOverviewSkeleton-saveButton'))
      .queryByTestId('footerActionButtonSkeleton-menuToggle')).not.toBeInTheDocument();
  });

  test('draws the add event button and the split save button', () => {
    render(<EventOverviewSkeleton />);

    expect(screen.getByTestId('eventOverviewSkeleton-addEventButton')).toBeInTheDocument();
    expect(within(screen.getByTestId('eventOverviewSkeleton-saveButton'))
      .getByTestId('footerActionButtonSkeleton-menuToggle')).toBeInTheDocument();
  });

  test('holds the labels of the footer buttons to take their widths', () => {
    render(<EventOverviewSkeleton />);

    expect(screen.getAllByTestId('footerActionButtonSkeleton').map((bar) => bar.textContent))
      .toEqual(['Note', 'Attachment']);
    expect(screen.getByTestId('eventOverviewSkeleton-addEventButton')).toHaveTextContent('Event');
    expect(screen.getByTestId('eventOverviewSkeleton-saveButton')).toHaveTextContent('Save');
  });

  test('draws every details field', () => {
    render(<EventOverviewSkeleton />);

    ['reportedBy', 'priority', 'location', 'date', 'time'].forEach((fieldName) => {
      expect(screen.getByTestId(`eventOverviewSkeleton-${fieldName}Field`)).toBeInTheDocument();
    });
  });

  test('leaves out the fields the event hides', () => {
    render(<EventOverviewSkeleton hidePriority hideReportedBy />);

    expect(screen.queryByTestId('eventOverviewSkeleton-priorityField')).not.toBeInTheDocument();
    expect(screen.queryByTestId('eventOverviewSkeleton-reportedByField')).not.toBeInTheDocument();
    expect(screen.getByTestId('eventOverviewSkeleton-locationField')).toBeInTheDocument();
  });
});
