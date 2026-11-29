const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    title: {
      type: String,
      default: 'New Conversation',
      trim: true,
      maxLength: 120
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'CLOSING', 'CLEANUP_PENDING', 'CLOSED'],
      default: 'ACTIVE',
      index: true
    },
    endedAt: {
      type: Date,
      default: null
    },
    cleanupError: {
      type: String,
      default: ''
    },
    cleanupAttempts: {
      type: Number,
      default: 0
    },
    cleanupRequestedAt: {
      type: Date,
      default: null
    },
    documentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Document'
      }
    ],
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true
    },
    messageCount: {
      type: Number,
      default: 0
    },
    isPinned: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

conversationSchema.virtual('conversationId').get(function () {
  return this._id.toString();
});

conversationSchema.virtual('associatedDocumentIds').get(function () {
  return this.documentIds;
});

// Indexes for fast chronological conversation listing
conversationSchema.index({ userId: 1, lastMessageAt: -1 });
conversationSchema.index({ userId: 1, updatedAt: -1 });
conversationSchema.index({ userId: 1, status: 1, lastMessageAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);
