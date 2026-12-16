import { useTranslation } from 'react-i18next';

import LoadingStatus from '../../LoadingStatus';
import Skeleton from '../../Skeleton';

import * as communityPageStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';
import * as typesListStyles from '../../AddItemButton/AddItemModal/TypesList/styles.module.scss';

// A row of types, since a community long enough to need its search is rare.
const TYPE_LABEL_WIDTHS = ['4.5rem', '6.5rem', '3.75rem', '5.5rem'];

const CommunityPageSkeleton = () => {
  const { t } = useTranslation('components', { keyPrefix: 'communityPage' });

  return <LoadingStatus
    className={`${communityPageStyles.communityPage} ${styles.communityPageSkeleton}`}
    data-testid="communityPageSkeleton"
    label={t('loadingLabel')}
  >
    <div aria-hidden="true" className={styles.content}>
      <Skeleton className={styles.heading} />

      <div className={typesListStyles.typesContainer}>
        <ul className={typesListStyles.typesList}>
          {TYPE_LABEL_WIDTHS.map((labelWidth) => <li
            className={typesListStyles.typeListItem}
            data-testid="communityPageSkeleton-type"
            key={labelWidth}
          >
            <div className={styles.type}>
              <Skeleton className={styles.typeIcon} />

              <Skeleton className={styles.typeLabel} style={{ width: labelWidth }} />
            </div>
          </li>)}
        </ul>
      </div>
    </div>
  </LoadingStatus>;
};

export default CommunityPageSkeleton;
