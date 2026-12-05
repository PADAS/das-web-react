import { persistStore } from 'redux-persist';

import store from './store';

// Separate from store.js, so tests that import the store do not persist it.
const persistor = persistStore(store);

export default persistor;
