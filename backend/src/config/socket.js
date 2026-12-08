import { Server } from 'socket.io';
import mongoose from 'mongoose';
import { env } from './env.js';
import { isMongoConnected } from './db.js';
import { ADMIN_ROLES } from './roles.js';
import { Conversation } from '../models/index.js';
import { memoryStore } from '../utils/seedData.js';
import { verifyAccessToken } from '../utils/jwt.js';

let ioInstance = null;
const idOf = (value) => String(value?._id ?? value?.id ?? value ?? '');

export const canJoinConversation = (user, conversation) => {
  if (!user?.sub || !conversation) return false;
  if (ADMIN_ROLES.includes(user.role)) return true;
  return (conversation.participants || []).some((participant) => idOf(participant) === idOf(user.sub));
};

const loadConversation = async (conversationId) => {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(String(conversationId))) return null;
    return Conversation.findById(conversationId).select('participants').lean();
  }
  return memoryStore.conversations.find((item) => idOf(item._id) === String(conversationId)) || null;
};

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
    if (!token) return next(new Error('Authentication required'));
    try {
      const decoded = verifyAccessToken(token);
      if (!decoded?.sub) return next(new Error('Invalid authentication token'));
      socket.user = decoded;
      return next();
    } catch {
      return next(new Error('Invalid or expired authentication token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.join(`user:${socket.user.sub}`);
    socket.on('conversation:join', async (conversationId, acknowledge) => {
      const reply = typeof acknowledge === 'function' ? acknowledge : () => {};
      if (typeof conversationId !== 'string' || !conversationId || conversationId.length > 128) {
        reply({ ok: false, error: 'Invalid conversation id' });
        return;
      }
      try {
        const conversation = await loadConversation(conversationId);
        if (!canJoinConversation(socket.user, conversation)) {
          reply({ ok: false, error: 'Conversation access denied' });
          return;
        }
        await socket.join(`conversation:${conversationId}`);
        reply({ ok: true });
      } catch {
        reply({ ok: false, error: 'Conversation could not be opened' });
      }
    });

    // Messages are intentionally not accepted from clients over Socket.IO. A future
    // authenticated API must persist and authorize each message before broadcasting.
  });

  return ioInstance;
};

export const emitToUser = (userId, event, data) => {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId}`).emit(event, data);
  }
};

export const emitToConversation = (conversationId, event, data) => {
  if (ioInstance && conversationId) {
    ioInstance.to(`conversation:${conversationId}`).emit(event, data);
  }
};

export const getIO = () => ioInstance;
