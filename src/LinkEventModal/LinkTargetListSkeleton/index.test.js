import { render, screen } from '../../test-utils';

import { EVENT_LINK_TARGET_TYPES } from '../../constants';

import LinkTargetListSkeleton, { ROW_COUNT } from './';

describe('LinkEventModal - LinkTargetListSkeleton', () => {
  const renderLinkTargetListSkeleton = (props = {}) => render(
    <LinkTargetListSkeleton type={EVENT_LINK_TARGET_TYPES.INCIDENT} {...props} />
  );

  test('draws enough link targets to fill the results', () => {
    renderLinkTargetListSkeleton();

    expect(screen.getAllByTestId('linkTargetListSkeleton-row')).toHaveLength(ROW_COUNT);
  });

  test('gives each link target a placeholder for its Add button', () => {
    renderLinkTargetListSkeleton();

    expect(screen.getAllByTestId('linkTargetListSkeleton-addButton')).toHaveLength(ROW_COUNT);
  });

  test('lays the rows out as incidents', () => {
    renderLinkTargetListSkeleton();

    expect(screen.getByTestId('linkTargetListSkeleton')).toHaveClass('incident');
  });

  test('lays the rows out as patrols', () => {
    renderLinkTargetListSkeleton({ type: EVENT_LINK_TARGET_TYPES.PATROL });

    expect(screen.getByTestId('linkTargetListSkeleton')).toHaveClass('patrol');
  });

  test('passes other props to its element', () => {
    renderLinkTargetListSkeleton({ title: 'Incidents' });

    expect(screen.getByTestId('linkTargetListSkeleton')).toHaveAttribute('title', 'Incidents');
  });
});
