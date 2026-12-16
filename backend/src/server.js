import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';
import { getJwtSecret } from './config/env.js';

const port = Number(process.env.PORT) || 5000;

try {
  getJwtSecret();
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI must be configured.');
  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(port, () => console.log(`SubTrack API listening on port ${port}`));
} catch (error) {
  console.error(`Server startup failed: ${error.message}`);
  process.exitCode = 1;
}