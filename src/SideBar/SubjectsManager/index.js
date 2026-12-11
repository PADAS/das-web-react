import { Navigate, Route, Routes } from 'react-router';

import { SUBJECT_GROUPS_PATH_SEGMENT } from './utils/constants';
import { SUBJECTS_CATEGORY, TrackerContext, trackEventFactory } from '../../utils/analytics';
import { TAB_KEYS } from '../../constants';

import SubjectGroup from './SubjectGroup';
import SubjectOverview from './SubjectOverview';
import SubjectsTab from './SubjectsTab';

const subjectsTracker = trackEventFactory(SUBJECTS_CATEGORY);

const SubjectsManager = () => {
  return <TrackerContext.Provider value={subjectsTracker}>
    <Routes>
      <Route element={<SubjectsTab />} index />

      <Route element={<SubjectGroup />} path={`${SUBJECT_GROUPS_PATH_SEGMENT}/:subjectGroupId`} />

      <Route element={<SubjectOverview />} path=":subjectId" />

      <Route element={<Navigate replace to={`/${TAB_KEYS.SUBJECTS}`} />} path="*" />
    </Routes>
  </TrackerContext.Provider>;
};

export default SubjectsManager;
