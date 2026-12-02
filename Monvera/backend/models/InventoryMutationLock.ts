import mongoose, { Model, Schema } from 'mongoose';

interface IInventoryMutationLock {
  _id: string;
  ownerId: string;
  lockedUntil: Date;
}

const inventoryMutationLockSchema = new Schema<IInventoryMutationLock>(
  {
    _id: { type: String, required: true },
    ownerId: { type: String, required: true },
    lockedUntil: { type: Date, required: true },
  },
  { versionKey: false, collection: 'inventory_mutation_locks' }
);

export const InventoryMutationLock: Model<IInventoryMutationLock> =
  (mongoose.models.InventoryMutationLock as Model<IInventoryMutationLock>) ||
  mongoose.model<IInventoryMutationLock>(
    'InventoryMutationLock',
    inventoryMutationLockSchema
  );
