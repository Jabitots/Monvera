import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export interface IOrderMutationSnapshot {
  targetCollection: 'products' | 'orders';
  documentId: Types.ObjectId;
  existed: boolean;
  document?: Record<string, unknown>;
}

export interface IOrderMutationJournal extends Document {
  createdAt: Date;
  snapshots: IOrderMutationSnapshot[];
}

const snapshotSchema = new Schema<IOrderMutationSnapshot>(
  {
    targetCollection: {
      type: String,
      enum: ['products', 'orders'],
      required: true,
    },
    documentId: { type: Schema.Types.ObjectId, required: true },
    existed: { type: Boolean, required: true },
    document: { type: Schema.Types.Mixed },
  },
  { _id: false }
);

const orderMutationJournalSchema = new Schema<IOrderMutationJournal>(
  { snapshots: { type: [snapshotSchema], default: [] } },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'order_mutation_journal' }
);

export const OrderMutationJournal: Model<IOrderMutationJournal> =
  (mongoose.models.OrderMutationJournal as Model<IOrderMutationJournal>) ||
  mongoose.model<IOrderMutationJournal>(
    'OrderMutationJournal',
    orderMutationJournalSchema
  );
