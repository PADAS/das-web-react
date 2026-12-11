import Skeleton from '../../../Skeleton';

import * as styles from './styles.module.scss';

const MESSAGES = [
  { actionCount: 4, isFromUser: false, lineWidths: ['100%', '60%'] },
  { actionCount: 1, isFromUser: true, lineWidths: ['100%'] },
  { actionCount: 4, isFromUser: false, lineWidths: ['100%', '100%', '40%'] },
];

// Atlas draws its chat inside its own frame, so its layout is drawn here.
const OtusTabSkeleton = ({ className = '', ...otherProps }) => <div
  aria-hidden="true"
  className={`${styles.otusTabSkeleton} ${className}`}
  data-testid="otusTabSkeleton"
  {...otherProps}
>
  <div className={styles.messages}>
    {MESSAGES.map((message, messageIndex) => <div
      className={`${styles.message} ${message.isFromUser ? styles.fromUser : ''}`}
      key={messageIndex}
    >
      {message.lineWidths.map((lineWidth, lineIndex) => <Skeleton
        className={styles.line}
        key={lineIndex}
        style={{ width: lineWidth }}
      />)}

      <span className={styles.actions}>
        {Array.from({ length: message.actionCount }, (_, actionIndex) => <Skeleton
          className={styles.action}
          key={actionIndex}
        />)}
      </span>
    </div>)}
  </div>

  <div className={styles.composer}>
    <span className={styles.composerField} />

    <Skeleton className={styles.composerSendButton} />
  </div>

  <div className={styles.disclaimer}>
    <Skeleton className={styles.disclaimerText} />
  </div>
</div>;

export default OtusTabSkeleton;
