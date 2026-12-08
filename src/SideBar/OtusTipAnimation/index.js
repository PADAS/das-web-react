import { ReactComponent as ChatLinkIcon } from '../../common/images/icons/chat-link.svg';
import { ReactComponent as CommentIcon } from '../../common/images/icons/comment.svg';
import { ReactComponent as ThumbDownIcon } from '../../common/images/icons/thumb-down.svg';
import { ReactComponent as ThumbUpIcon } from '../../common/images/icons/thumb-up.svg';

import * as styles from './styles.module.scss';

// A short conversation with Atlas for the Otus tip. The messages are real text,
// so they follow the user's language and browser translation.
const OtusTipAnimation = ({ agentMessage, userMessage }) => <div className={styles.conversation}>
  <div className={`${styles.message} ${styles.userMessage}`}>
    <p>{userMessage}</p>

    <div className={styles.icons}>
      <ChatLinkIcon aria-hidden="true" />
    </div>
  </div>

  <div className={`${styles.message} ${styles.agentMessage}`}>
    <p>{agentMessage}</p>

    <div className={`${styles.icons} ${styles.feedbackIcons}`}>
      <ThumbUpIcon aria-hidden="true" />
      <ThumbDownIcon aria-hidden="true" />
      <CommentIcon aria-hidden="true" />
      <ChatLinkIcon aria-hidden="true" />
    </div>
  </div>
</div>;

export default OtusTipAnimation;
