const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const authenticate = require('../middleware/authenticate');
const { validateMessageInput } = require('../validators/chatValidator');

// All chat routes are protected
router.use(authenticate);

router.get('/conversations', chatController.getConversations);
router.post('/conversations', chatController.createConversation);
router.get('/conversations/:id', chatController.getConversationById);
router.patch('/conversations/:id', chatController.updateConversation);
router.delete('/conversations/:id', chatController.deleteConversation);

router.post('/stream', validateMessageInput, chatController.streamChat);

module.exports = router;

