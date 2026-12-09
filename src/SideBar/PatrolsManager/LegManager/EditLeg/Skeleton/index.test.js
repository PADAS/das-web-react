import { render, screen } from '../../../../../test-utils';

import EditLegSkeleton from './';

describe('SideBar - PatrolsManager - LegManager - EditLeg - Skeleton', () => {
  const renderEditLegSkeleton = () => render(<EditLegSkeleton
    legId="76794b2f-cbb2-49ed-b0dd-9335ae471562"
    patrolId="93485e1d-6804-459b-9243-1d239556bb48"
  />);

  test('announces that the patrol data is loading', () => {
    renderEditLegSkeleton();

    expect(screen.getByRole('status')).toHaveTextContent('Loading patrol data');
  });

  test('draws the patrol title and leg crumbs after the patrols one', () => {
    renderEditLegSkeleton();

    expect(screen.getByRole('link', { name: 'Patrols' })).toHaveAttribute('href', '/patrols');
    expect(screen.getByTestId('editLegSkeleton-patrolCrumb')).toBeInTheDocument();
    expect(screen.getByTestId('editLegSkeleton-legCrumb')).toBeInTheDocument();
  });

  test('draws the serial number and the patrol type the header shows once loaded', () => {
    renderEditLegSkeleton();

    expect(screen.getByTestId('editLegSkeleton-serialNumber')).toBeInTheDocument();
    expect(screen.getByTestId('editLegSkeleton-subtitle')).toBeInTheDocument();
  });

  test('cancels back to the leg, and cannot save yet', () => {
    renderEditLegSkeleton();

    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      '/patrols/93485e1d-6804-459b-9243-1d239556bb48/legs/76794b2f-cbb2-49ed-b0dd-9335ae471562'
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
