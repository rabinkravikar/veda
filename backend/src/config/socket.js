import { Server } from 'socket.io';
import { env } from './env.js';
import { verifyAccessToken } from '../utils/jwt.js';

let ioInstance = null;

export const initSocketServer = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (token) {
      try {
        const decoded = verifyAccessToken(token);
        socket.user = decoded;
      } catch {
        // Allow public socket connection for live calendar / broadcast announcements
      }
    }
    next();
  });

  ioInstance.on('connection', (socket) => {
    if (socket.user?.sub) {
      socket.join(`user:${socket.user.sub}`);
    }

    socket.on('conversation:join', (conversationId) => {
      if (conversationId) {
        socket.join(`conversation:${conversationId}`);
      }
    });

    socket.on('conversation:message', (payload) => {
      if (payload?.conversationId && payload?.content) {
        ioInstance.to(`conversation:${payload.conversationId}`).emit('conversation:new_message', {
          ...payload,
          sentAt: new Date().toISOString(),
        });
      }
    });

    socket.on('disconnect', () => {});
  });

  return ioInstance;
};

export const emitToUser = (userId, event, data) => {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId}`).emit(event, data);
  }
};

export const getIO = () => ioInstance;
