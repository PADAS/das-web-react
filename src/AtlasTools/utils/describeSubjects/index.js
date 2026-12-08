const EMPTY_OPTIONS = {};

const describeSubjects = (ids, { shouldNameEach = false } = EMPTY_OPTIONS) => {
  if (ids.length === 1) return `subject ${ids[0]}`;

  return shouldNameEach ? `subjects ${ids.slice(0, -1).join(', ')} and ${ids.at(-1)}` : `${ids.length} subjects`;
};

export default describeSubjects;
