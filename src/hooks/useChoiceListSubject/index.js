import { useSelector } from 'react-redux';
import { validate as validateUuid } from 'uuid';

// A choice list can be set to store another subject attribute than its id,
// the default, which no subject page is found by.
const useChoiceListSubject = (value) => {
  const storedSubject = useSelector((state) => state.data.subjectStore[value]);

  return storedSubject ?? (validateUuid(value) ? { id: value } : null);
};

export default useChoiceListSubject;
