const SET_VIRTUAL_DATE = 'SET_VIRTUAL_DATE';
const CLEAR_VIRTUAL_DATE = 'CLEAR_VIRTUAL_DATE';
export const SET_TIME_SLIDER_ACTIVE_STATE = 'SET_ACTIVE_STATE';

export const setVirtualDate = (date) => ({
  type: SET_VIRTUAL_DATE,
  payload: date,
});

export const clearVirtualDate = () => ({
  type: CLEAR_VIRTUAL_DATE,
});

export const setTimeSliderState = state => ({
  type: SET_TIME_SLIDER_ACTIVE_STATE,
  payload: state,
});

const INITIAL_STATE = {
  active: false,
  hasScrubbedIntoPast: false,
  virtualDate: null,
};

const timeSliderReducer = (state = INITIAL_STATE, { type, payload }) => {
  if (type === SET_VIRTUAL_DATE) {
    return {
      ...state,
      /* A virtual date means a moment other than the present is on screen, so viewport membership
         can only be answered by scanning observations. Last known locations answer for the present
         alone. */
      hasScrubbedIntoPast: true,
      virtualDate: payload,
    };
  }
  if (type === CLEAR_VIRTUAL_DATE) {
    return {
      ...state,
      virtualDate: null,
    };
  }
  if (type === SET_TIME_SLIDER_ACTIVE_STATE) {
    return !payload ? INITIAL_STATE : {
      ...state,
      active: true,
    };
  }
  return state;
};

export default timeSliderReducer;
