import { render, screen } from '../../../../../test-utils';

import EditLegSkeleton from './';

const LEG_ID = '76794b2f-cbb2-49ed-b0dd-9335ae471562';
const OTHER_LEG_ID = '5b0bd6f4-31f4-4c2e-9d55-8f3e7e8b2c41';
const PATROL_ID = '93485e1d-6804-459b-9243-1d239556bb48';

describe('SideBar - PatrolsManager - LegManager - EditLeg - Skeleton', () => {
  const renderEditLegSkeleton = (props) => render(<EditLegSkeleton legId={LEG_ID} patrolId={PATROL_ID} {...props} />);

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
      `/patrols/${PATROL_ID}/legs/${LEG_ID}`
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  test('lays the form out for the first leg of a patrol in the store', () => {
    renderEditLegSkeleton({ patrol: { id: PATROL_ID, patrol_segments: [{ id: LEG_ID }, { id: OTHER_LEG_ID }] } });

    expect(screen.getAllByTestId('legFormSkeleton-checkbox')[0]).not.toHaveClass('hidden');
  });

  test('lays the form out for a pause of a patrol in the store', () => {
    renderEditLegSkeleton({
      patrol: { id: PATROL_ID, patrol_segments: [{ id: OTHER_LEG_ID }, { id: LEG_ID, is_pause: true }] },
    });

    expect(screen.queryByTestId('legFormSkeleton-checkbox')).not.toBeInTheDocument();
  });
});
