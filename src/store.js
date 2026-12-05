import { createStore, applyMiddleware } from 'redux';
import promiseMiddleware from 'redux-promise';
import { thunk } from 'redux-thunk';

import reducers from './reducers';
import { setDisplayTimeZone } from './utils/datetime';

const createStoreWithMiddleware = applyMiddleware(thunk, promiseMiddleware)(createStore);
const store = createStoreWithMiddleware(reducers, window.__REDUX_DEVTOOLS_EXTENSION__ && window.__REDUX_DEVTOOLS_EXTENSION__());

store.subscribe(() => setDisplayTimeZone(store.getState().view.userPreferences?.displayTimeZone));

export default store;