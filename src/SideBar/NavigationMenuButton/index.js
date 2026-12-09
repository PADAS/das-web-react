import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as PanelLeftCloseIcon } from '../../common/images/icons/panel-left-close.svg';
import { ReactComponent as PanelLeftOpenIcon } from '../../common/images/icons/panel-left-open.svg';

import { NAVIGATION_MENU_BUTTON_ID, NAVIGATION_MENU_ID } from '../../constants';
import { setIsNavigationMenuExpanded } from '../../ducks/side-bar';

const NavigationMenuButton = ({ children, className = '', iconClassName = '', ...otherProps }) => {
  const dispatch = useDispatch();
  const { t } = useTranslation('components', { keyPrefix: 'sideBar.navigationMenuButton' });

  const isNavigationMenuExpanded = useSelector((state) => state.view.sideBar.isNavigationMenuExpanded);
  const isSideBarShown = useSelector((state) => state.view.sideBar.showSideBar);

  return <button
    aria-controls={NAVIGATION_MENU_ID}
    aria-expanded={isNavigationMenuExpanded}
    aria-label={t('label')}
    className={className}
    disabled={!isSideBarShown}
    id={NAVIGATION_MENU_BUTTON_ID}
    onClick={() => dispatch(setIsNavigationMenuExpanded(!isNavigationMenuExpanded))}
    title={t('label')}
    type="button"
    {...otherProps}
  >
    {children ?? (isNavigationMenuExpanded
      ? <PanelLeftCloseIcon aria-hidden="true" className={iconClassName} />
      : <PanelLeftOpenIcon aria-hidden="true" className={iconClassName} />)}
  </button>;
};

export default NavigationMenuButton;
