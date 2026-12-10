import * as styles from './styles.module.scss';

const OtusTipAnimation = ({ agentMessage, userMessage }) => <div className={styles.conversation}>
  <p className={`${styles.message} ${styles.userMessage}`}>{userMessage}</p>

  <p className={`${styles.message} ${styles.agentMessage}`}>{agentMessage}</p>
</div>;

export default OtusTipAnimation;
