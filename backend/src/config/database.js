import mongoose from 'mongoose';
import { env } from './env.js';

let supportsTransactions = false;

export async function connectDatabase(uri = env.mongodbUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    autoIndex: !env.isProd,
    serverSelectionTimeoutMS: 10000,
  });

  // Detect replica set / Atlas support for multi-document transactions safely
  try {
    const admin = mongoose.connection.db.admin();
    const status = await admin.command({ hello: 1 }).catch(() => admin.command({ isMaster: 1 }));
    supportsTransactions = Boolean(status?.setName || status?.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function canUseTransactions() {
  return supportsTransactions;
}

export function getDatabaseStatus() {
  const states = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  return {
    state: states[mongoose.connection.readyState] || 'unknown',
    readyState: mongoose.connection.readyState,
    transactions: supportsTransactions,
  };
}
