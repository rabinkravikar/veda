import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import AppRouter from './routes/AppRouter.jsx';
import { fetchCurrentUser, syncAuthStateFromStorage } from './features/auth/authSlice.js';
import { setLanguage } from './features/ui/uiSlice.js';
import { connectSacredSocket, disconnectSacredSocket } from './services/socket.js';
import { attachAuthStorageSync } from './services/auth-storage.js';

export default function App() {
  const dispatch = useDispatch();
  const { token, user, authStorageRevision } = useSelector((state) => state.auth);

  useEffect(() => attachAuthStorageSync({
    eventTarget: window,
    storage: window.localStorage,
    dispatch,
    actionCreator: syncAuthStateFromStorage,
  }), [dispatch]);

  useEffect(() => {
    if (token) {
      dispatch(fetchCurrentUser());
      connectSacredSocket(token);
    } else {
      disconnectSacredSocket();
    }
  }, [token, authStorageRevision, dispatch]);

  useEffect(() => {
    if (token && ['en', 'ne', 'hi', 'sa'].includes(user?.preferredLanguage)) {
      dispatch(setLanguage(user.preferredLanguage));
    }
  }, [dispatch, token, user?.preferredLanguage]);

  return <AppRouter />;
}
