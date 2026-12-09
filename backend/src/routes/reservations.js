import { Router } from 'express';
import Reservation from '../models/Reservation.js';
import Table from '../models/Table.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { reservationRules, statusRules, validateRequest } from '../middleware/validate.js';
const router = Router();
router.use(requireAuth);
router.post('/', reservationRules, validateRequest, async (req, res, next) => {
  try {
    const { table: tableId, date, timeSlot, guests, occasion = '' } = req.body;
    if (!tableId || !/^\d{4}-\d\d-\d\d$/.test(date || '') || date < new Date().toISOString().slice(0, 10) || !['12:00', '13:30', '17:30', '19:00', '20:30'].includes(timeSlot) || !Number.isInteger(Number(guests)) || guests < 1)
      return res.status(400).json({ message: 'Choose a valid date, time, table, and party size.' });
    const table = await Table.findById(tableId);
    if (!table || table.status !== 'Available' || Number(guests) > table.capacity) return res.status(400).json({ message: 'This table cannot seat your party.' });
    if (await Reservation.exists({ table: tableId, date, timeSlot, status: { $in: ['Pending', 'Confirmed'] } })) return res.status(409).json({ message: 'That table was just booked for this time. Please choose another.' });
    const reservation = await Reservation.create({ user: req.user._id, table: tableId, date, timeSlot, guests: Number(guests), occasion });
    res.status(201).json(await reservation.populate(['user', 'table']));
  } catch (error) { next(error); }
});
router.get('/', requireAdmin, async (_req, res, next) => { try { res.json(await Reservation.find().populate('user', 'name email').populate('table').sort({ date: 1, timeSlot: 1 })); } catch (error) { next(error); } });
router.get('/my', async (req, res, next) => { try { res.json(await Reservation.find({ user: req.user._id }).populate('table').sort({ date: -1, timeSlot: 1 })); } catch (error) { next(error); } });
router.patch('/:id/status', statusRules, validateRequest, async (req, res, next) => {
  try {
    const allowed = ['Confirmed', 'Rejected', 'Cancelled', 'Completed'];
    if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid reservation status.' });
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.status(404).json({ message: 'Reservation not found.' });
    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && (String(reservation.user) !== String(req.user._id) || req.body.status !== 'Cancelled')) return res.status(403).json({ message: 'You can only cancel your own reservation.' });
    if (!isAdmin && reservation.date < new Date().toISOString().slice(0, 10)) return res.status(400).json({ message: 'Past reservations cannot be cancelled.' });
    if (!isAdmin && !['Pending', 'Confirmed'].includes(reservation.status)) return res.status(400).json({ message: 'This reservation can no longer be cancelled.' });
    reservation.status = req.body.status; await reservation.save();
    res.json(await reservation.populate(['user', 'table']));
  } catch (error) { next(error); }
});
router.delete('/:id', requireAdmin, async (req, res, next) => { try { const item = await Reservation.findByIdAndDelete(req.params.id); if (!item) return res.status(404).json({ message: 'Reservation not found.' }); res.status(204).end(); } catch (error) { next(error); } });
export default router;
