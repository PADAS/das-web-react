import { useContext } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { hideSubjects, showSubjects } from '../../../ducks/map-layer-filter';
import { selectHiddenSubjectIDSet } from '../../../selectors/subjects';
import { TrackerContext } from '../../../utils/analytics';

import SelectionCheckbox from '../../../FeedTable/SelectionCheckbox';

const SubjectsVisibilityCheckbox = ({ subjects, ...otherProps }) => {
  const dispatch = useDispatch();

  // Each row reads only its own count, so hiding a subject re-renders the
  // rows it changed rather than the whole list.
  const hiddenSubjectCount = useSelector((state) => {
    const hiddenSubjectIDSet = selectHiddenSubjectIDSet(state);

    return subjects.filter((subject) => hiddenSubjectIDSet.has(subject.id)).length;
  });

  const tracker = useContext(TrackerContext);

  const onChange = (event) => {
    const subjectIds = subjects.map((subject) => subject.id);

    if (event.target.checked) {
      dispatch(showSubjects(...subjectIds));

      tracker.track('Show subjects on the map', `${subjectIds.length}`);
    } else {
      dispatch(hideSubjects(...subjectIds));

      tracker.track('Hide subjects on the map', `${subjectIds.length}`);
    }
  };

  return <SelectionCheckbox
    checked={hiddenSubjectCount === 0}
    isIndeterminate={hiddenSubjectCount > 0 && hiddenSubjectCount < subjects.length}
    onChange={onChange}
    {...otherProps}
  />;
};

export default SubjectsVisibilityCheckbox;
