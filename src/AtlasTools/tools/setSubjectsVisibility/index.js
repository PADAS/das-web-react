import describeSubjects from '../../utils/describeSubjects';
import { getUniqueSubjectGroupSubjectIDs } from '../../../utils/subjects';
import { hideSubjectsFromAtlas, showSubjectsFromAtlas } from '../../../ducks/map-layer-filter';
import { selectHydratedSubjectGroupsWithLastPositionTime } from '../../../selectors/subjects';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

const setSubjectsVisibility = (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.SUBJECTS)) return context.refuse('subjects are turned off on this site');

  if (params.hide) {
    context.dispatch(hideSubjectsFromAtlas(...params.hide));

    return toolResult(`Hid ${describeSubjects(params.hide)} on the map until the page reloads.`);
  }

  if (params.show) {
    context.dispatch(showSubjectsFromAtlas(...params.show));

    return toolResult(`Showed ${describeSubjects(params.show)} on the map until the page reloads.`);
  }

  const shownIds = new Set(params.only);
  const subjectGroups = selectHydratedSubjectGroupsWithLastPositionTime(context.getState());
  const idsToHide = getUniqueSubjectGroupSubjectIDs(...subjectGroups)
    .filter((id) => !shownIds.has(id));

  context.dispatch(showSubjectsFromAtlas(...params.only));
  if (idsToHide.length) context.dispatch(hideSubjectsFromAtlas(...idsToHide));

  return toolResult(`Showed only ${describeSubjects(params.only)} on the map until the page reloads.`);
};

export default setSubjectsVisibility;
