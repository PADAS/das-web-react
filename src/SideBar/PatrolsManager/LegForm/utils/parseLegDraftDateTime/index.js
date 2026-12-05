import { isValid } from 'date-fns';

import { isValidTime } from '../../../../../TimePicker';
import { parseDisplayDateTime } from '../../../../../utils/datetime';

const MIDNIGHT_TIME = '00:00';

const parseLegDraftDateTime = (date, time) => {
  const dateTime = parseDisplayDateTime(`${date}T${isValidTime(time) ? time : MIDNIGHT_TIME}`);

  return isValid(dateTime) ? dateTime : null;
};

export default parseLegDraftDateTime;
