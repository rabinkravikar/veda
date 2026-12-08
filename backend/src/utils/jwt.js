import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getAuthVersion } from './auth-version.js';

export const signAccessToken = (user) => {
  const authVersion = getAuthVersion(user);
  if (authVersion === null) throw new Error('Cannot issue an access token for an invalid account security state.');
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      authVersion,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, env.jwtSecret);
};
