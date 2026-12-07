const describeSubjects = (ids, { shouldNameEach = false } = {}) => {
  if (ids.length === 1) return `subject ${ids[0]}`;

  return shouldNameEach ? `subjects ${ids.slice(0, -1).join(', ')} and ${ids.at(-1)}` : `${ids.length} subjects`;
};

export default describeSubjects;
