import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const signAccessToken = (user) => {
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, env.jwtSecret);
};
