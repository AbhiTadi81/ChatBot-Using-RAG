const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Document = require('../models/Document');
const aiServiceClient = require('../services/aiServiceClient');
const { sendSuccess, sendError } = require('../utils/responseUtils');

class ChatController {
  /**
   * Helper to validate user-owned completed documents.
   */
  async getValidatedDocumentIds(userId, documentIds) {
    if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
      return [];
    }
    const ownedDocs = await Document.find({
      _id: { $in: documentIds },
      userId: userId
    }).select('_id');
    return ownedDocs.map((d) => d._id.toString());
  }

  /**
   * Helper to resolve or create a conversation for the user.
   */
  async resolveOrCreateConversation(userId, conversationId, userQuery, validatedDocIds) {
    let conversation = null;
    if (conversationId && conversationId !== 'new') {
      conversation = await Conversation.findOne({
        _id: conversationId,
        userId: userId
      });
      if (!conversation) {
        throw new Error('CONVERSATION_NOT_FOUND');
      }
    }

    if (!conversation) {
      const titleSnippet =
        userQuery.length > 35 ? `${userQuery.slice(0, 35)}...` : userQuery;
      conversation = await Conversation.create({
        userId: userId,
        title: titleSnippet,
        documentIds: validatedDocIds,
        lastMessageAt: new Date(),
        messageCount: 0
      });
    } else if (validatedDocIds.length > 0) {
      // Merge selected documents into conversation
      const existing = (conversation.documentIds || []).map((id) => id.toString());
      const merged = Array.from(new Set([...existing, ...validatedDocIds]));
      conversation.documentIds = merged;
    }

    return conversation;
  }

  /**
   * POST /api/chat
   * Supports both non-streaming JSON and streaming SSE based on request payload/headers.
   */
  async chat(req, res, next) {
    try {
      const { conversationId, message, documentIds = [], stream = false } = req.body;

      if (!message || !message.trim()) {
        return sendError(res, 400, 'Message content cannot be empty.');
      }

      // Check if client requested SSE stream
      const isStreamRequested =
        stream === true ||
        req.headers.accept?.includes('text/event-stream') ||
        req.path.endsWith('/stream');

      if (isStreamRequested) {
        return this.streamChat(req, res, next);
      }

      const userQuery = message.trim();
      const validatedDocIds = await this.getValidatedDocumentIds(req.user._id, documentIds);

      let conversation;
      try {
        conversation = await this.resolveOrCreateConversation(
          req.user._id,
          conversationId,
          userQuery,
          validatedDocIds
        );
      } catch (err) {
        if (err.message === 'CONVERSATION_NOT_FOUND') {
          return sendError(res, 404, 'Conversation not found');
        }
        throw err;
      }

      // 1. Persist user message in MongoDB
      const userMessage = await Message.create({
        conversationId: conversation._id,
        userId: req.user._id,
        role: 'user',
        content: userQuery,
        status: 'completed'
      });

      // 2. Query AI microservice
      const namespace = `user_${req.user._id}`;
      const aiResponse = await aiServiceClient.chat({
        query: userQuery,
        documentIds: validatedDocIds,
        namespace,
        topK: 5
      });

      const answer = aiResponse.answer || 'No response generated.';
      const citations = (aiResponse.citations || []).map((c) => ({
        documentId: c.document_id || '',
        filename: c.source || '',
        source: c.source || 'Document',
        page: c.page || 1,
        pageNumber: c.page || 1,
        chunkId: c.chunk_id || '',
        score: c.score || 0,
        snippet: c.snippet || ''
      }));

      // 3. Persist assistant response in MongoDB
      const assistantMessage = await Message.create({
        conversationId: conversation._id,
        userId: req.user._id,
        role: 'assistant',
        content: answer,
        sources: citations,
        status: 'completed'
      });

      // 4. Update conversation metadata
      conversation.lastMessageAt = new Date();
      conversation.messageCount = await Message.countDocuments({
        conversationId: conversation._id
      });
      await conversation.save();

      return sendSuccess(res, 200, 'Response generated successfully', {
        answer,
        conversationId: conversation._id,
        messageId: assistantMessage._id,
        sources: citations,
        citations,
        message: assistantMessage,
        userMessage,
        assistantMessage
      });
    } catch (error) {
      console.error('[Chat Controller Error]', error.message);
      next(error);
    }
  }

  /**
   * POST /api/chat/stream
   * Real-time Server-Sent Events (SSE) token streaming.
   */
  async streamChat(req, res, next) {
    try {
      const { conversationId, message, documentIds = [] } = req.body;
      const userQuery = (message || '').trim();

      if (!userQuery) {
        return sendError(res, 400, 'Message cannot be empty.');
      }

      const validatedDocIds = await this.getValidatedDocumentIds(req.user._id, documentIds);

      let conversation;
      try {
        conversation = await this.resolveOrCreateConversation(
          req.user._id,
          conversationId,
          userQuery,
          validatedDocIds
        );
      } catch (err) {
        if (err.message === 'CONVERSATION_NOT_FOUND') {
          return sendError(res, 404, 'Conversation not found');
        }
        throw err;
      }

      // 1. Persist user message in MongoDB
      const userMessage = await Message.create({
        conversationId: conversation._id,
        userId: req.user._id,
        role: 'user',
        content: userQuery,
        status: 'completed'
      });

      // 2. Setup SSE headers
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      // Emit initialization event with conversationId and title
      res.write(
        `data: ${JSON.stringify({
          type: 'init',
          conversationId: conversation._id,
          title: conversation.title,
          userMessageId: userMessage._id
        })}\n\n`
      );

      // 3. Request stream from Python AI microservice
      let accumulatedAnswer = '';
      let accumulatedCitations = [];

      try {
        const stream = await aiServiceClient.streamChat({
          query: userQuery,
          documentIds: validatedDocIds,
          namespace: `user_${req.user._id}`,
          topK: 5
        });

        let buffer = '';

        stream.on('data', (chunk) => {
          buffer += chunk.toString();
          const lines = buffer.split('\n\n');
          buffer = lines.pop(); // keep remainder

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const jsonStr = line.slice(6).trim();
              if (!jsonStr) continue;
              try {
                const parsed = JSON.parse(jsonStr);
                if (parsed.type === 'token') {
                  accumulatedAnswer += parsed.content;
                } else if (parsed.type === 'citations') {
                  accumulatedCitations = (parsed.citations || []).map((c) => ({
                    documentId: c.document_id || '',
                    filename: c.source || '',
                    source: c.source || 'Document',
                    page: c.page || 1,
                    pageNumber: c.page || 1,
                    chunkId: c.chunk_id || '',
                    score: c.score || 0,
                    snippet: c.snippet || ''
                  }));
                }
                res.write(`data: ${JSON.stringify(parsed)}\n\n`);
              } catch (e) {
                res.write(`${line}\n\n`);
              }
            }
          }
        });

        stream.on('end', async () => {
          // Persist assistant message in MongoDB
          let assistantMsg = null;
          if (accumulatedAnswer) {
            assistantMsg = await Message.create({
              conversationId: conversation._id,
              userId: req.user._id,
              role: 'assistant',
              content: accumulatedAnswer,
              sources: accumulatedCitations,
              status: 'completed'
            });

            conversation.lastMessageAt = new Date();
            conversation.messageCount = await Message.countDocuments({
              conversationId: conversation._id
            });
            await conversation.save();
          }

          res.write(
            `data: ${JSON.stringify({
              type: 'done',
              messageId: assistantMsg?._id || null
            })}\n\n`
          );
          res.end();
        });

        stream.on('error', async (streamErr) => {
          console.error('[AI Stream Error]', streamErr.message);
          res.write(
            `data: ${JSON.stringify({
              type: 'error',
              message: streamErr.message
            })}\n\n`
          );
          res.end();
        });
      } catch (err) {
        console.error('[Stream Connection Error]', err.message);
        res.write(
          `data: ${JSON.stringify({
            type: 'error',
            message: err.message
          })}\n\n`
        );
        res.end();
      }
    } catch (error) {
      console.error('[streamChat Controller Error]', error.message);
      next(error);
    }
  }

  /**
   * GET /api/conversations (and /api/chat/conversations)
   */
  async getConversations(req, res, next) {
    try {
      const conversations = await Conversation.find({ userId: req.user._id })
        .populate('documentIds', 'originalFilename storedFilename fileSize totalPages')
        .sort({ lastMessageAt: -1, updatedAt: -1 });

      return sendSuccess(res, 200, 'Conversations retrieved', conversations);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/conversations (and /api/chat/conversations)
   */
  async createConversation(req, res, next) {
    try {
      const { title = 'New Conversation', documentIds = [] } = req.body;
      const validatedDocIds = await this.getValidatedDocumentIds(req.user._id, documentIds);

      const conversation = await Conversation.create({
        userId: req.user._id,
        title: title.slice(0, 100),
        documentIds: validatedDocIds,
        lastMessageAt: new Date(),
        messageCount: 0
      });

      return sendSuccess(res, 201, 'Conversation created', conversation);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/conversations/:id (and /api/chat/conversations/:id)
   */
  async getConversationById(req, res, next) {
    try {
      const conversation = await Conversation.findOne({
        _id: req.params.id,
        userId: req.user._id
      }).populate('documentIds', 'originalFilename storedFilename fileSize totalPages');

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

  /**
   * GET /api/conversations/:id/messages
   * Returns paginated messages for a conversation.
   */
  async getConversationMessages(req, res, next) {
    try {
      const conversation = await Conversation.findOne({
        _id: req.params.id,
        userId: req.user._id
      });

      if (!conversation) {
        return sendError(res, 404, 'Conversation not found');
      }

      const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
      const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
      const skip = req.query.skip !== undefined ? parseInt(req.query.skip, 10) : (page - 1) * limit;

      const totalMessages = await Message.countDocuments({
        conversationId: conversation._id
      });

      const messages = await Message.find({ conversationId: conversation._id })
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(limit);

      return sendSuccess(res, 200, 'Messages retrieved', {
        messages,
        total: totalMessages,
        limit,
        skip,
        page,
        hasMore: skip + messages.length < totalMessages
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/conversations/:id
   */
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

  /**
   * DELETE /api/conversations/:id
   */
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
}

module.exports = new ChatController();
