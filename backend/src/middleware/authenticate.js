import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/env.js';
import User from '../models/User.js';

export function createAuthenticate(UserModel = User, secretProvider = getJwtSecret) {
  return async function authenticate(req, res, next) {
    const authorization = req.get('authorization') || '';
    const [scheme, token] = authorization.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    try {
      const payload = jwt.verify(token, secretProvider());
      const user = await UserModel.findById(payload.sub);
      if (!user) {
        return res.status(401).json({ message: 'Authentication required.' });
      }
      req.user = user;
      return next();
    } catch {
      return res.status(401).json({ message: 'Authentication required.' });
    }
  };
}

export default createAuthenticate();