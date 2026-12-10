import * as styles from './styles.module.scss';

const SelectionCheckbox = ({ isIndeterminate = false, ...otherProps }) => <input
  className={styles.selectionCheckbox}
  ref={(element) => {
    if (element) {
      element.indeterminate = isIndeterminate;
    }
  }}
  type="checkbox"
  {...otherProps}
/>;

export default SelectionCheckbox;
