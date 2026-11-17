const mongoose = require('mongoose');
const { Readable } = require('stream');

let gridFSBucket = null;

/**
 * Returns the active MongoDB GridFSBucket instance for PDF storage.
 */
const getGridFSBucket = () => {
  if (!gridFSBucket) {
    if (!mongoose.connection || !mongoose.connection.db) {
      throw new Error('MongoDB database connection is not active.');
    }
    gridFSBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
      bucketName: 'pdfs'
    });
  }
  return gridFSBucket;
};

/**
 * Uploads a PDF Buffer to MongoDB GridFS.
 * @param {Buffer} fileBuffer - PDF file binary
 * @param {string} filename - Original filename
 * @param {Object} metadata - Associated metadata (e.g. userId, originalName)
 * @returns {Promise<mongoose.Types.ObjectId>} - GridFS file _id
 */
const uploadPDF = (fileBuffer, filename, metadata = {}) => {
  return new Promise((resolve, reject) => {
    try {
      const bucket = getGridFSBucket();
      const readableStream = new Readable();
      readableStream.push(fileBuffer);
      readableStream.push(null);

      const uploadStream = bucket.openUploadStream(filename, {
        contentType: 'application/pdf',
        metadata: {
          ...metadata,
          uploadedAt: new Date()
        }
      });

      uploadStream.on('error', (err) => reject(err));
      uploadStream.on('finish', () => resolve(uploadStream.id));

      readableStream.pipe(uploadStream);
    } catch (err) {
      reject(err);
    }
  });
};

/**
 * Opens a download stream for a GridFS stored PDF.
 * @param {string|mongoose.Types.ObjectId} gridFsFileId
 * @returns {GridFSBucketReadStream}
 */
const downloadPDFStream = (gridFsFileId) => {
  const bucket = getGridFSBucket();
  const fileId =
    typeof gridFsFileId === 'string'
      ? new mongoose.Types.ObjectId(gridFsFileId)
      : gridFsFileId;
  return bucket.openDownloadStream(fileId);
};

/**
 * Reads a complete PDF from GridFS into a Buffer.
 * @param {string|mongoose.Types.ObjectId} gridFsFileId
 * @returns {Promise<Buffer>}
 */
const downloadPDFBuffer = (gridFsFileId) => {
  return new Promise((resolve, reject) => {
    try {
      const stream = downloadPDFStream(gridFsFileId);
      const chunks = [];
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('error', (err) => reject(err));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
    } catch (err) {
      reject(err);
    }
  });
};

/**
 * Deletes a PDF file from GridFS.
 * @param {string|mongoose.Types.ObjectId} gridFsFileId
 * @returns {Promise<void>}
 */
const deletePDF = async (gridFsFileId) => {
  if (!gridFsFileId) return;
  const bucket = getGridFSBucket();
  const fileId =
    typeof gridFsFileId === 'string'
      ? new mongoose.Types.ObjectId(gridFsFileId)
      : gridFsFileId;

  try {
    await bucket.delete(fileId);
  } catch (err) {
    // Ignore FileNotFound error during cleanup
    if (err && err.message && !err.message.includes('FileNotFound')) {
      throw err;
    }
  }
};

/**
 * Checks whether a file exists in GridFS.
 * @param {string|mongoose.Types.ObjectId} gridFsFileId
 * @returns {Promise<boolean>}
 */
const fileExistsInGridFS = async (gridFsFileId) => {
  try {
    if (!gridFsFileId) return false;
    const bucket = getGridFSBucket();
    const fileId =
      typeof gridFsFileId === 'string'
        ? new mongoose.Types.ObjectId(gridFsFileId)
        : gridFsFileId;

    const files = await bucket.find({ _id: fileId }).limit(1).toArray();
    return files.length > 0;
  } catch (err) {
    return false;
  }
};

module.exports = {
  getGridFSBucket,
  uploadPDF,
  downloadPDFStream,
  downloadPDFBuffer,
  deletePDF,
  fileExistsInGridFS
};
