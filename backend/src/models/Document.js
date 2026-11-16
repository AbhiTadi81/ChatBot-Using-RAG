const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    filename: {
      type: String,
      required: true
    },
    originalName: {
      type: String,
      required: true
    },
    storageKey: {
      type: String
    },
    mimeType: {
      type: String,
      default: 'application/pdf'
    },
    fileSize: {
      type: Number,
      required: true
    },
    pageCount: {
      type: Number,
      default: 0
    },
    chunksCount: {
      type: Number,
      default: 0
    },
    processingStatus: {
      type: String,
      enum: ['uploading', 'parsing', 'chunking', 'embedding', 'indexing', 'ready', 'failed'],
      default: 'ready'
    },
    vectorNamespace: {
      type: String,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

documentSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Document', documentSchema);

