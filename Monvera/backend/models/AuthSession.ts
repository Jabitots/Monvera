import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export interface IAuthSession extends Document {
  tokenId: string;
  userId: Types.ObjectId;
  expiresAt: Date;
  createdAt: Date;
}

const authSessionSchema = new Schema<IAuthSession>(
  {
    tokenId: { type: String, required: true, unique: true },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'auth_sessions', timestamps: { createdAt: true, updatedAt: false } }
);

authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthSession: Model<IAuthSession> =
  (mongoose.models.AuthSession as Model<IAuthSession>) ||
  mongoose.model<IAuthSession>('AuthSession', authSessionSchema);
