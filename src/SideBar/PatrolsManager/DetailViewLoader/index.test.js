import { render, screen } from '../../../test-utils';

import DetailViewLoader from './';

describe('SideBar - PatrolsManager - DetailViewLoader', () => {
  test('announces that the patrol data is loading', () => {
    render(<DetailViewLoader variant="patrolDetail" />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading patrol data');
  });
});
