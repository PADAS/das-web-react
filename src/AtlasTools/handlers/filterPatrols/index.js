import applyFeedFilter from '../../utils/applyFeedFilter';
import { SYSTEM_CONFIG_FLAGS, TAB_KEYS } from '../../../constants';
import { updatePatrolFilter } from '../../../ducks/patrol-filter';

const filterPatrols = (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.PATROL_MANAGEMENT) || !context.getEnvironment().canReadPatrols) {
    return context.refuse('patrols are turned off on this site, or this user may not read them');
  }

  const filter = {};
  if (params.leaders) filter.tracked_by = params.leaders;
  if (params.patrol_types) filter.patrol_type = params.patrol_types;
  if (params.text !== undefined) filter.text = params.text;

  const hasFilterUpdate = !!Object.keys(filter).length || !!params.status;

  return applyFeedFilter(context, params, {
    filterUpdate: hasFilterUpdate && updatePatrolFilter({ filter, ...(params.status && { status: params.status }) }),
    name: 'Patrols',
    otherName: 'Events',
    selectFilter: (state) => state.data.patrolFilter,
    tab: TAB_KEYS.PATROLS,
  });
};

export default filterPatrols;
