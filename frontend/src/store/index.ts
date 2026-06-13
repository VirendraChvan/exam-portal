import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import examReducer from './examSlice';
import queStatusReducer from './queStatusSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    exam: examReducer,
    queStatus: queStatusReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
