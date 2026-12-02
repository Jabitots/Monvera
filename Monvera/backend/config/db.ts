import mongoose from 'mongoose';

export type DatabaseMode = 'mongodb' | 'local-store';

interface DbState {
  mode: DatabaseMode;
  supportsTransactions: boolean;
  uri?: string;
}

const state: DbState = {
  mode: 'mongodb',
  supportsTransactions: false,
};

export const getDatabaseState = (): DbState => ({ ...state });

export const connectDB = async (): Promise<DbState> => {
  const configuredUri = process.env.MONGODB_URI?.trim();
  const isLocalMongoUri = (value: string) =>
    /^mongodb:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(value);
  const uri =
    configuredUri && isLocalMongoUri(configuredUri)
      ? configuredUri
      : 'mongodb://localhost:27017/monvera';

  if (configuredUri && !isLocalMongoUri(configuredUri)) {
    console.warn('[DB] Ignoring non-local MONGODB_URI; connecting to localhost:27017.');
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 4000,
    });

    state.mode = 'mongodb';
    state.uri = undefined;

    // Detect if connected MongoDB topology supports replica set transactions
    try {
      const admin = mongoose.connection.db?.admin();
      const hello = await admin?.command({ hello: 1 });
      state.supportsTransactions = Boolean(hello?.setName || hello?.msg === 'isdbgrid');
    } catch {
      state.supportsTransactions = false;
    }

    console.log(
      `[DB] Connected to MongoDB (${state.supportsTransactions ? 'transactions enabled' : 'standalone mode'}).`
    );
    return state;
  } catch {
    state.supportsTransactions = false;
    throw new Error('MongoDB connection failed. Verify the local MongoDB service is running on localhost:27017.');
  }
};
