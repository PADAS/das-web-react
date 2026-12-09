import { createStore, applyMiddleware } from 'redux';
import promiseMiddleware from 'redux-promise';
import { thunk } from 'redux-thunk';

import reducers from './reducers';
import { setDisplayTimeZone, setSiteTimeZone } from './utils/datetime';

const createStoreWithMiddleware = applyMiddleware(thunk, promiseMiddleware)(createStore);
const store = createStoreWithMiddleware(reducers, window.__REDUX_DEVTOOLS_EXTENSION__ && window.__REDUX_DEVTOOLS_EXTENSION__());

store.subscribe(() => {
  const { systemConfig, userPreferences } = store.getState().view;

  setDisplayTimeZone(userPreferences?.displayTimeZone);
  setSiteTimeZone(systemConfig?.serverTimeZoneName);
});

export default store;