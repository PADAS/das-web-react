import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import {
  bulkReadMessages,
  fetchMessages,
  fetchMessagesNextPage,
  fetchMessagesSuccess,
  INITIAL_MESSAGE_LIST_STATE,
  messageListReducer,
  updateMessageFromRealtime,
} from '../ducks/messaging';
import { extractSubjectFromMessage } from '../utils/messaging';
import { SocketContext } from '../withSocketConnection';

import LoadingStatus from '../LoadingStatus';
import MessageList from './';
import MessageListSkeleton from './MessageListSkeleton';

import * as styles from './styles.module.scss';

const FETCH_MESSAGES_SINCE_PARAMETER = 2000;

const ParamFedMessageList = ({ className = '', isReverse = false, params = null, ...restProps }) => {
  const { t } = useTranslation('components', { keyPrefix: 'messageList.paramFedMessageList' });

  const socket = useContext(SocketContext);

  const containerRef = useRef(null);
  const isInit = useRef(false);
  const scrollPositionTimeout = useRef(null);

  const [isLoading, setIsLoading] = useState(!!params);
  const [state, dispatch] = useReducer(messageListReducer, INITIAL_MESSAGE_LIST_STATE);

  const messages = useMemo(() => isReverse
    ? [...state.results].sort((a, b) => new Date(a.message_time) - new Date(b.message_time))
    : state.results, [isReverse, state.results]);

  const unreads = useMemo(() => state.results.filter((msg) => !msg.read), [state.results]);

  const setListScrollPosition = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = isReverse ? containerRef.current.querySelector('ul').scrollHeight : 0;
    }
    isInit.current = true;
  }, [isReverse]);

  const onScroll = useCallback(() => {
    window.clearTimeout(scrollPositionTimeout.current);
    fetchMessagesNextPage(state.next)
      .then((response) => dispatch(fetchMessagesSuccess(response.data.data)))
      .finally(() => {
        if (!isInit.current) {
          scrollPositionTimeout.current = window.setTimeout(() => setListScrollPosition(), 200);
        }
      });
  }, [setListScrollPosition, state.next]);

  useEffect(() => {
    if (params) {
      window.clearTimeout(scrollPositionTimeout.current);
      // Updating state from this effect is intended.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsLoading(true);
      isInit.current = false;
      fetchMessages({ since: FETCH_MESSAGES_SINCE_PARAMETER, ...params }, true)
        .then((response) => dispatch(fetchMessagesSuccess(response.data.data, true)))
        .catch((error) => console.warn('error fetching the messages of a subject', { error }))
        .finally(() => setIsLoading(false));
    }
  }, [params, dispatch]);

  useEffect(() => {
    const handleRealtimeMessage = ({ data: msg }) => {
      if (!params?.subject_id || params.subject_id.includes(extractSubjectFromMessage(msg)?.id)) {
        dispatch(updateMessageFromRealtime(msg));
        setListScrollPosition();
      }
    };

    const [, fnRef] = socket.on('radio_message', handleRealtimeMessage);

    return () => socket.off('radio_message', fnRef);
  }, [dispatch, isReverse, params, setListScrollPosition, socket]);

  // Before the loaded list paints, so it never shows the wrong end first.
  useLayoutEffect(() => {
    if (!isLoading) {
      setListScrollPosition();
    }
  }, [isLoading, setListScrollPosition]);

  useEffect(() => {
    if (unreads.length) {
      bulkReadMessages(unreads.map(({ id }) => id));
    }
  }, [unreads]);

  return <div className={styles.scrollContainer} ref={containerRef}>
    {isLoading && !messages.length
      ? <LoadingStatus className={styles.loader} label={t('loadingLabel')}>
        <MessageListSkeleton className={className} isReverse={isReverse} />
      </LoadingStatus>
      : <MessageList
        className={className}
        containerRef={containerRef}
        hasMore={!!state.next}
        isReverse={isReverse}
        messages={messages}
        onScroll={onScroll}
        {...restProps}
      />}
  </div>;
};

export default memo(ParamFedMessageList);
