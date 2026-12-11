import { useSelector } from 'react-redux';

import { isGearSubjectSubtype } from '../../utils/subjects';
import { PREVIEW_FEATURES, SUBJECT_FEATURE_CONTENT_TYPE, SYSTEM_CONFIG_FLAGS } from '../../constants';
import { usePreviewFeature } from '..';

const useHasSubjectPage = (subject) => {
  const isSubjectSchemasEnabled = usePreviewFeature(PREVIEW_FEATURES.SUBJECT_SCHEMAS);

  const isSubjectsEnabled = useSelector((state) => state.view.systemConfig?.[SYSTEM_CONFIG_FLAGS.SUBJECTS]);

  // Gear has no subject page, and a reporter or a team lead may be a user.
  return isSubjectsEnabled
    && isSubjectSchemasEnabled
    && !!subject?.id
    && !isGearSubjectSubtype(subject)
    && (!subject.content_type || subject.content_type === SUBJECT_FEATURE_CONTENT_TYPE);
};

export default useHasSubjectPage;
