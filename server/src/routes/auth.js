import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { HttpError } from '../middleware/errors.js';

const router = Router();

router.post('/register', async (req, res) => {
  const { name, email, studentId, password } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim() ||
      typeof email !== 'string' || !email.trim() ||
      typeof studentId !== 'string' || !studentId.trim() ||
      typeof password !== 'string' || !password) {
    throw new HttpError(400, 'Fill in every field.');
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if (password.length < 8) {
    throw new HttpError(400, 'Use a password of at least 8 characters.');
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name: name.trim(), email: cleanEmail, studentId: studentId.trim(), passwordHash });
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, user });
});

export default router;
