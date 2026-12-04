const mergeDateRange = (dateRange, params) => {
  const mergedDateRange = {
    lower: params.since ?? dateRange.lower,
    upper: params.until !== undefined ? params.until : dateRange.upper,
  };

  return {
    dateRange: mergedDateRange,
    isReversed: !!mergedDateRange.lower
      && !!mergedDateRange.upper
      && new Date(mergedDateRange.upper) < new Date(mergedDateRange.lower),
  };
};

export default mergeDateRange;
