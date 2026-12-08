import { memo, useContext } from 'react';
import isEmpty from 'lodash/isEmpty';
import { useTranslation } from 'react-i18next';

import {
  calcDisplayNameForSubject,
  getSubjectDefaultDeviceProperty,
  getSubjectLastUpdateTime,
} from '../../../../../utils/subjects';
import { calcUrlForImage } from '../../../../../utils/img';
import { ROW_CONTROL_SELECTOR } from '../../../utils/constants';
import { TAB_KEYS } from '../../../../../constants';
import { TrackerContext } from '../../../../../utils/analytics';
import useNavigate from '../../../../../hooks/useNavigate';

import DateTime from '../../../../../DateTime';
import Link from '../../../../../Link';
import SubjectsMapActions from '../../../SubjectsMapActions';
import SubjectsVisibilityCheckbox from '../../../SubjectsVisibilityCheckbox';

import * as styles from './styles.module.scss';

const SubjectTreeLeaf = ({ level, subject }) => {
  const { t } = useTranslation('subjects', { keyPrefix: 'subjectsManager.subjectsTab.subjectTree' });

  const navigate = useNavigate();

  const tracker = useContext(TrackerContext);

  const defaultDeviceProperty = getSubjectDefaultDeviceProperty(subject);
  const subjectPath = `/${TAB_KEYS.SUBJECTS}/${subject.id}`;
  const subjects = [subject];

  // The row's controls act on it in place, and its menus open through portals
  // from outside the row.
  const onRowClick = (event) => {
    if (event.currentTarget.contains(event.target) && !event.target.closest(ROW_CONTROL_SELECTOR)) {
      navigate(subjectPath);

      tracker.track('Open a subject');
    }
  };

  return <li className={styles.subjectTreeLeaf} onClick={onRowClick} style={{ '--subject-tree-level': level }}>
    <SubjectsVisibilityCheckbox
      aria-label={t('visibilityCheckboxLabel', { name: calcDisplayNameForSubject(subject) })}
      subjects={subjects}
    />

    <span aria-hidden="true" className={styles.icon}>
      {!!subject.image_url && <img alt="" src={calcUrlForImage(subject.image_url)} />}
    </span>

    <div className={styles.nameStack}>
      <Link
        className={styles.name}
        onClick={() => tracker.track('Open a subject')}
        title={calcDisplayNameForSubject(subject)}
        to={subjectPath}
      >
        {calcDisplayNameForSubject(subject)}
      </Link>

      {!isEmpty(defaultDeviceProperty) && <span className={styles.defaultDeviceProperty}>
        {`${defaultDeviceProperty.label}: ${defaultDeviceProperty.value} ${defaultDeviceProperty.units ?? ''}`.trim()}
      </span>}
    </div>

    <DateTime className={styles.lastUpdate} date={getSubjectLastUpdateTime(subject)} />

    <SubjectsMapActions name={calcDisplayNameForSubject(subject)} subjects={subjects} />
  </li>;
};

// The tree rebuilds on every subject update, while the store keeps each
// unchanged subject, so a leaf bails unless its own subject changed.
export default memo(SubjectTreeLeaf);
