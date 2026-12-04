import omit from 'lodash/omit';

import { OTUS_MCP_MESSAGE_TYPE } from '../constants';

const createPostMessageTransport = ({ origin, targetWindow }) => {
  let isClosed = false;

  const onMessage = (event) => {
    if (event.origin === origin && event.source === targetWindow && event.data?.type === OTUS_MCP_MESSAGE_TYPE) {
      transport.onmessage?.(omit(event.data, 'type'));
    }
  };

  const transport = {
    close: async () => {
      if (!isClosed) {
        isClosed = true;
        window.removeEventListener('message', onMessage);

        transport.onclose?.();
      }
    },
    send: async (message) => {
      if (!isClosed) targetWindow.postMessage({ ...message, type: OTUS_MCP_MESSAGE_TYPE }, origin);
    },
    start: async () => {
      window.addEventListener('message', onMessage);
    },
  };

  return transport;
};

export default createPostMessageTransport;
