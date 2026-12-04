import describeSubjects from '../../utils/describeSubjects';
import { getUniqueSubjectGroupSubjectIDs } from '../../../utils/subjects';
import { hideSubjectsFromAtlas, showSubjectsFromAtlas } from '../../../ducks/map-layer-filter';
import { selectHydratedSubjectGroupsWithLastPositionTime } from '../../../selectors/subjects';
import { SYSTEM_CONFIG_FLAGS } from '../../../constants';
import toolResult from '../../utils/toolResult';

// Ids outside the user's subject groups are left out, so a mistyped one
// cannot hide every subject.
const setSubjectsVisibility = (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.SUBJECTS)) return context.refuse('subjects are turned off on this site');

  const groupSubjectIds = getUniqueSubjectGroupSubjectIDs(
    ...selectHydratedSubjectGroupsWithLastPositionTime(context.getState())
  );
  const knownIds = new Set([...groupSubjectIds, ...Object.keys(context.getState().data.subjectStore)]);
  const requestedIds = params.only ?? params.hide ?? params.show;
  const ids = requestedIds.filter((id) => knownIds.has(id));
  const unknownIds = requestedIds.filter((id) => !knownIds.has(id));
  const unknownText = unknownIds.length ? ` Not found: ${unknownIds.join(', ')}.` : '';

  if (!ids.length) return context.refuse(`no subject was found for ${unknownIds.join(', ')}`);

  if (params.hide) {
    context.dispatch(hideSubjectsFromAtlas(...ids));

    return toolResult(`Hid ${describeSubjects(ids)} on the map until the page reloads.${unknownText}`);
  }

  if (params.show) {
    context.dispatch(showSubjectsFromAtlas(...ids));

    return toolResult(`Showed ${describeSubjects(ids)} on the map until the page reloads.${unknownText}`);
  }

  const shownIds = new Set(ids);
  const idsToHide = groupSubjectIds.filter((id) => !shownIds.has(id));

  context.dispatch(showSubjectsFromAtlas(...ids));
  if (idsToHide.length) context.dispatch(hideSubjectsFromAtlas(...idsToHide));

  return toolResult(`Showed only ${describeSubjects(ids)} on the map until the page reloads.${unknownText}`);
};

export default setSubjectsVisibility;
