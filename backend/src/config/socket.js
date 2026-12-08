import { Server } from 'socket.io';
import mongoose from 'mongoose';
import { env } from './env.js';
import { isMongoConnected } from './db.js';
import { ADMIN_ROLES } from './roles.js';
import { Conversation, User } from '../models/index.js';
import { memoryStore } from '../utils/seedData.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { authVersionMatches, getAuthVersion, getTokenAuthVersion } from '../utils/auth-version.js';

let ioInstance = null;
const idOf = (value) => String(value?._id ?? value?.id ?? value ?? '');

export const canJoinConversation = (user, conversation) => {
  if (!user?.sub || !conversation) return false;
  if (ADMIN_ROLES.includes(user.role)) return true;
  return (conversation.participants || []).some((participant) => idOf(participant) === idOf(user.sub));
};

export const isSocketTokenExpired = (expiresAt, now = Date.now()) => !Number.isFinite(expiresAt) || expiresAt <= now;

const loadConversation = async (conversationId) => {
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(String(conversationId))) return null;
    return Conversation.findById(conversationId).select('participants').lean();
  }
  return memoryStore.conversations.find((item) => idOf(item._id) === String(conversationId)) || null;
};

export const getActiveSocketUser = async (userId, tokenVersion) => {
  let account;
  if (isMongoConnected()) {
    if (!mongoose.Types.ObjectId.isValid(String(userId))) return null;
    account = await User.findById(userId).select('role fullName isActive authVersion').lean();
  } else {
    account = memoryStore.users.find((user) => idOf(user._id) === String(userId)) || null;
  }
  if (!account || account.isActive === false) return null;
  if (tokenVersion !== undefined && !authVersionMatches({ authVersion: tokenVersion }, account)) return null;
  const authVersion = getAuthVersion(account);
  if (authVersion === null) return null;
  return { sub: idOf(account._id), role: String(account.role || ''), fullName: String(account.fullName || ''), authVersion };
};

export const initSocketServer = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      return next(new Error('Invalid or expired authentication token'));
    }
    if (!decoded?.sub || !Number.isFinite(decoded.exp) || isSocketTokenExpired(decoded.exp * 1000)) return next(new Error('Invalid or expired authentication token'));
    const tokenVersion = getTokenAuthVersion(decoded);
    if (tokenVersion === null) return next(new Error('Invalid account security state'));
    try {
      const currentUser = await getActiveSocketUser(decoded.sub, tokenVersion);
      if (!currentUser) return next(new Error('Account is unavailable or suspended'));
      socket.user = currentUser;
      socket.data.tokenAuthVersion = tokenVersion;
      socket.data.tokenExpiresAt = decoded.exp * 1000;
      return next();
    } catch {
      return next(new Error('Account status could not be verified'));
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.join(`user:${socket.user.sub}`);
    socket.use((packet, next) => {
      if (isSocketTokenExpired(socket.data.tokenExpiresAt)) {
        socket.disconnect(true);
        next(new Error('Authentication token expired'));
        return;
      }
      getActiveSocketUser(socket.user.sub, socket.data.tokenAuthVersion).then((currentUser) => {
        if (!currentUser) {
          socket.disconnect(true);
          next(new Error('Account is unavailable or suspended'));
          return;
        }
        socket.user = currentUser;
        next();
      }).catch(() => {
        socket.disconnect(true);
        next(new Error('Account status could not be verified'));
      });
    });

    const accountCheckTimer = setInterval(() => {
      if (isSocketTokenExpired(socket.data.tokenExpiresAt)) {
        socket.disconnect(true);
        return;
      }
      getActiveSocketUser(socket.user.sub, socket.data.tokenAuthVersion).then((currentUser) => {
        if (!currentUser) {
          socket.disconnect(true);
          return;
        }
        socket.user = currentUser;
      }).catch(() => socket.disconnect(true));
    }, 60_000);
    accountCheckTimer.unref?.();
    let expiryTimer;
    const disconnectAtExpiry = () => {
      const remainingMs = socket.data.tokenExpiresAt - Date.now();
      if (remainingMs <= 0) {
        socket.disconnect(true);
        return;
      }
      expiryTimer = setTimeout(disconnectAtExpiry, Math.min(remainingMs, 2_147_000_000));
      expiryTimer.unref?.();
    };
    disconnectAtExpiry();
    socket.on('disconnect', () => {
      clearInterval(accountCheckTimer);
      clearTimeout(expiryTimer);
    });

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

export const disconnectUserSockets = (userId) => {
  if (ioInstance && userId) {
    ioInstance.in(`user:${idOf(userId)}`).disconnectSockets(true);
  }
};

export const getIO = () => ioInstance;
