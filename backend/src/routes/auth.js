import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/env.js';
import User from '../models/User.js';
import { createAuthenticate } from '../middleware/authenticate.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BCRYPT_BYTES = 72;

function publicUser(user) {
  return {
    id: String(user._id ?? user.id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function issueToken(user, secret, expiresIn) {
  return jwt.sign({ sub: String(user._id ?? user.id) }, secret, { expiresIn });
}

function validPasswordLength(password) {
  return typeof password === 'string' && Buffer.byteLength(password, 'utf8') <= MAX_BCRYPT_BYTES;
}

export function createAuthRouter({
  UserModel = User,
  secretProvider = getJwtSecret,
  expiresIn = process.env.JWT_EXPIRES_IN || '1h',
} = {}) {
  const router = Router();
  const authenticate = createAuthenticate(UserModel, secretProvider);

  router.post('/register', async (req, res, next) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = req.body?.password;

      if (!name || name.length > 100 || !email || email.length > 254 || !EMAIL_PATTERN.test(email) ||
          typeof password !== 'string' || password.length < 8 || !validPasswordLength(password)) {
        return res.status(400).json({ message: 'Provide a name, valid email, and password between 8 and 72 UTF-8 bytes.' });
      }

      const existing = await UserModel.findOne({ email });
      if (existing) {
        return res.status(409).json({ message: 'An account with this email already exists.' });
      }

      const user = new UserModel({ name, email, password });
      await user.save();
      const secret = secretProvider();
      return res.status(201).json({
        token: issueToken(user, secret, expiresIn),
        user: publicUser(user),
      });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({ message: 'An account with this email already exists.' });
      }
      return next(error);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = req.body?.password;
      if (!EMAIL_PATTERN.test(email) || typeof password !== 'string' || !validPasswordLength(password)) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }

      const user = await UserModel.findOne({ email }).select('+password');
      const passwordMatches = user
        ? await (typeof user.verifyPassword === 'function'
          ? user.verifyPassword(password)
          : bcrypt.compare(password, user.password))
        : false;
      if (!passwordMatches) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }

      const secret = secretProvider();
      return res.json({ token: issueToken(user, secret, expiresIn), user: publicUser(user) });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));
  return router;
}

export default createAuthRouter();