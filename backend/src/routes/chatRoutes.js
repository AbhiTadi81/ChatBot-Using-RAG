const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const authenticate = require('../middleware/authenticate');
const { validateMessageInput } = require('../validators/chatValidator');

// All chat routes are protected
router.use(authenticate);

// Main RAG Chat endpoints
router.post('/', validateMessageInput, (req, res, next) => {
  chatController.chat(req, res, next);
});

router.post('/stream', validateMessageInput, (req, res, next) => {
  chatController.streamChat(req, res, next);
});

// Conversation management under /api/chat/conversations
router.get('/conversations', (req, res, next) => {
  chatController.getConversations(req, res, next);
});

router.post('/conversations', (req, res, next) => {
  chatController.createConversation(req, res, next);
});

router.get('/conversations/:id', (req, res, next) => {
  chatController.getConversationById(req, res, next);
});

router.get('/conversations/:id/messages', (req, res, next) => {
  chatController.getConversationMessages(req, res, next);
});

router.post('/conversations/:id/end', (req, res, next) => {
  chatController.endConversation(req, res, next);
});

router.patch('/conversations/:id', (req, res, next) => {
  chatController.updateConversation(req, res, next);
});

router.delete('/conversations/:id', (req, res, next) => {
  chatController.deleteConversation(req, res, next);
});

module.exports = router;
