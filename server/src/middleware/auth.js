import jwt from 'jsonwebtoken';
import { HttpError } from './errors.js';

// Authentication: "who are you?" Reads `Authorization: Bearer <token>`, verifies it with JWT_SECRET
// and puts the user's id on req.userId. A missing, broken or expired token stops here with 401.
// Login signs the token the same way: jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' }).
// Authorisation ("are you allowed?") is not here: each route loads the record and compares its owner.
export function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new HttpError(401, 'Sign in first.'));
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.sub;
    next();
  } catch (err) {
    const expired = err.name === 'TokenExpiredError';
    next(new HttpError(401, expired ? 'Your session has expired. Sign in again.' : 'Your sign-in is not valid. Sign in again.'));
  }
}
