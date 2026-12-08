import { afterEach } from 'node:test';
import { memoryStore } from '../../src/utils/seedData.js';
import { signAccessToken as sign } from '../../src/utils/jwt.js';

const automaticallySeededUsers = new Set();

export const signAccessToken = (claims) => {
  const id = String(claims?._id ?? claims?.id ?? claims?.sub ?? '');
  if (id && !memoryStore.users.some((user) => String(user._id) === id)) {
    const user = {
      _id: id,
      email: claims.email || `${id}@example.test`,
      fullName: claims.fullName || 'Temporary test account',
      role: claims.role || 'user',
      isActive: true,
    };
    memoryStore.users.push(user);
    automaticallySeededUsers.add(user);
  }
  return sign(claims);
};

afterEach(() => {
  if (automaticallySeededUsers.size) {
    memoryStore.users = memoryStore.users.filter((user) => !automaticallySeededUsers.has(user));
    automaticallySeededUsers.clear();
  }
});
