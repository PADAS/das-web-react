import applyFeedFilter from '../../utils/applyFeedFilter';
import { EVENT_SORT_OPTIONS, EVENT_STATE_CHOICES, SYSTEM_CONFIG_FLAGS, TAB_KEYS } from '../../../constants';
import { updateEventFilter } from '../../../ducks/event-filter';

const EVENT_STATES_BY_OPTION = {
  active: EVENT_STATE_CHOICES.find((choice) => choice.key === 'active').value,
  all: null,
  resolved: EVENT_STATE_CHOICES.find((choice) => choice.key === 'resolved').value,
  review: EVENT_STATE_CHOICES.find((choice) => choice.key === 'review').value,
};

const filterEvents = (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.EVENTS)) return context.refuse('events are turned off on this site');

  const filter = {};
  if (params.event_types) filter.event_type = params.event_types;
  if (params.priority) filter.priority = params.priority;
  if (params.reported_by) filter.reported_by = params.reported_by;
  if (params.sort) {
    filter.sort = [params.sort.dir, EVENT_SORT_OPTIONS.find((option) => option.value === params.sort.field)];
  }
  if (params.text !== undefined) filter.text = params.text;

  const hasFilterUpdate = !!Object.keys(filter).length || !!params.state;

  return applyFeedFilter(context, params, {
    filterUpdate: hasFilterUpdate && updateEventFilter({
      filter,
      ...(params.state && { state: EVENT_STATES_BY_OPTION[params.state] }),
    }),
    name: 'Events',
    otherName: 'Patrols',
    selectFilter: (state) => state.data.eventFilter,
    tab: TAB_KEYS.EVENTS,
  });
};

export default filterEvents;
