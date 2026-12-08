import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import AppRouter from './routes/AppRouter.jsx';
import { fetchCurrentUser } from './features/auth/authSlice.js';
import { connectSacredSocket, disconnectSacredSocket } from './services/socket.js';

export default function App() {
  const dispatch = useDispatch();
  const { token } = useSelector((state) => state.auth);

  useEffect(() => {
    if (token) {
      dispatch(fetchCurrentUser());
      connectSacredSocket(token);
    } else {
      disconnectSacredSocket();
    }
  }, [token, dispatch]);

  return <AppRouter />;
}
