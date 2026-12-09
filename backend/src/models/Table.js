import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  tableNumber: { type: Number, required: true, unique: true, min: 1 },
  capacity: { type: Number, required: true, min: 1, max: 20 },
  area: { type: String, enum: ['Dining room', 'Patio', 'Window'], default: 'Dining room' },
  status: { type: String, enum: ['Available', 'Maintenance'], default: 'Available' }
}, { timestamps: true });
export default mongoose.model('Table', schema);
