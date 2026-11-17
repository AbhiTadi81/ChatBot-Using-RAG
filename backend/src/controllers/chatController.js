const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Document = require('../models/Document');
const aiServiceClient = require('../services/aiServiceClient');
const { sendSuccess, sendError } = require('../utils/responseUtils');

class ChatController {
  async getConversations(req, res, next) {
    try {
      const conversations = await Conversation.find({ userId: req.user._id })
        .populate('documentIds', 'filename originalName')
        .sort({ updatedAt: -1 });

      return sendSuccess(res, 200, 'Conversations retrieved', conversations);
    } catch (error) {
      next(error);
    }
  }

  async createConversation(req, res, next) {
    try {
      const { title = 'New Conversation', documentIds = [] } = req.body;

      // Validate document ownership
      let validatedDocIds = [];
      if (documentIds && documentIds.length > 0) {
        const ownedDocs = await Document.find({
          _id: { $in: documentIds },
          userId: req.user._id
        }).select('_id');
        validatedDocIds = ownedDocs.map((d) => d._id);
      }

      const conversation = await Conversation.create({
        userId: req.user._id,
        title: title.slice(0, 100),
        documentIds: validatedDocIds
      });

      return sendSuccess(res, 201, 'Conversation created', conversation);
    } catch (error) {
      next(error);
    }
  }

  async getConversationById(req, res, next) {
    try {
      const conversation = await Conversation.findOne({
        _id: req.params.id,
        userId: req.user._id
      }).populate('documentIds', 'filename originalName fileSize pageCount');

      if (!conversation) {
        return sendError(res, 404, 'Conversation not found');
      }

      const messages = await Message.find({ conversationId: conversation._id }).sort({
        createdAt: 1
      });

      return sendSuccess(res, 200, 'Conversation loaded', {
        conversation,
        messages
      });
    } catch (error) {
      next(error);
    }
  }

  async updateConversation(req, res, next) {
    try {
      const { title, isPinned } = req.body;
      const updateData = {};
      if (title !== undefined) updateData.title = title.trim().slice(0, 100);
      if (isPinned !== undefined) updateData.isPinned = Boolean(isPinned);

      const conversation = await Conversation.findOneAndUpdate(
        { _id: req.params.id, userId: req.user._id },
        updateData,
        { new: true }
      );

      if (!conversation) {
        return sendError(res, 404, 'Conversation not found');
      }

      return sendSuccess(res, 200, 'Conversation updated', conversation);
    } catch (error) {
      next(error);
    }
  }

  async deleteConversation(req, res, next) {
    try {
      const conversation = await Conversation.findOneAndDelete({
        _id: req.params.id,
        userId: req.user._id
      });

      if (!conversation) {
        return sendError(res, 404, 'Conversation not found');
      }

      await Message.deleteMany({ conversationId: req.params.id });
      return sendSuccess(res, 200, 'Conversation deleted');
    } catch (error) {
      next(error);
    }
  }

  async streamChat(req, res, next) {
    try {
      const { conversationId, message, documentIds = [] } = req.body;
      const userQuery = message.trim();

      // Validate document ownership to prevent cross-user document access
      let validatedDocIds = [];
      if (documentIds && documentIds.length > 0) {
        const ownedDocs = await Document.find({
          _id: { $in: documentIds },
          userId: req.user._id
        }).select('_id');
        validatedDocIds = ownedDocs.map((d) => d._id.toString());
      }

      // 1. Resolve or create conversation
      let conversation;
      if (conversationId && conversationId !== 'new') {
        conversation = await Conversation.findOne({
          _id: conversationId,
          userId: req.user._id
        });
      }

      if (!conversation) {
        // Auto-generate title from query snippet
        const titleSnippet = userQuery.length > 35 ? `${userQuery.slice(0, 35)}...` : userQuery;
        conversation = await Conversation.create({
          userId: req.user._id,
          title: titleSnippet,
          documentIds: validatedDocIds
        });
      }

      // 2. Persist user message in MongoDB
      await Message.create({
        conversationId: conversation._id,
        userId: req.user._id,
        role: 'user',
        content: userQuery
      });

      // 3. Setup SSE headers
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      // Send initial conversation metadata to client
      res.write(
        `data: ${JSON.stringify({
          type: 'init',
          conversationId: conversation._id,
          title: conversation.title
        })}\n\n`
      );

      // 4. Request stream from FastAPI
      let assistantResponse = '';
      let citations = [];

      try {
        const stream = await aiServiceClient.streamChat({
          query: userQuery,
          documentIds: validatedDocIds,
          namespace: `user_${req.user._id}`
        });

        let buffer = '';

        stream.on('data', (chunk) => {
          buffer += chunk.toString();
          const lines = buffer.split('\n\n');
          buffer = lines.pop(); // keep remainder

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const jsonStr = line.slice(6);
              try {
                const parsed = JSON.parse(jsonStr);
                if (parsed.type === 'token') {
                  assistantResponse += parsed.content;
                } else if (parsed.type === 'citations') {
                  citations = parsed.citations || [];
                }
                res.write(`data: ${jsonStr}\n\n`);
              } catch (e) {
                // pass-through raw line if not strict json
                res.write(`${line}\n\n`);
              }
            }
          }
        });

        stream.on('end', async () => {
          // 5. Persist assistant message in MongoDB
          if (assistantResponse || citations.length > 0) {
            await Message.create({
              conversationId: conversation._id,
              userId: req.user._id,
              role: 'assistant',
              content: assistantResponse || 'No response generated.',
              sources: citations
            });

            conversation.updatedAt = new Date();
            await conversation.save();
          }

          res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
          res.end();
        });

        stream.on('error', (err) => {
          console.error('[Stream Error]', err.message);
          res.write(
            `data: ${JSON.stringify({
              type: 'error',
              message: 'AI Service stream interrupted'
            })}\n\n`
          );
          res.end();
        });
      } catch (aiErr) {
        console.error('[AI Service Error]', aiErr.message);
        res.write(
          `data: ${JSON.stringify({
            type: 'error',
            message: `AI service error: ${aiErr.message}`
          })}\n\n`
        );
        res.end();
      }
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ChatController();

