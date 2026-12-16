import { render, screen } from '../../../../../test-utils';

import NewLegSkeleton from './';

describe('SideBar - PatrolsManager - LegManager - NewLeg - Skeleton', () => {
  const renderNewLegSkeleton = () => render(<NewLegSkeleton patrolId="93485e1d-6804-459b-9243-1d239556bb48" />);

  test('announces that the patrol data is loading', () => {
    renderNewLegSkeleton();

    expect(screen.getByRole('status')).toHaveTextContent('Loading patrol data');
  });

  test('shows the title of a new leg', () => {
    renderNewLegSkeleton();

    expect(screen.getByRole('heading', { name: 'New Patrol Leg' })).toBeVisible();
  });

  test('draws the patrol title crumb between the patrols and the new leg', () => {
    renderNewLegSkeleton();

    expect(screen.getByRole('link', { name: 'Patrols' })).toHaveAttribute('href', '/patrols');
    expect(screen.getByTestId('newLegSkeleton-patrolCrumb')).toBeInTheDocument();
    expect(screen.getByText('New Patrol Leg', { selector: '[aria-current="page"]' })).toBeInTheDocument();
  });

  test('draws the serial number and the patrol type the header shows once loaded', () => {
    renderNewLegSkeleton();

    expect(screen.getByTestId('newLegSkeleton-serialNumber')).toBeInTheDocument();
    expect(screen.getByTestId('newLegSkeleton-subtitle')).toBeInTheDocument();
  });

  test('cancels back to the patrol, and cannot save yet', () => {
    renderNewLegSkeleton();

    expect(screen.getByRole('link', { name: 'Cancel' }))
      .toHaveAttribute('href', '/patrols/93485e1d-6804-459b-9243-1d239556bb48');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
