import { render, screen } from '../../test-utils';

import OtusTipAnimation from './';

describe('SideBar - OtusTipAnimation', () => {
  test('shows the user message and the Atlas reply as text', () => {
    render(<OtusTipAnimation agentMessage="I’m here to help." userMessage="Hey Atlas!" />);

    expect(screen.getByText('Hey Atlas!')).toBeVisible();
    expect(screen.getByText('I’m here to help.')).toBeVisible();
  });
});
