import { EVENT_SORT_OPTIONS, EVENT_STATE_CHOICES, SYSTEM_CONFIG_FLAGS, TAB_KEYS } from '../../../constants';
import mergeDateRange from '../../utils/mergeDateRange';
import { NAVIGATION_OUTCOMES } from '../../utils/createToolContext';
import { TOOL_STATUSES } from '../../utils/constants';
import toolResult from '../../utils/toolResult';
import { updateEventFilter } from '../../../ducks/event-filter';

const EVENT_STATES_BY_OPTION = {
  active: EVENT_STATE_CHOICES.find((choice) => choice.key === 'active').value,
  all: null,
  resolved: EVENT_STATE_CHOICES.find((choice) => choice.key === 'resolved').value,
  review: EVENT_STATE_CHOICES.find((choice) => choice.key === 'review').value,
};

const RESULTS_BY_NAVIGATION_OUTCOME = {
  [NAVIGATION_OUTCOMES.BLOCKED]: () => toolResult(
    'Set the Events filter, but did not open the Events feed, as the open record has unsaved edits.'
  ),
  [NAVIGATION_OUTCOMES.OPENED]: () => toolResult('Set the Events filter and opened the Events feed.'),
  [NAVIGATION_OUTCOMES.REDIRECTED]: () => toolResult(
    'Set the Events filter, but the Events feed did not open.',
    TOOL_STATUSES.FAILED
  ),
};

const filterEvents = async (params, context) => {
  if (!context.isFlagOn(SYSTEM_CONFIG_FLAGS.EVENTS)) return context.refuse('events are turned off on this site');

  const filter = {};
  if (params.since !== undefined || params.until !== undefined) {
    const merged = mergeDateRange(context.getState().data.eventFilter.filter.date_range, params);
    if (merged.isReversed) {
      return context.refuse(
        `the date range would end (${merged.dateRange.upper}) before it starts (${merged.dateRange.lower}); `
          + 'give until, or until: null'
      );
    }

    filter.date_range = merged.dateRange;
  }
  if (params.event_types) filter.event_type = params.event_types;
  if (params.priority) filter.priority = params.priority;
  if (params.reported_by) filter.reported_by = params.reported_by;
  if (params.sort) {
    filter.sort = [params.sort.dir, EVENT_SORT_OPTIONS.find((option) => option.value === params.sort.field)];
  }
  if (params.text !== undefined) filter.text = params.text;

  context.dispatch(updateEventFilter({
    filter,
    ...(params.state && { state: EVENT_STATES_BY_OPTION[params.state] }),
  }));

  if (params.open === false) return toolResult('Set the Events filter.');

  return RESULTS_BY_NAVIGATION_OUTCOME[await context.navigateTo(`/${TAB_KEYS.EVENTS}`)]();
};

export default filterEvents;
