import axios from 'axios';

import { API_URL } from '../constants';

// Actions
export const EULA_API_URL = `${API_URL}user/eula`;
export const ACCEPT_EULA_API_URL = `${EULA_API_URL}/accept`;

export const FETCH_EULA_SUCCESS = 'EULA.FETCH_EULA_SUCCESS';

// Action creators
const fetchEulaSuccess = (payload) => ({ payload, type: FETCH_EULA_SUCCESS });

export const fetchEula = (config = {}) => async (dispatch) => {
  try {
    dispatch(fetchEulaSuccess((await axios.get(EULA_API_URL, config)).data.data));
  } catch (error) {
    console.warn('Error fetching the EULA', error);

    throw error;
  }
};

export const acceptEula = (body, config = {}) => async () => {
  try {
    await axios.post(ACCEPT_EULA_API_URL, body, config);
  } catch (error) {
    console.warn('Error accepting the EULA', error);

    throw error;
  }
};

// Reducer
export const INITIAL_STATE = {};

const eulaReducer = (state = INITIAL_STATE, action = {}) => {
  switch (action.type) {
  case FETCH_EULA_SUCCESS:
    return action.payload;

  default:
    return state;
  }
};

export default eulaReducer;
