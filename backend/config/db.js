
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { seedDatabase } from './seed.js';

let memoryServer = null;

export async function connectDatabase() {
  const configuredUri = (process.env.MONGODB_URI || '').trim();
  const isProduction = process.env.NODE_ENV === 'production';

  // Production must always use MongoDB Atlas
  if (isProduction && !configuredUri) {
    throw new Error('MONGODB_URI is required in production.');
  }

  if (configuredUri) {
    try {
      await mongoose.connect(configuredUri, {
        autoIndex: true,
        serverSelectionTimeoutMS: 10000,
      });

      console.log('[SNKS] Connected to MongoDB Atlas.');
    } catch (err) {
      console.error('[SNKS] MongoDB connection failed:', err.message);

      if (isProduction) {
        throw err;
      }

      console.log('[SNKS] Starting local embedded MongoDB...');
      memoryServer = await MongoMemoryServer.create();

      await mongoose.connect(memoryServer.getUri('snks_store'));
    }
  } else {
    memoryServer = await MongoMemoryServer.create();
    await mongoose.connect(memoryServer.getUri('snks_store'));

    console.log('[SNKS] Connected to local embedded MongoDB.');
  }

  await seedDatabase();
}

export async function disconnectDatabase() {
  await mongoose.disconnect();

  if (memoryServer) {
    await memoryServer.stop();
  }
}
