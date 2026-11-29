const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      index: true
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true
    },
    storedFilename: {
      type: String,
      required: true,
      trim: true
    },
    mimeType: {
      type: String,
      default: 'application/pdf'
    },
    fileSize: {
      type: Number,
      required: true
    },
    gridFsFileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'pdfs.files',
      required: true,
      index: true
    },
    uploadDate: {
      type: Date,
      default: Date.now,
      index: true
    },
    ingestionStatus: {
      type: String,
      enum: [
        'UPLOADED',
        'PROCESSING',
        'EXTRACTING',
        'CHUNKING',
        'EMBEDDING',
        'INDEXING',
        'COMPLETED',
        'FAILED',
        'DEINDEXED'
      ],
      default: 'UPLOADED',
      index: true
    },
    ingestionError: {
      type: String,
      default: ''
    },
    totalPages: {
      type: Number,
      default: 0
    },
    totalChunks: {
      type: Number,
      default: 0
    },
    embeddingModel: {
      type: String,
      default: 'BAAI/bge-m3 / 1024-dim'
    },
    denseEmbeddingModel: {
      type: String,
      default: 'BAAI/bge-m3'
    },
    sparseEmbeddingModel: {
      type: String,
      default: 'prithivida/Splade_PP_en_v1'
    },
    denseDimension: {
      type: Number,
      default: 1024
    },
    vectorIndexName: {
      type: String,
      default: ''
    },
    sparseIndexName: {
      type: String,
      default: ''
    },
    ingestionVersion: {
      type: Number,
      default: 2
    },
    vectorNamespace: {
      type: String,
      default: ''
    },
    vectorIds: {
      type: [String],
      default: []
    },
    processingStartedAt: {
      type: Date
    },
    processingCompletedAt: {
      type: Date
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Virtual aliases for frontend & legacy compatibility
documentSchema.virtual('documentId').get(function () {
  return this._id.toString();
});

documentSchema.virtual('filename').get(function () {
  return this.originalFilename;
});

documentSchema.virtual('originalName').get(function () {
  return this.originalFilename;
});

documentSchema.virtual('pageCount').get(function () {
  return this.totalPages;
});

documentSchema.virtual('chunksCount').get(function () {
  return this.totalChunks;
});

documentSchema.virtual('processingStatus').get(function () {
  if (this.ingestionStatus === 'COMPLETED') return 'ready';
  if (this.ingestionStatus === 'FAILED') return 'failed';
  return this.ingestionStatus ? this.ingestionStatus.toLowerCase() : 'ready';
});

// Compound indexes for high-throughput queries
documentSchema.index({ userId: 1, uploadDate: -1 });
documentSchema.index({ userId: 1, createdAt: -1 });
documentSchema.index({ userId: 1, ingestionStatus: 1 });
documentSchema.index({ userId: 1, conversationId: 1, ingestionStatus: 1 });

module.exports = mongoose.model('Document', documentSchema);
