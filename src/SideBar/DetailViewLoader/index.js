import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const CHAT_BUBBLE_LINE_WIDTHS = [['100%', '60%'], ['100%'], ['100%', '100%', '40%']];
const DETAIL_FIELD_VALUE_WIDTHS = ['100%', '60%', '100%', '80%', '45%'];
const FEED_ROW_DETAILS_WIDTHS = ['20%', '45%', '30%', '50%', '25%', '40%', '35%', '45%'];
const FEED_ROW_TITLE_WIDTHS = ['55%', '40%', '65%', '45%', '60%', '35%', '50%', '70%'];
const LAYERS_ROW_NAME_WIDTHS = ['35%', '50%', '28%', '45%', '32%', '55%', '40%', '25%'];

const FEED_ACTION_COUNT_BY_VARIANT = { eventFeed: 2, linkTargetFeed: 1, patrolFeed: 3 };

const renderFeedRows = (variant) => FEED_ROW_TITLE_WIDTHS.map((titleWidth, rowIndex) => <div
  className={styles.feedRow}
  key={rowIndex}
>
  <Skeleton className={styles.feedRowIcon} shape="block" />

  <Skeleton className={styles.feedRowSerialNumber} />

  <Skeleton className={styles.feedRowTitle} style={{ width: titleWidth }} />

  <Skeleton className={styles.feedRowDetails} style={{ width: FEED_ROW_DETAILS_WIDTHS[rowIndex] }} />

  <div className={styles.feedRowStatus}>
    <Skeleton className={styles.feedRowStatusTitle} />

    <Skeleton className={styles.feedRowStatusDate} />
  </div>

  <div className={styles.feedRowActions}>
    {Array.from({ length: FEED_ACTION_COUNT_BY_VARIANT[variant] }, (_, actionIndex) => <Skeleton
      className={styles.feedRowAction}
      key={actionIndex}
      shape="block"
    />)}
  </div>
</div>);

const renderLayersAllRow = () => <div className={styles.layersAllRow}>
  <Skeleton className={styles.layersAllRowCheckbox} shape="block" />

  <Skeleton className={styles.layersAllRowLabel} />
</div>;

const renderLayersRows = ({ hasIcon = false, hasJumpButton = false } = {}) => <div className={styles.layersList}>
  {LAYERS_ROW_NAME_WIDTHS.map((nameWidth, index) => <div className={styles.layersRow} key={index}>
    <Skeleton className={styles.layersRowCheckmark} shape="block" />

    {hasIcon && <Skeleton className={styles.layersRowIcon} shape="block" />}

    <Skeleton className={styles.layersRowName} style={{ width: nameWidth }} />

    {hasJumpButton
      ? <Skeleton className={styles.layersRowJumpButton} shape="block" />
      : <Skeleton className={styles.layersRowCaret} shape="block" />}
  </div>)}
</div>;

const SKELETON_BY_VARIANT = {
  analyzerLayers: () => <>
    {renderLayersAllRow()}

    {renderLayersRows({ hasIcon: true, hasJumpButton: true })}
  </>,
  chat: () => <>
    <div className={styles.chatMessages}>
      {CHAT_BUBBLE_LINE_WIDTHS.map((lineWidths, bubbleIndex) => <div
        className={`${styles.chatBubble} ${bubbleIndex % 2 ? styles.user : ''}`}
        key={bubbleIndex}
      >
        {lineWidths.map((lineWidth, lineIndex) => <Skeleton key={lineIndex} style={{ width: lineWidth }} />)}
      </div>)}
    </div>

    <div className={styles.chatComposer}>
      <span className={styles.chatComposerField} />

      <Skeleton className={styles.chatComposerSendButton} shape="block" />
    </div>
  </>,
  detail: () => <>
    <div className={styles.detailHeader}>
      <Skeleton className={styles.detailBreadcrumb} />

      <div className={styles.detailTitleBar}>
        <Skeleton className={styles.detailIcon} shape="block" />

        <Skeleton className={styles.detailTitle} />
      </div>
    </div>

    <div className={styles.detailBody}>
      {DETAIL_FIELD_VALUE_WIDTHS.map((valueWidth, index) => <div className={styles.detailField} key={index}>
        <Skeleton className={styles.detailFieldLabel} />

        <Skeleton shape="block" style={{ width: valueWidth }} />
      </div>)}
    </div>
  </>,
  eventFeed: () => renderFeedRows('eventFeed'),
  featureLayers: () => <>
    {renderLayersAllRow()}

    {renderLayersRows()}
  </>,
  linkTargetFeed: () => renderFeedRows('linkTargetFeed'),
  patrolFeed: () => renderFeedRows('patrolFeed'),
  subjectLayers: () => renderLayersRows(),
};

const DetailViewLoader = ({ className = '', label, variant = 'detail', ...otherProps }) => <div
    className={`${styles.detailViewLoader} ${styles[variant]} ${className}`}
    role="status"
    {...otherProps}
  >
  {SKELETON_BY_VARIANT[variant]()}

  <span className="sr-only">{label}</span>
</div>;

export default DetailViewLoader;
