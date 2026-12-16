import { useMemo } from 'react';

import getDisplayableChoiceListOptions from '../../../utils/form-schemas/getDisplayableChoiceListOptions';
import useChoiceListSubject from '../../../hooks/useChoiceListSubject';

import SelectListGroup from '../../../SelectListGroup';
import ViewSubjectLink from '../../../ViewSubjectLink';

import * as styles from './styles.module.scss';

const OptionSubjectLink = ({ option }) => {
  const subject = useChoiceListSubject(option.value);

  return <ViewSubjectLink className={styles.listSubjectLink} subject={subject} subjectName={option.display} />;
};

// Only the chosen subjects link to their pages, as a dropdown links its
// value, so a long list of subjects doubles none of its tab stops.
const renderSubjectLink = (option, isChecked) => isChecked && <OptionSubjectLink option={option} />;

const List = ({ details, onChange, ...otherProps }) => {
  const options = useMemo(
    () => getDisplayableChoiceListOptions(details.options),
    [details.options]
  );

  const onSelectListGroupChange = (newValue) => {
    const isValueEmpty = details.multiple ? newValue.length === 0 : !newValue;

    return onChange(isValueEmpty ? undefined : newValue);
  };

  return <SelectListGroup
    getOptionLabel={(option) => option.display}
    getOptionValue={(option) => option.value}
    isMulti={details.multiple}
    onChange={onSelectListGroupChange}
    options={options}
    renderOptionAction={details.hasSubjectOptions ? renderSubjectLink : undefined}
    {...otherProps}
  />;
};

export default List;
