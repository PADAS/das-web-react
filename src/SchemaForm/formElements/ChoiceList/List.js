import { useCallback, useMemo } from 'react';
import { useSelector } from 'react-redux';

import { getChoiceListSubject } from '../../../utils/subjects';
import getDisplayableChoiceListOptions from '../../../utils/form-schemas/getDisplayableChoiceListOptions';

import SelectListGroup from '../../../SelectListGroup';
import ViewSubjectLink from '../../../ViewSubjectLink';

import * as styles from './styles.module.scss';

const List = ({ details, onChange, ...otherProps }) => {
  const subjectStore = useSelector((state) => state.data.subjectStore);

  const options = useMemo(
    () => getDisplayableChoiceListOptions(details.options),
    [details.options]
  );

  // Only the chosen subjects link to their pages, as a dropdown links its
  // value, so a long list of subjects doubles none of its tab stops.
  const renderSubjectLink = useCallback((option, isChecked) => isChecked && <ViewSubjectLink
    className={styles.listSubjectLink}
    subject={getChoiceListSubject(subjectStore, option.value)}
    subjectName={option.display}
  />, [subjectStore]);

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
