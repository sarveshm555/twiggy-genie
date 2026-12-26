import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ToolTraceItem {
  id: string;
  step: number;
  toolName: string;
  label: string;
  status: 'RUNNING' | 'COMPLETED' | 'BLOCKED' | 'WAITING' | 'FAILED';
  args: Record<string, unknown>;
  durationMs: number;
  resultSummary: string;
  errorCode?: string;
}

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  toolTraces: ToolTraceItem[];
  recommendedItems: Record<string, unknown>[];
  previewSnapshot?: Record<string, unknown> | null;
  createdAt: Date;
}

export interface IConversation extends Document {
  userId: Types.ObjectId;
  title: string;
  messages: ConversationMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const ToolTraceSchema = new Schema<ToolTraceItem>(
  {
    id: { type: String, required: true },
    step: { type: Number, required: true },
    toolName: { type: String, required: true },
    label: { type: String, required: true },
    status: {
      type: String,
      enum: ['RUNNING', 'COMPLETED', 'BLOCKED', 'WAITING', 'FAILED'],
      required: true,
    },
    args: { type: Schema.Types.Mixed, default: {} },
    durationMs: { type: Number, default: 0 },
    resultSummary: { type: String, default: '' },
    errorCode: { type: String },
  },
  { _id: false }
);

const ConversationSchema = new Schema<IConversation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'New Genie Order', maxlength: 120 },
    messages: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, required: true },
        toolTraces: { type: [ToolTraceSchema], default: [] },
        recommendedItems: { type: [Schema.Types.Mixed], default: [] },
        previewSnapshot: { type: Schema.Types.Mixed, default: null },
        createdAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

ConversationSchema.index({ userId: 1, updatedAt: -1 });

export const Conversation = mongoose.model<IConversation>('Conversation', ConversationSchema);
