const describeSubject = (id, subjectStore) => subjectStore[id]?.name
  ? `${subjectStore[id].name} (subject ${id})`
  : `subject ${id}`;

const listSubjects = (ids, subjectStore) => {
  const descriptions = ids.map((id) => describeSubject(id, subjectStore));

  return descriptions.length > 1
    ? `${descriptions.slice(0, -1).join(', ')} and ${descriptions.at(-1)}`
    : descriptions[0];
};

export default listSubjects;
