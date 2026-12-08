import { useTranslation } from 'react-i18next';

import { ReactComponent as ArrowDownIcon } from '../../common/images/icons/arrow-down.svg';
import { ReactComponent as ArrowUpIcon } from '../../common/images/icons/arrow-up.svg';
import { ReactComponent as SortLinesIcon } from '../../common/images/icons/sort-lines.svg';

import { MAP_LAYER_SORT_OPTIONS, MAP_LAYER_SORT_VALUES, SORT_DIRECTION } from '../../constants';
import useMenuToggle from '../../hooks/useMenuToggle';

import Menu from '../../Menu';

import * as styles from './styles.module.scss';

const SidebarListSortingControls = ({
  className = '',
  grouped,
  onGroupedChange,
  onSortByChange,
  onSortDirectionChange,
  sortBy,
  sortDirection,
  ...otherProps
}) => {
  const { t } = useTranslation('filters', { keyPrefix: 'mapLayerFilter' });

  const menuToggle = useMenuToggle();

  return <div className={`${styles.sortingButtons} ${className}`} {...otherProps}>
    <button
      aria-label={t(`groupButtonLabel.${grouped ? 'grouped' : 'ungrouped'}`)}
      aria-pressed={!grouped}
      className={`${styles.sortingButton} ${grouped ? '' : styles.active}`}
      onClick={() => onGroupedChange(!grouped)}
      type="button"
    >
      <span className={styles.sortingButtonLabel}>
        {t(`groupButton.${grouped ? 'grouped' : 'ungrouped'}`)}
      </span>
    </button>

    <button
      aria-label={t('setSortByButtonLabel')}
      className={`${styles.sortingButton} ${
        sortBy === MAP_LAYER_SORT_VALUES.LAST_UPDATE ? '' : styles.active
      }`}
      type="button"
      {...menuToggle.toggleProps}
    >
      <SortLinesIcon aria-hidden="true" className={styles.sortingButtonIcon} />

      <span className={styles.sortingButtonLabel}>{t(`setSortByButton.${sortBy}`)}</span>
    </button>

    <Menu
      aria-label={t('sortByMenuLabel')}
      className={styles.sortByMenu}
      placement="bottom"
      {...menuToggle.menuProps}
    >
      {MAP_LAYER_SORT_OPTIONS.map((option) => <Menu.Option
        aria-checked={sortBy === option.value}
        aria-label={t(`sortByMenuOptionLabel.${option.key}`)}
        key={option.value}
        onClick={() => onSortByChange(option.value)}
        role="menuitemradio"
      >
        {t(`sortByMenuOption.${option.key}`)}
      </Menu.Option>)}
    </Menu>

    <button
      aria-label={t(`sortDirectionButtonLabel.${sortDirection}`)}
      aria-pressed={sortDirection === SORT_DIRECTION.up}
      className={`${styles.sortDirectionButton} ${sortDirection === SORT_DIRECTION.up ? styles.active : ''}`}
      onClick={() => onSortDirectionChange(
        sortDirection === SORT_DIRECTION.up ? SORT_DIRECTION.down : SORT_DIRECTION.up
      )}
      title={t(`sortDirectionButtonLabel.${sortDirection}`)}
      type="button"
    >
      {sortDirection === SORT_DIRECTION.down
        ? <ArrowDownIcon aria-hidden="true" />
        : <ArrowUpIcon aria-hidden="true" />}
    </button>
  </div>;
};

export default SidebarListSortingControls;
