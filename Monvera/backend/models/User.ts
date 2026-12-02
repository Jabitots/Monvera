import mongoose, { Document, Model, Schema } from 'mongoose';
import { STAFF_MODULES } from '../types/permissions.js';

export interface IUser extends Document {
  fullName: string;
  email: string;
  passwordHash: string;
  role: string;
  initials: string;
  permissions: string[];
  contactNumber?: string;
  address?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      trim: true,
      lowercase: true,
      unique: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      default: 'User',
      trim: true,
    },
    initials: {
      type: String,
      default: 'JB',
      trim: true,
      maxlength: 4,
    },
    permissions: {
      type: [{ type: String, enum: STAFF_MODULES }],
      default: [],
    },
    contactNumber: {
      type: String,
      trim: true,
      maxlength: 32,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  (mongoose.models.User as Model<IUser>) ||
  mongoose.model<IUser>('User', userSchema);
