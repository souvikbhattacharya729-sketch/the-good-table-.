import { Router } from 'express';
import Table from '../models/Table.js';
import Reservation from '../models/Reservation.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { tableRules, validateRequest } from '../middleware/validate.js';
const router = Router();
router.get('/', async (req, res, next) => {
  try {
    const tables = await Table.find().sort('tableNumber');
    if (req.query.date && req.query.timeSlot) {
      const booked = await Reservation.find({ date: req.query.date, timeSlot: req.query.timeSlot, status: { $in: ['Pending', 'Confirmed'] } }).select('table');
      const ids = new Set(booked.map(r => String(r.table)));
      return res.json(tables.map(t => ({ ...t.toObject(), isAvailable: t.status === 'Available' && !ids.has(String(t._id)) })));
    }
    res.json(tables);
  } catch (error) { next(error); }
});
router.post('/', requireAuth, requireAdmin, tableRules, validateRequest, async (req, res, next) => {
  try { res.status(201).json(await Table.create(req.body)); } catch (error) { next(error); }
});
router.put('/:id', requireAuth, requireAdmin, tableRules.map(rule => rule.optional()), validateRequest, async (req, res, next) => {
  try { const table = await Table.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true }); if (!table) return res.status(404).json({ message: 'Table not found.' }); res.json(table); } catch (error) { next(error); }
});
router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try { if (await Reservation.exists({ table: req.params.id, status: { $in: ['Pending', 'Confirmed'] } })) return res.status(409).json({ message: 'This table has active reservations.' }); const table = await Table.findByIdAndDelete(req.params.id); if (!table) return res.status(404).json({ message: 'Table not found.' }); res.status(204).end(); } catch (error) { next(error); }
});
export default router;
