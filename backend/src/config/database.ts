/**
 * ============================================================================
 * FILE: backend/src/config/database.ts
 * PURPOSE: MongoDB (Mongoose) connection pooling aur disconnect manager.
 *
 * EXPORTS:
 *   - `connectDatabase()`: Pool settings (max 50, min 10 sockets) ke saath DB
 *     connect karta hai aur duplicate connection calls ko skip karta hai.
 *   - `disconnectDatabase()`: Server shutdown ke waqt DB cleanly close karta hai.
 *
 * COMMUNICATES WITH: `backend/src/index.ts` aur `backend/src/config/env.ts`.
 * ============================================================================
 */
import mongoose from 'mongoose';
import { config } from './env';

// Track karta hai ki DB abhi connected hai ya nahi
let isConnected = false;

export async function connectDatabase(): Promise<void> {
  if (isConnected) return;

  try {
    await mongoose.connect(config.MONGODB_URI, {
      maxPoolSize: 50,
      minPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      family: 4,
    });
    isConnected = true;
    console.log('✅  MongoDB connected');
  } catch (err) {
    console.error('❌  MongoDB connection failed:', (err as Error).message);
    throw err;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
    console.log('🔌  MongoDB disconnected');
  }
}

mongoose.connection.on('disconnected', () => {
  isConnected = false;
  console.warn('⚠️   MongoDB disconnected');
});
