import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

interface AuthState {
  user: string | null;       // email
  token: string | null;
  userType: string | null;   // 'Admin' | 'Supervisor' | 'Candidate'
  nameofsv: string | null;   // supervisor display name (reused for candidate display name)
  orgName: string | null;
  photo: string | null;
  nameofcand: string | null; // candidate full name
  rollno: string | null;     // candidate roll number (stored as string)
}

// Restore from localStorage on startup
const loadFromStorage = (): AuthState => {
  try {
    return {
      user: localStorage.getItem('user'),
      token: localStorage.getItem('token'),
      userType: localStorage.getItem('userType'),
      nameofsv: localStorage.getItem('nameofsv'),
      orgName: localStorage.getItem('orgName'),
      photo: localStorage.getItem('photo'),
      nameofcand: localStorage.getItem('nameofcand'),
      rollno: localStorage.getItem('rollno'),
    };
  } catch {
    return { user: null, token: null, userType: null, nameofsv: null, orgName: null, photo: null, nameofcand: null, rollno: null };
  }
};

const initialState: AuthState = loadFromStorage();

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuth: (state, action: PayloadAction<Partial<AuthState>>) => {
      const { user, token, userType, nameofsv, orgName, photo, nameofcand, rollno } = action.payload;
      if (user !== undefined) { state.user = user; if (user) localStorage.setItem('user', user); else localStorage.removeItem('user'); }
      if (token !== undefined) { state.token = token; if (token) localStorage.setItem('token', token); else localStorage.removeItem('token'); }
      if (userType !== undefined) { state.userType = userType; if (userType) localStorage.setItem('userType', userType); else localStorage.removeItem('userType'); }
      if (nameofsv !== undefined) { state.nameofsv = nameofsv; if (nameofsv) localStorage.setItem('nameofsv', nameofsv); else localStorage.removeItem('nameofsv'); }
      if (orgName !== undefined) { state.orgName = orgName; if (orgName) localStorage.setItem('orgName', orgName); else localStorage.removeItem('orgName'); }
      if (photo !== undefined) { state.photo = photo; if (photo) localStorage.setItem('photo', photo); else localStorage.removeItem('photo'); }
      if (nameofcand !== undefined) { state.nameofcand = nameofcand; if (nameofcand) localStorage.setItem('nameofcand', nameofcand); else localStorage.removeItem('nameofcand'); }
      if (rollno !== undefined) { state.rollno = rollno; if (rollno) localStorage.setItem('rollno', rollno); else localStorage.removeItem('rollno'); }
    },
    clearAuth: (state) => {
      state.user = null;
      state.token = null;
      state.userType = null;
      state.nameofsv = null;
      state.orgName = null;
      state.photo = null;
      state.nameofcand = null;
      state.rollno = null;
      ['user', 'token', 'userType', 'nameofsv', 'orgName', 'photo', 'nameofcand', 'rollno'].forEach(k => localStorage.removeItem(k));
    },
  },
});

export const { setAuth, clearAuth } = authSlice.actions;
export default authSlice.reducer;
