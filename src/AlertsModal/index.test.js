import Modal from 'react-bootstrap/Modal';

import { render, screen } from '../test-utils';

import AlertsModal from './';

describe('AlertsModal', () => {
  const renderAlertsModal = () => render(<Modal show>
    <AlertsModal title="Alerts" />
  </Modal>);

  test('frames the alerts page', () => {
    renderAlertsModal();

    expect(screen.getByTitle('Configure your EarthRanger alerts'))
      .toHaveAttribute('src', expect.stringMatching(/\/alerts$/));
  });

  test('shows the daily alerts limit while the alerts page loads', () => {
    renderAlertsModal();

    expect(screen.getByText('Each EarthRanger user can receive up to 20 alerts per day.')).toBeInTheDocument();
  });

  test('does not show a loader of its own while the alerts page loads', () => {
    renderAlertsModal();

    expect(screen.queryByText('Loading')).not.toBeInTheDocument();
  });
});
