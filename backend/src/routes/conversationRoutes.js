const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const authenticate = require('../middleware/authenticate');

// All conversation routes are protected
router.use(authenticate);

// RESTful conversation endpoints: /api/conversations
router.get('/', (req, res, next) => {
  chatController.getConversations(req, res, next);
});

router.post('/', (req, res, next) => {
  chatController.createConversation(req, res, next);
});

router.get('/:id', (req, res, next) => {
  chatController.getConversationById(req, res, next);
});

router.get('/:id/messages', (req, res, next) => {
  chatController.getConversationMessages(req, res, next);
});

router.patch('/:id', (req, res, next) => {
  chatController.updateConversation(req, res, next);
});

router.put('/:id', (req, res, next) => {
  chatController.updateConversation(req, res, next);
});

router.delete('/:id', (req, res, next) => {
  chatController.deleteConversation(req, res, next);
});

module.exports = router;
