import * as styles from './styles.module.scss';

const OtusTipAnimation = ({ agentMessage, label, userMessage }) => <div
  aria-label={label}
  className={styles.conversation}
  role="group"
>
  <p className={`${styles.message} ${styles.userMessage}`}>{userMessage}</p>

  <p className={`${styles.message} ${styles.agentMessage}`}>{agentMessage}</p>
</div>;

export default OtusTipAnimation;
