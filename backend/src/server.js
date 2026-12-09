import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';

const port = process.env.PORT || 4000;
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/restaurant_reservations');
app.listen(port, () => console.log(`Reservation API listening on http://localhost:${port}`));
