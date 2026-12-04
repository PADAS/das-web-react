import { NAVIGATION_OUTCOMES, TOOL_STATUSES } from '../constants';
import toolResult from '../toolResult';
import { updateGlobalDateRange, USER_DATE_RANGE } from '../../../ducks/global-date-range';

const describeDateRange = (dateRange) => `${dateRange.lower} to ${dateRange.upper ?? 'now'}`;

// What Atlas sets is the user's filter, as if they had set it. The Events and
// Patrols filters share their date range; the feed opens only when asked.
const applyFeedFilter = async (context, params, feed) => {
  // A bound left out keeps the user's own, not one a slider tool set.
  const dateRangeShown = feed.selectFilter(context.getState()).filter.date_range;
  const currentDateRange = dateRangeShown[USER_DATE_RANGE] ?? dateRangeShown;
  const hasDateRange = params.since !== undefined || params.until !== undefined;
  const dateRange = {
    lower: params.since ?? currentDateRange.lower,
    upper: params.until !== undefined ? params.until : currentDateRange.upper,
  };

  if (hasDateRange && dateRange.lower && dateRange.upper && new Date(dateRange.upper) < new Date(dateRange.lower)) {
    return context.refuse(
      `the date range would end (${dateRange.upper}) before it starts (${dateRange.lower}); give until, or until: null`
    );
  }

  if (hasDateRange) context.dispatch(updateGlobalDateRange(dateRange));
  if (feed.filterUpdate) context.dispatch(feed.filterUpdate);

  const dateRangeText = hasDateRange
    ? `, with the date range it shares with ${feed.otherName} at ${describeDateRange(dateRange)}`
    : '';
  const isDateRangeMoved = dateRange.lower !== dateRangeShown.lower || dateRange.upper !== dateRangeShown.upper;
  const timeSliderText = hasDateRange && isDateRangeMoved && context.getState().view.timeSliderState.active
    ? ', moving the open time slider to the range\'s end'
    : '';
  const text = `Set the ${feed.name} filter${dateRangeText}${timeSliderText}`;

  if (!params.open) return toolResult(`${text}.`);

  const navigationOutcome = await context.navigateTo(`/${feed.tab}`);
  if (navigationOutcome === NAVIGATION_OUTCOMES.OPENED) return toolResult(`${text}, and opened the ${feed.name} feed.`);

  if (navigationOutcome === NAVIGATION_OUTCOMES.BLOCKED) {
    return toolResult(`${text}, but did not open the ${feed.name} feed, as the open record has unsaved edits.`);
  }

  return toolResult(`${text}, but the ${feed.name} feed did not open.`, TOOL_STATUSES.FAILED);
};

export default applyFeedFilter;
