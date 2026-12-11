import { useMemo } from 'react';
import Select, { components } from 'react-select';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { ReactComponent as CheckIcon } from '../../../common/images/icons/check-light.svg';

import { BOOTSTRAP_DEFAULTS } from '../../../constants';
import { getChoiceListSubject } from '../../../utils/subjects';
import getDisplayableChoiceListOptions from '../../../utils/form-schemas/getDisplayableChoiceListOptions';
import { themeReactSelect } from '../../../utils/colors';

import SubjectLink from '../../../SubjectLink';
import ViewSubjectLink from '../../../ViewSubjectLink';

import * as styles from './styles.module.scss';

const IndicatorSeparator = () => null;

// The select would open its menu on a press inside it and remove a chip on
// Backspace, so a chip's link keeps those events to itself.
const stopEventPropagation = (event) => event.stopPropagation();

const SubjectMultiValueLabel = ({ children, data, ...otherProps }) => {
  const subjectStore = useSelector((state) => state.data.subjectStore);

  return <components.MultiValueLabel data={data} {...otherProps}>
    <SubjectLink
      className={styles.chipSubjectLink}
      onKeyDown={stopEventPropagation}
      onMouseDown={stopEventPropagation}
      onTouchEnd={stopEventPropagation}
      subject={getChoiceListSubject(subjectStore, data.value)}
    >
      {children}
    </SubjectLink>
  </components.MultiValueLabel>;
};

const SUBJECT_COMPONENTS = { MultiValueLabel: SubjectMultiValueLabel };

const Input = ({ selectProps, ...otherProps }) => <components.Input
  selectProps={selectProps}
  {...otherProps}
  aria-describedby={selectProps['aria-describedby']}
  aria-required={selectProps['aria-required']}
/>;

const Option = ({ className = '', data, innerProps, isSelected, isMulti, ...restProps }) => <components.Option
    className={`${className} ${styles.option}`}
    data={data}
    innerProps={{ ...innerProps, title: data.label }}
    isMulti={isMulti}
    {...restProps}
  >
  {isSelected && !isMulti && <CheckIcon className={styles.checkMark} />}

  <div className={`${styles.optionLabel} ${ !isMulti && !isSelected && styles.singleOption }`}>
    <span className={styles.display} title={data.label}>{data.label}</span>

    {data.description && <span className={styles.description} title={data.description}>{data.description}</span>}
  </div>
</components.Option>;

const Dropdown = ({ details, disabled, id, invalid, onChange, readOnly, value, ...otherProps }) => {
  const { t } = useTranslation('components', { keyPrefix: 'choiceList' });

  const subjectStore = useSelector((state) => state.data.subjectStore);

  const options = useMemo(
    () => getDisplayableChoiceListOptions(details.options)
      .map((option) => ({
        description: option.description,
        label: option.display,
        value: option.value,
      })),
    [details.options]
  );

  const selectedValue = useMemo(
    () => details.multiple
      ? options.filter((option) => value.includes(option.value))
      : options.find((item) => item.value === value),
    [details.multiple, options, value]
  );

  const onSelectChange = (newValue) => {
    const isValueEmpty = details.multiple ? newValue.length === 0 : !newValue;
    if (isValueEmpty) {
      return onChange(undefined);
    }

    return onChange(details.multiple ? newValue.map((option) => option.value) : newValue.value);
  };

  return <div className={styles.dropdown}>
    <Select
      classNames={{
        clearIndicator: () => styles.clearIndicator,
        control: (state) => styles.control
          + (invalid ? ` ${styles.dropdownError}` : '')
          + (state.isFocused ? ` ${styles.controlFocused}` : '')
          + (readOnly ? ` ${styles.readOnly}` : ''),
        dropdownIndicator: readOnly ? undefined : () => styles.cursorPointer,
        indicatorsContainer: () => styles.indicatorContainer
          + (invalid ? ` ${styles.caretError}` : '')
          + (readOnly ? ` ${styles.readOnly}` : ''),
        multiValue: () => styles.multiValue,
        multiValueRemove: () => `${styles.multiValueRemove} ${readOnly ? styles.readOnly : ''}`,
        noOptionsMessage: () => styles.noOptionsMessage,
        option: (state) => `${readOnly ? '' : styles.cursorPointer} ${state.isSelected ? styles.optionSelected : ''} ${
          state.isFocused ? styles.optionFocused : ''}`,
        placeholder: () => invalid && styles.error,
      }}
      components={{
        IndicatorSeparator,
        Input,
        Option,
        ...(details.hasSubjectOptions && SUBJECT_COMPONENTS),
      }}
      inputId={id}
      isClearable={!readOnly}
      isDisabled={disabled}
      isMulti={details.multiple}
      isSearchable={!readOnly}
      menuIsOpen={readOnly ? false : undefined}
      menuPlacement="auto"
      menuPortalTarget={document.body}
      menuShouldScrollIntoView
      noOptionsMessage={() => t('select.noOptionsMessage')}
      onChange={readOnly ? undefined : onSelectChange}
      options={options}
      placeholder={details.hint}
      styles={{ menuPortal: (base) => ({ ...base, zIndex: BOOTSTRAP_DEFAULTS.MODAL_ZINDEX + 1 }) }}
      theme={themeReactSelect}
      value={selectedValue}
      {...otherProps}
    />

    {details.hasSubjectOptions && !details.multiple && <ViewSubjectLink
      subject={getChoiceListSubject(subjectStore, value)}
      subjectName={selectedValue?.label}
    />}
  </div>;
};

export default Dropdown;
