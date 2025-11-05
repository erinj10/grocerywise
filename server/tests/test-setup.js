import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod;
export async function connectInMemory() {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
  return { mongod, uri };
}

export async function closeInMemory() {
  try { await mongoose.disconnect(); } catch (e) {}
  if (mongod) await mongod.stop();
}
