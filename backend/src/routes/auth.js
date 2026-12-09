import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { loginRules, registrationRules, validateRequest } from '../middleware/validate.js';
const router = Router();
const publicUser = user => ({ id: user._id, name: user.name, email: user.email, role: user.role });
const tokenFor = user => jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });

router.post('/register', registrationRules, validateRequest, async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !/^\S+@\S+\.\S+$/.test(email || '') || (password || '').length < 8)
      return res.status(400).json({ message: 'Enter your name, a valid email, and a password with at least 8 characters.' });
    const exists = await User.exists({ email: email.toLowerCase().trim() });
    if (exists) return res.status(409).json({ message: 'An account with this email already exists.' });
    const allowAdmin = process.env.ALLOW_ADMIN_REGISTRATION === 'true';
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 12), role: allowAdmin && req.body.role === 'admin' ? 'admin' : 'customer' });
    res.status(201).json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) { next(error); }
});
router.post('/login', loginRules, validateRequest, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: (req.body.email || '').toLowerCase().trim() }).select('+password');
    if (!user || !await bcrypt.compare(req.body.password || '', user.password)) return res.status(401).json({ message: 'Email or password is incorrect.' });
    res.json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) { next(error); }
});
router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));
export default router;
