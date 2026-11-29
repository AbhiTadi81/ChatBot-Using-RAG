const express = require('express');
const router = express.Router();
const multer = require('multer');
const documentController = require('../controllers/documentController');
const authenticate = require('../middleware/authenticate');

// Multer memory storage (25 MB limit)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024 // 25 MB max
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['application/pdf', 'application/x-pdf', 'application/octet-stream'];
    const isPdfName = file.originalname && file.originalname.toLowerCase().endsWith('.pdf');
    if (allowedMimes.includes(file.mimetype) || isPdfName) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF documents are supported'), false);
    }
  }
});

// All document routes are protected by JWT authentication
router.use(authenticate);

// Document Management Endpoints
router.post('/upload', upload.single('file'), (req, res, next) => {
  documentController.uploadDocument(req, res, next);
});

router.get('/', (req, res, next) => {
  documentController.getDocuments(req, res, next);
});

router.get('/:id', (req, res, next) => {
  documentController.getDocumentById(req, res, next);
});

router.get('/:id/status', (req, res, next) => {
  documentController.getDocumentStatus(req, res, next);
});

router.get('/:id/download', (req, res, next) => {
  documentController.downloadDocument(req, res, next);
});

router.get('/:id/file', (req, res, next) => {
  documentController.downloadDocument(req, res, next);
});

router.post('/:id/reprocess', (req, res, next) => {
  documentController.reprocessDocument(req, res, next);
});

router.delete('/:id', (req, res, next) => {
  documentController.deleteDocument(req, res, next);
});

module.exports = router;
