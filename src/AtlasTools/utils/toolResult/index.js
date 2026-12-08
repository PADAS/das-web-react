import { STATUS_META_KEY, TOOL_STATUSES } from '../constants';

const toolResult = (text, status = TOOL_STATUSES.APPLIED) => ({
  _meta: { [STATUS_META_KEY]: status },
  content: [{ text, type: 'text' }],
  isError: status !== TOOL_STATUSES.APPLIED,
});

export default toolResult;
