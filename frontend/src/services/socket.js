import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5050';

let socketInstance = null;

export const connectSacredSocket = (token) => {
  if (socketInstance) return socketInstance;
  socketInstance = io(SOCKET_URL, {
    auth: token ? { token } : {},
    transports: ['websocket', 'polling'],
    autoConnect: true,
  });
  return socketInstance;
};

export const disconnectSacredSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
};
