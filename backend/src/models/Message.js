const mongoose = require('mongoose');

const citationSchema = new mongoose.Schema(
  {
    documentId: { type: String, default: '' },
    filename: { type: String, default: '' },
    source: { type: String, default: 'Document' },
    page: { type: Number, default: 1 },
    pageNumber: { type: Number, default: 1 },
    chunkId: { type: String, default: '' },
    score: { type: Number, default: 0 },
    rerankScore: { type: Number, default: null },
    rrfScore: { type: Number, default: null },
    denseScore: { type: Number, default: null },
    sparseScore: { type: Number, default: null },
    retrievalSources: { type: [String], default: [] },
    sectionHeading: { type: String, default: '' },
    snippet: { type: String, default: '' }
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
      required: true
    },
    content: {
      type: String,
      required: true
    },
    sources: [citationSchema],
    status: {
      type: String,
      enum: ['pending', 'streaming', 'completed', 'failed'],
      default: 'completed'
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

messageSchema.virtual('messageId').get(function () {
  return this._id.toString();
});

// Compound indexes for ordering and user isolation
messageSchema.index({ conversationId: 1, createdAt: 1 });
messageSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
