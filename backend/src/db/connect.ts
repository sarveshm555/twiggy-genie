import mongoose from 'mongoose';

let isConnected = false;

export async function connectDatabase(uri: string): Promise<void> {
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not configured. Set it in backend/.env to your MongoDB Atlas connection string.'
    );
  }
  if (isConnected && mongoose.connection.readyState === 1) {
    return;
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 20,
  });
  isConnected = true;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  isConnected = false;
}

export function getDatabaseStatus(): 'connected' | 'connecting' | 'disconnected' {
  switch (mongoose.connection.readyState) {
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    default:
      return 'disconnected';
  }
}
