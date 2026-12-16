import i18n from '../i18nForTests';
import { render, screen } from '../test-utils';

import EarthRangerIconLoadingOverlay from './';

describe('EarthRangerIconLoadingOverlay', () => {
  test('tells screen reader users that the app is loading', () => {
    render(<EarthRangerIconLoadingOverlay />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading EarthRanger…');
  });

  test('tells screen reader users that the app is loading before the translations load', () => {
    const componentsTranslations = i18n.getResourceBundle('en-US', 'components');
    i18n.removeResourceBundle('en-US', 'components');

    render(<EarthRangerIconLoadingOverlay />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading EarthRanger…');

    i18n.addResourceBundle('en-US', 'components', componentsTranslations);
  });

  test('hides the logo from screen readers', () => {
    render(<EarthRangerIconLoadingOverlay />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
