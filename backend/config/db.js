import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { seedDatabase } from './seed.js';

let memoryServer = null;

/**
 * Connects Mongoose to the configured MONGODB_URI.
 * If MONGODB_URI is not provided (e.g., local evaluation or AI Studio preview),
 * starts an embedded MongoMemoryServer so Mongoose schemas, queries, and
 * transactions operate against a real MongoDB engine automatically.
 */
export async function connectDatabase() {
  const configuredUri = (process.env.MONGODB_URI || '').trim();
  let connected = false;

  if (configuredUri) {
    try {
      await mongoose.connect(configuredUri, {
        autoIndex: true,
        serverSelectionTimeoutMS: 5000,
      });
      connected = true;
      console.log('[SNKS] Connected to configured MongoDB cluster.');
    } catch (err) {
      console.warn(
        `[SNKS] Could not reach configured MONGODB_URI (${err.message}). ` +
          'Ensure MongoDB Atlas Network Access allows Cloud Run egress IPs (e.g. 0.0.0.0/0). ' +
          'Falling back to embedded MongoDB so the app stays operational.'
      );
      await mongoose.disconnect().catch(() => {});
    }
  }

  if (!connected) {
    memoryServer = await MongoMemoryServer.create();
    const fallbackUri = memoryServer.getUri('snks_store');
    await mongoose.connect(fallbackUri, {
      autoIndex: true,
    });
    console.log('[SNKS] Connected to embedded MongoDB instance.');
  }

  await seedDatabase();
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
  }
}
