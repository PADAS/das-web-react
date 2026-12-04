import mergeDateRange from '../../utils/mergeDateRange';
import { NAVIGATION_OUTCOMES } from '../../utils/createToolContext';
import { SYSTEM_CONFIG_FLAGS, TAB_KEYS } from '../../../constants';
import { TOOL_STATUSES } from '../../utils/constants';
import toolResult from '../../utils/toolResult';
import { updatePatrolFilter } from '../../../ducks/patrol-filter';

const RESULTS_BY_NAVIGATION_OUTCOME = {
  [NAVIGATION_OUTCOMES.BLOCKED]: () => toolResult(
    'Set the Patrols filter, but did not open the Patrols feed, as the open record has unsaved edits.'
  ),
  [NAVIGATION_OUTCOMES.OPENED]: () => toolResult('Set the Patrols filter and opened the Patrols feed.'),
  [NAVIGATION_OUTCOMES.REDIRECTED]: () => toolResult(
    'Set the Patrols filter, but the Patrols feed did not open.',
    TOOL_STATUSES.FAILED
  ),
};

const filterPatrols = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT) || !context.getEnvironment().canReadPatrols) {
    return context.refuse('patrols are turned off on this site, or this user may not read them');
  }

  const filter = {};
  if (params.since !== undefined || params.until !== undefined) {
    const merged = mergeDateRange(context.getState().data.patrolFilter.filter.date_range, params);
    if (merged.isReversed) {
      return context.refuse(
        `the date range would end (${merged.dateRange.upper}) before it starts (${merged.dateRange.lower}); `
          + 'give until, or until: null'
      );
    }

    filter.date_range = merged.dateRange;
  }
  if (params.leaders) filter.tracked_by = params.leaders;
  if (params.patrol_types) filter.patrol_type = params.patrol_types;
  if (params.text !== undefined) filter.text = params.text;

  context.dispatch(updatePatrolFilter({ filter, ...(params.status && { status: params.status }) }));

  if (params.open === false) return toolResult('Set the Patrols filter.');

  return RESULTS_BY_NAVIGATION_OUTCOME[await context.navigateTo(`/${TAB_KEYS.PATROLS}`)]();
};

export default filterPatrols;
