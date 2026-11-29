import { Router } from 'express';
import User from '../models/User.js';
import { HttpError } from '../middleware/errors.js';

const router = Router();

// Screens show who holds each booking, so they need names. Only the id and the name leave the server:
// email and student ID are private, and the password hash never leaves (User.js hides it).

// GET /api/users   every user's { id, name }, sorted by name
router.get('/', async (req, res) => {
  res.json(await User.find({}, 'name').sort({ name: 1 }));
});

// GET /api/users/:id   one user's { id, name }
router.get('/:id', async (req, res) => {
  const user = await User.findById(req.params.id, 'name');
  if (!user) throw new HttpError(404, 'This user does not exist.');
  res.json(user);
});

export default router;
