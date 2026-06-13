import { createSlice } from '@reduxjs/toolkit';

interface QueStatusState {
  answeredCount: number;
  totalCount: number;
}

const initialState: QueStatusState = {
  answeredCount: 0,
  totalCount: 0,
};

const queStatusSlice = createSlice({
  name: 'queStatus',
  initialState,
  reducers: {
    setTotalCount: (state, action) => {
      state.totalCount = action.payload;
    },
    incrementAnswered: (state) => {
      state.answeredCount += 1;
    },
    resetQueCount: (state) => {
      state.answeredCount = 0;
      state.totalCount = 0;
    },
  },
});

export const { setTotalCount, incrementAnswered, resetQueCount } = queStatusSlice.actions;
export default queStatusSlice.reducer;
