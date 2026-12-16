import { render, screen } from '../../../../../../test-utils';

import SchemaSummarySkeleton from './';

describe('SideBar - PatrolsManager - LegManager - LegOverview - Plan - SchemaSummarySkeleton', () => {
  test('lays its section out as a schema form summary does', () => {
    render(<SchemaSummarySkeleton />);

    expect(screen.getByTestId('schemaSummarySkeleton')).toHaveClass('schemaFormSummary');
  });

  test('passes other props to its element', () => {
    render(<SchemaSummarySkeleton title="Fields" />);

    expect(screen.getByTestId('schemaSummarySkeleton')).toHaveAttribute('title', 'Fields');
  });
});
