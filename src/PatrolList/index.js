import { memo, useCallback, useContext } from 'react';
import { Flipper, Flipped } from 'react-flip-toolkit';
import { useTranslation } from 'react-i18next';

import { TAB_KEYS } from '../constants';
import { MapContext } from '../MapContext';
import { ScrollRestoration } from '../SidebarScrollContext';
import { trackEventFactory, PATROL_LIST_ITEM_CATEGORY } from '../utils/analytics';

import DetailViewLoader from '../SideBar/DetailViewLoader';
import PatrolListItem from '../PatrolListItem';
import PatrolListSkeleton from './PatrolListSkeleton';

import * as styles from './styles.module.scss';

const patrolListItemTracker = trackEventFactory(PATROL_LIST_ITEM_CATEGORY);

const ListItem = ({ map, patrol, onItemClick, ref, ...rest }) => {
  const onClick = useCallback(() => {
    patrolListItemTracker.track('Click patrol list item to open patrol modal');
    onItemClick(patrol.id);
  }, [onItemClick, patrol]);

  return <Flipped flipId={patrol.id}>
    <PatrolListItem
      ref={ref}
      onClick={onClick}
      patrol={patrol}
      map={map}
      {...rest} />
  </Flipped>;
};

const PatrolList = ({ patrols = [], loading, onItemClick }) => {
  const map = useContext(MapContext);
  const { t } = useTranslation('patrols', { keyPrefix: 'patrolList' });

  if (loading) {
    return <DetailViewLoader className={styles.loader} label={t('loadingLabel')}>
      <PatrolListSkeleton />
    </DetailViewLoader>;
  }

  return <>
    {!!patrols.length && <ScrollRestoration
        flipKey={patrols}
        element='ul'
        className={styles.patrolList}
        Component={Flipper}
        namespace={TAB_KEYS.PATROLS}
      >
      {patrols.map((item) =>
        <ListItem
          patrol={item}
          map={map}
          key={item.id}
          onItemClick={onItemClick}
        />
      )}
    </ScrollRestoration>}
    {!patrols.length && <div className={styles.emptyMessage} key='no-patrols-to-display'>
      {t('emptyPatrolList')}
    </div>}
  </>;
};

export default memo(PatrolList);
