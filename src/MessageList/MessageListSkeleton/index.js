import { MESSAGE_LIST_TYPES } from '../';

import Skeleton from '../../Skeleton';

import * as messageListStyles from '../styles.module.scss';
import * as styles from './styles.module.scss';

// Bubbles per sender in a thread, oldest first, alternating who sent them.
const THREAD_GROUP_BUBBLE_COUNTS = [2, 1, 1, 2];
// Messages per day in the summary, newest day first.
const SUMMARY_GROUP_MESSAGE_COUNTS = [2, 1, 2];
const MESSAGE_WIDTHS = ['60%', '40%', '75%', '50%', '65%'];
const NAME_WIDTHS = ['4em', '5.5em', '3.5em', '5em', '4.5em'];

const renderDivider = (isReverse) => <div
  className={`${messageListStyles.dividerTitle} ${isReverse ? messageListStyles.reverse : ''}`}
  data-testid="messageListSkeleton-divider"
>
  <span>
    {/* The divider styles its span as a label on a line with no height. */}
    <Skeleton className={styles.dividerDate} />
  </span>
</div>;

const renderSummaryMessage = (index) => <li
  className={messageListStyles.hasImage}
  data-testid="messageListSkeleton-message"
  key={index}
>
  <div className={messageListStyles.senderDetails}>
    <Skeleton className={styles.summaryIcon} />

    <Skeleton className={styles.summaryName} style={{ width: NAME_WIDTHS[index % NAME_WIDTHS.length] }} />
  </div>

  <div className={messageListStyles.messageDetails}>
    <Skeleton className={styles.summaryText} style={{ width: MESSAGE_WIDTHS[index % MESSAGE_WIDTHS.length] }} />
  </div>

  <div className={`${messageListStyles.messageTime} ${styles.time}`}>
    <Skeleton className={styles.date} />

    <Skeleton className={styles.timeAgo} />
  </div>
</li>;

// Rebuilds the list's own markup and classes, so every spacing matches it.
const MessageListSkeleton = ({
  className = '',
  isReverse = false,
  type = MESSAGE_LIST_TYPES.GENERAL,
  ...otherProps
}) => {
  const isSummary = type === MESSAGE_LIST_TYPES.SUMMARY;

  return <div
    aria-hidden="true"
    className={`${styles.messageListSkeleton} ${isReverse ? styles.reverse : ''}`}
    data-testid="messageListSkeleton"
    {...otherProps}
  >
    <ul
      className={`${messageListStyles.messageHistory} ${isSummary ? messageListStyles.summaryList : ''} ${className}`}
    >
      {isSummary
        ? SUMMARY_GROUP_MESSAGE_COUNTS.map((messageCount, groupIndex) => <li key={groupIndex}>
          {renderDivider(false)}

          <ul>
            {Array.from({ length: messageCount }, (_, index) => renderSummaryMessage(groupIndex * 2 + index))}
          </ul>
        </li>)
        : THREAD_GROUP_BUBBLE_COUNTS.map((bubbleCount, groupIndex) => <li key={groupIndex}>
          {!isReverse && renderDivider(false)}

          <ul>
            <li
              className={groupIndex % 2 ? `${messageListStyles.outgoingMessage} ${styles.outgoing}` : ''}
              data-testid="messageListSkeleton-senderGroup"
            >
              <div className={messageListStyles.senderDetails}>
                <Skeleton className={styles.threadIcon} />

                <Skeleton
                  className={styles.threadName}
                  style={{ width: NAME_WIDTHS[groupIndex % NAME_WIDTHS.length] }}
                />
              </div>

              <ul>
                {Array.from({ length: bubbleCount }, (_, index) => <li
                  data-testid="messageListSkeleton-bubble"
                  key={index}
                >
                  <Skeleton className={styles.bubble} />
                </li>)}
              </ul>
            </li>
          </ul>

          {isReverse && renderDivider(true)}
        </li>)}
    </ul>
  </div>;
};

export default MessageListSkeleton;
