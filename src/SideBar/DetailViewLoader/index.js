import FormFieldsSkeleton from '../FormFieldsSkeleton';
import Skeleton from '../../Skeleton';

import * as styles from './styles.module.scss';

const ACTIVITY_STAT_COUNT = 5;
const CHAT_BUBBLE_LINE_WIDTHS = [['100%', '60%'], ['100%'], ['100%', '100%', '40%']];
const DETAIL_HEADER_BY_VARIANT = {
  eventDetail: { actionCount: 3, hasSerialNumber: true },
  legDetail: { actionCount: 5, hasSerialNumber: true },
  legForm: { actionCount: 1, hasSerialNumber: false },
  patrolDetail: { actionCount: 5, hasSerialNumber: true },
};
const EVENT_SECTION_LINK_COUNT = 2;
const FOOTER_BUTTONS_BY_VARIANT = {
  eventDetail: { left: ['footerButton', 'footerWideButton'], right: ['footerSplitButton'] },
  legDetail: { left: ['footerButton', 'footerWideButton'], right: ['footerButton', 'footerButton'] },
  legForm: { left: [], right: ['footerButton', 'footerButton'] },
  patrolDetail: { left: ['footerButton', 'footerWideButton'], right: ['footerButton'] },
};
const FEED_ROW_DETAILS_WIDTHS = ['20%', '45%', '30%', '50%', '25%', '40%', '35%', '45%'];
const FEED_ROW_TITLE_WIDTHS = ['55%', '40%', '65%', '45%', '60%', '35%', '50%', '70%'];
const LAYERS_ROW_NAME_WIDTHS = ['35%', '50%', '28%', '45%', '32%', '55%', '40%', '25%'];
const LEG_SCHEMA_FORM_COUNT = 2;
const LEG_TABLE_COLUMN_COUNT = 4;

const FEED_ACTION_COUNT_BY_VARIANT = { eventFeed: 2, linkTargetFeed: 1, patrolFeed: 3 };

const renderDetailHeader = (variant) => <div className={styles.detailHeader}>
  <div className={styles.detailTopBar}>
    <Skeleton className={styles.detailBreadcrumb} />

    <div className={styles.detailTopActions}>
      {Array.from({ length: DETAIL_HEADER_BY_VARIANT[variant].actionCount }, (_, index) => <Skeleton
        className={styles.detailTopAction}
        key={index}
        shape="block"
      />)}
    </div>
  </div>

  <div className={styles.detailTitleBar}>
    <Skeleton className={styles.detailIcon} shape="block" />

    {DETAIL_HEADER_BY_VARIANT[variant].hasSerialNumber && <Skeleton className={styles.detailSerialNumber} />}

    <div className={styles.detailTitleStack}>
      <Skeleton className={styles.detailTitle} />

      {DETAIL_HEADER_BY_VARIANT[variant].hasSerialNumber && <Skeleton className={styles.detailSubtitle} />}
    </div>

    <Skeleton className={styles.detailStatePill} />
  </div>
</div>;

const renderDetailFooter = (variant) => <div className={styles.detailFooter}>
  {['left', 'right'].map((side) => <div className={styles.detailFooterActions} key={side}>
    {FOOTER_BUTTONS_BY_VARIANT[variant][side].map((buttonClassName, index) => <Skeleton
      className={`${styles.detailFooterButton} ${styles[buttonClassName]}`}
      key={index}
      shape="block"
    />)}
  </div>)}
</div>;

const renderSectionTitle = ({ hasIcon = false } = {}) => <div className={styles.detailSectionTitle}>
  {hasIcon && <Skeleton className={styles.detailSectionTitleIcon} shape="block" />}

  <Skeleton className={styles.detailSectionTitleText} />
</div>;

const renderActivitySection = () => <div className={`${styles.detailSection} ${styles.activitySection}`}>
  <div className={styles.activityHeader}>
    {renderSectionTitle()}

    <div className={styles.activityHeaderActions}>
      <Skeleton className={styles.activitySortLabel} />

      <Skeleton className={styles.activitySortButton} shape="block" />

      <Skeleton className={styles.activityExpandButton} shape="block" />
    </div>
  </div>

  <div className={styles.activityStats}>
    {Array.from({ length: ACTIVITY_STAT_COUNT }, (_, index) => <div className={styles.activityStat} key={index}>
      <Skeleton className={styles.activityStatLabel} />

      <Skeleton className={styles.activityStatValue} />
    </div>)}
  </div>

  <div className={styles.activityList} />
</div>;

const renderDetail = (variant, body) => <>
  {renderDetailHeader(variant)}

  <div className={styles.detailBody}>{body}</div>

  {renderDetailFooter(variant)}
</>;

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
  eventDetail: () => renderDetail('eventDetail', <>
    <div className={styles.eventSectionLinks}>
      {Array.from({ length: EVENT_SECTION_LINK_COUNT }, (_, index) => <div className={styles.eventSectionLink} key={index}>
        <Skeleton className={styles.eventSectionLinkIcon} shape="block" />

        <Skeleton className={styles.eventSectionLinkLabel} />
      </div>)}
    </div>

    <div className={styles.eventSections}>
      <div className={styles.detailSection}>
        {renderSectionTitle({ hasIcon: true })}

        <FormFieldsSkeleton />
      </div>

      <div className={styles.detailSection}>
        <FormFieldsSkeleton />
      </div>

      <div className={styles.detailSection}>
        {renderSectionTitle({ hasIcon: true })}
      </div>
    </div>
  </>),
  eventFeed: () => renderFeedRows('eventFeed'),
  featureLayers: () => <>
    {renderLayersAllRow()}

    {renderLayersRows()}
  </>,
  legDetail: () => renderDetail('legDetail', <>
    <div className={styles.detailSection}>
      <FormFieldsSkeleton fieldCount={6} isReadOnly />
    </div>

    {Array.from({ length: LEG_SCHEMA_FORM_COUNT }, (_, index) => <div className={styles.detailSection} key={index}>
      <FormFieldsSkeleton isReadOnly />
    </div>)}

    {renderActivitySection()}
  </>),
  legForm: () => renderDetail('legForm', <>
    <div className={styles.detailSection}>
      <FormFieldsSkeleton fieldCount={2} />

      <div className={styles.legFormCheckboxes}>
        {Array.from({ length: 2 }, (_, index) => <div className={styles.legFormCheckbox} key={index}>
          <Skeleton className={styles.legFormCheckboxBox} shape="block" />

          <Skeleton className={styles.legFormCheckboxLabel} />
        </div>)}
      </div>

      <FormFieldsSkeleton className={styles.legFormStaticFields} fieldCount={6} />
    </div>

    <div className={styles.detailSection}>
      <FormFieldsSkeleton />
    </div>

    <div className={styles.detailSection}>
      <FormFieldsSkeleton fieldCount={1} />
    </div>
  </>),
  linkTargetFeed: () => renderFeedRows('linkTargetFeed'),
  patrolDetail: () => renderDetail('patrolDetail', <>
    <div className={styles.patrolTabs}>
      <Skeleton className={styles.patrolTab} />

      <Skeleton className={styles.patrolTab} />
    </div>

    <div className={styles.patrolOverview}>
      <div className={styles.legTable}>
        {['legTableHeader', 'legTableRow'].map((rowClassName) => <div className={styles[rowClassName]} key={rowClassName}>
          {Array.from({ length: LEG_TABLE_COLUMN_COUNT }, (_, index) => <Skeleton key={index} />)}
        </div>)}
      </div>

      <Skeleton className={styles.newLegButton} shape="block" />
    </div>

    {renderActivitySection()}
  </>),
  patrolFeed: () => renderFeedRows('patrolFeed'),
  subjectLayers: () => renderLayersRows(),
};

const DetailViewLoader = ({ className = '', label, variant, ...otherProps }) => <div
    className={`${styles.detailViewLoader} ${styles[variant]} ${className}`}
    role="status"
    {...otherProps}
  >
  {SKELETON_BY_VARIANT[variant]()}

  <span className="sr-only">{label}</span>
</div>;

export default DetailViewLoader;
