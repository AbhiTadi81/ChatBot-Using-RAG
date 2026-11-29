const mongoose = require('mongoose');

const backgroundJobSchema = new mongoose.Schema(
  {
    dedupeKey: {
      type: String,
      required: true,
      unique: true
    },
    type: {
      type: String,
      enum: ['ingest_document', 'cleanup_conversation'],
      required: true
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document'
    },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    filename: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
      index: true
    },
    attempts: {
      type: Number,
      default: 0
    },
    availableAt: {
      type: Date,
      default: Date.now
    },
    lockedBy: {
      type: String,
      default: ''
    },
    lockExpiresAt: {
      type: Date,
      default: null
    },
    lastError: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

backgroundJobSchema.index({ status: 1, availableAt: 1, createdAt: 1 });
backgroundJobSchema.index({ status: 1, lockExpiresAt: 1, attempts: 1 });

module.exports = mongoose.model('BackgroundJob', backgroundJobSchema);
