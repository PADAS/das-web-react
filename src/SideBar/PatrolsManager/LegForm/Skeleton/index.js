import Skeleton from '../../../../Skeleton';

import * as legFormStyles from '../styles.module.scss';
import * as patrolTypeFieldStyles from '../PatrolTypeField/styles.module.scss';
import * as staticFieldsStyles from '../StaticFields/styles.module.scss';
import * as styles from './styles.module.scss';

const LegFormSkeleton = ({ className = '', isFirstLeg = false, ...otherProps }) => {
  const renderCheckbox = (labelClassName, isHidden = false) => <div
    className={`${staticFieldsStyles.checkboxWrapper} ${isHidden ? staticFieldsStyles.hidden : ''}`}
    data-testid="legFormSkeleton-checkbox"
  >
    <Skeleton className={styles.checkbox} />

    <Skeleton className={`${styles.label} ${labelClassName}`} />
  </div>;

  const renderField = (labelClassName, input = <Skeleton className={styles.input} />) => <div
    className={staticFieldsStyles.field}
    data-testid="legFormSkeleton-field"
  >
    <Skeleton className={`${styles.label} ${labelClassName}`} />

    {input}
  </div>;

  const renderDateTimeInputs = () => <div className={staticFieldsStyles.dateTimeInputs}>
    <Skeleton className={`${styles.input} ${staticFieldsStyles.datePicker}`} />

    <Skeleton className={`${styles.input} ${styles.timePicker}`} />
  </div>;

  return <div className={`${legFormStyles.legForm} ${className}`} {...otherProps}>
    <div className={legFormStyles.section}>
      <div className={staticFieldsStyles.staticFields}>
        <div className={staticFieldsStyles.columns}>
          <div className={staticFieldsStyles.column}>
            {renderField(styles.startTimeLabel, renderDateTimeInputs())}

            {renderCheckbox(styles.autoStartLabel, !isFirstLeg)}

            {renderField(styles.startLocationLabel)}
          </div>

          <div className={staticFieldsStyles.column}>
            {renderField(styles.endTimeLabel, renderDateTimeInputs())}

            {renderCheckbox(styles.autoEndLabel)}

            {renderField(styles.endLocationLabel)}
          </div>
        </div>

        <div className={staticFieldsStyles.columns}>
          <div className={staticFieldsStyles.column}>
            {renderField(styles.teamLabel)}

            {renderField(styles.teamMembersLabel)}
          </div>

          <div className={staticFieldsStyles.column}>
            {renderField(styles.teamLeadLabel)}

            {renderField(styles.assetsLabel)}
          </div>
        </div>
      </div>
    </div>

    {/* An empty universal fields form still adds its gap here. */}
    <div className={`${legFormStyles.section} ${styles.patrolTypeSection}`}>
      <div className={patrolTypeFieldStyles.patrolTypeField} data-testid="legFormSkeleton-field">
        <Skeleton className={`${styles.label} ${styles.patrolTypeLabel}`} />

        <Skeleton className={styles.input} />
      </div>
    </div>
  </div>;
};

export default LegFormSkeleton;
