import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
  date: { type: String, required: true },
  timeSlot: { type: String, required: true, enum: ['12:00', '13:30', '17:30', '19:00', '20:30'] },
  guests: { type: Number, required: true, min: 1, max: 20 },
  occasion: { type: String, maxlength: 120, default: '' },
  status: { type: String, enum: ['Pending', 'Confirmed', 'Rejected', 'Cancelled', 'Completed'], default: 'Confirmed' }
}, { timestamps: true });
schema.index({ table: 1, date: 1, timeSlot: 1 });
export default mongoose.model('Reservation', schema);
