const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Document = require('../models/Document');
const BackgroundJob = require('../models/BackgroundJob');
const aiServiceClient = require('../services/aiServiceClient');
const gridFsService = require('../services/gridFsService');
const jobQueue = require('../services/jobQueue');
const cacheService = require('../services/cacheService');
const { sendSuccess, sendError } = require('../utils/responseUtils');
const {
  isDefaultConversationTitle,
  buildConversationTitle
} = require('../utils/conversationTitle');

const mapAiCitations = (rawCitations = []) =>
  (Array.isArray(rawCitations) ? rawCitations : []).map((c) => ({
    documentId: c.document_id || '',
    filename: c.filename || c.source || '',
    source: c.source || c.filename || 'Document',
    page: c.page || c.page_number || 1,
    pageNumber: c.page_number || c.page || 1,
    chunkId: c.chunk_id || '',
    score: c.score || 0,
    rerankScore: c.rerank_score ?? null,
    rrfScore: c.rrf_score ?? null,
    denseScore: c.dense_score ?? null,
    sparseScore: c.sparse_score ?? null,
    retrievalSources: Array.isArray(c.retrieval_sources) ? c.retrieval_sources : [],
    sectionHeading: c.section_heading || '',
    snippet: c.snippet || ''
  }));

const writeSse = async (res, event) => {
  if (res.write(`data: ${JSON.stringify(event)}\n\n`)) return;
  await new Promise((resolve, reject) => {
    const cleanup = () => {
      res.removeListener('drain', onDrain);
      res.removeListener('close', onClose);
    };
    const onDrain = () => {
      cleanup();
      resolve();
    };
    const onClose = () => {
      cleanup();
      reject(new Error('Client disconnected during stream backpressure.'));
    };
    res.once('drain', onDrain);
    res.once('close', onClose);
  });
};

class ChatController {
  /**
   * Helper to validate user-owned completed documents.
   */
  async getConversationDocumentIds(conversation, requestedDocumentIds) {
    const attachedIds = (conversation.documentIds || []).map((id) => id.toString());
    const requestedIds = Array.isArray(requestedDocumentIds)
      ? new Set(requestedDocumentIds.map(String))
      : new Set(attachedIds);
    const documentIds = attachedIds.filter((id) => requestedIds.has(id));
    if (documentIds.length === 0) {
      return { ids: [], notReady: false };
    }
    const documents = await Document.find({
      _id: { $in: documentIds },
      userId: conversation.userId,
      conversationId: conversation._id
    }).select('_id ingestionStatus');
    const inFlightStatuses = ['UPLOADED', 'PROCESSING', 'EXTRACTING', 'CHUNKING', 'EMBEDDING', 'INDEXING'];
    const notReady = documents.some((document) => inFlightStatuses.includes(document.ingestionStatus));
    return {
      ids: documents
        .filter((document) => document.ingestionStatus === 'COMPLETED')
        .map((document) => document._id.toString()),
      notReady
    };
  }

  /**
   * Helper to resolve or create a conversation for the user.
   */
  async resolveOrCreateConversation(userId, conversationId, userQuery) {
    let conversation = null;
    if (conversationId && conversationId !== 'new') {
      conversation = await Conversation.findOne({
        _id: conversationId,
        userId: userId
      });
      if (!conversation) {
        throw new Error('CONVERSATION_NOT_FOUND');
      }
      if ((conversation.status || 'ACTIVE') !== 'ACTIVE') {
        throw new Error('CONVERSATION_NOT_ACTIVE');
      }
    }

    if (!conversation) {
      conversation = await Conversation.create({
        userId: userId,
        title: buildConversationTitle(userQuery),
        documentIds: [],
        lastMessageAt: new Date(),
        messageCount: 0
      });
      return conversation;
    }

    if (isDefaultConversationTitle(conversation.title)) {
      let nextTitle = buildConversationTitle(userQuery);
      if (conversation.documentIds && conversation.documentIds.length > 0) {
        const firstDoc = await Document.findOne({ conversationId: conversation._id })
          .sort({ createdAt: 1 })
          .select('originalFilename')
          .lean();
        if (firstDoc?.originalFilename) {
          nextTitle = buildConversationTitle(firstDoc.originalFilename, { stripPdfExt: true });
        }
      } else {
        const firstMsg = await Message.findOne({
          conversationId: conversation._id,
          role: 'user'
        })
          .sort({ createdAt: 1 })
          .select('content')
          .lean();
        if (firstMsg?.content) {
          nextTitle = buildConversationTitle(firstMsg.content);
        }
      }

      if (!isDefaultConversationTitle(nextTitle)) {
        conversation.title = nextTitle;
        await conversation.save();
      }
    }

    return conversation;
  }

  /**
   * POST /api/chat
   * Supports both non-streaming JSON and streaming SSE based on request payload/headers.
   */
  async chat(req, res, next) {
    try {
      const { conversationId, message, documentIds, stream = false } = req.body;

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
      let conversation;
      try {
        conversation = await this.resolveOrCreateConversation(
          req.user._id,
          conversationId,
          userQuery
        );
      } catch (err) {
        if (err.message === 'CONVERSATION_NOT_FOUND') {
          return sendError(res, 404, 'Conversation not found');
        }
        if (err.message === 'CONVERSATION_NOT_ACTIVE') {
          return sendError(res, 409, 'This conversation is closed and cannot accept new messages.');
        }
        throw err;
      }
      const scopedDocuments = await this.getConversationDocumentIds(conversation, documentIds);
      if (scopedDocuments.notReady) {
        return sendError(res, 409, 'Wait for selected documents to finish processing before sending a question.');
      }
      const validatedDocIds = scopedDocuments.ids;

      // 1. Persist user message in MongoDB
      const userMessage = await Message.create({
        conversationId: conversation._id,
        userId: req.user._id,
        role: 'user',
        content: userQuery,
        status: 'completed'
      });
      await cacheService.invalidateUser(req.user._id);

      // 2. Query AI microservice
      const topK = req.body?.topK ? Math.min(20, Math.max(1, Number(req.body.topK))) : 8;
      const retrievalMode =
        typeof req.body?.retrievalMode === 'string' ? req.body.retrievalMode.trim() : null;
      let aiResponse;
      try {
        aiResponse = await aiServiceClient.chat({
          query: userQuery,
          conversationId: conversation._id.toString(),
          documentIds: validatedDocIds,
          topK,
          retrievalMode
        });
      } catch (error) {
        userMessage.status = 'failed';
        await userMessage.save();
        throw error;
      }

      const stillActive = await Conversation.exists({
        _id: conversation._id,
        userId: req.user._id,
        $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
      });
      if (!stillActive) {
        userMessage.status = 'failed';
        await userMessage.save();
        return sendError(res, 409, 'This conversation ended before the response completed.');
      }

      const answer = aiResponse.answer || 'No response generated.';
      const citations = mapAiCitations(aiResponse.citations);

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
      await cacheService.invalidateUser(req.user._id);

      return sendSuccess(res, 200, 'Response generated successfully', {
        answer,
        conversationId: conversation._id,
        title: conversation.title,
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
    let upstream;
    let userMessage;
    let disconnected = false;
    const abortUpstream = () => {
      disconnected = true;
      if (upstream && !upstream.destroyed) {
        upstream.destroy(new Error('Client disconnected.'));
      }
    };
    const onResponseClose = () => {
      if (!res.writableEnded) abortUpstream();
    };
    req.once('aborted', abortUpstream);
    res.once('close', onResponseClose);

    try {
      const { conversationId, message, documentIds } = req.body;
      const userQuery = (message || '').trim();

      if (!userQuery) {
        return sendError(res, 400, 'Message cannot be empty.');
      }

      let conversation;
      try {
        conversation = await this.resolveOrCreateConversation(
          req.user._id,
          conversationId,
          userQuery
        );
      } catch (err) {
        if (err.message === 'CONVERSATION_NOT_FOUND') {
          return sendError(res, 404, 'Conversation not found');
        }
        if (err.message === 'CONVERSATION_NOT_ACTIVE') {
          return sendError(res, 409, 'This conversation is closed and cannot accept new messages.');
        }
        throw err;
      }
      const scopedDocuments = await this.getConversationDocumentIds(conversation, documentIds);
      if (scopedDocuments.notReady) {
        return sendError(res, 409, 'Wait for selected documents to finish processing before sending a question.');
      }
      const validatedDocIds = scopedDocuments.ids;

      const activeConversation = await Conversation.exists({
        _id: conversation._id,
        userId: req.user._id,
        $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
      });
      if (!activeConversation) {
        return sendError(res, 409, 'This conversation is closing and cannot accept new messages.');
      }

      userMessage = await Message.create({
        conversationId: conversation._id,
        userId: req.user._id,
        role: 'user',
        content: userQuery,
        status: 'completed'
      });
      await cacheService.invalidateUser(req.user._id);

      // 2. Setup SSE headers
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      // Emit initialization event with conversationId and title
      await writeSse(res, {
        type: 'init',
        conversationId: conversation._id,
        title: conversation.title,
        userMessageId: userMessage._id
      });
      let accumulatedAnswer = '';
      let accumulatedCitations = [];
      let streamFailure = false;
      const processFrame = async (frame) => {
        const data = frame
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart())
          .join('\n');
        if (!data) return;
        const parsed = JSON.parse(data);
        if (parsed.type === 'token' && typeof parsed.content === 'string') {
          accumulatedAnswer += parsed.content;
        } else if (parsed.type === 'citations') {
          accumulatedCitations = mapAiCitations(parsed.citations);
          parsed.citations = accumulatedCitations;
        } else if (parsed.type === 'error') {
          streamFailure = true;
          parsed.message = 'The AI service could not complete this response.';
        }
        if (parsed.type !== 'done') await writeSse(res, parsed);
      };

      const topK = req.body?.topK ? Math.min(20, Math.max(1, Number(req.body.topK))) : 8;
      const retrievalMode =
        typeof req.body?.retrievalMode === 'string' ? req.body.retrievalMode.trim() : null;
      upstream = await aiServiceClient.streamChat({
        query: userQuery,
        conversationId: conversation._id.toString(),
        documentIds: validatedDocIds,
        topK,
        retrievalMode
      });

      let buffer = '';
      for await (const chunk of upstream) {
        if (disconnected) break;
        buffer += chunk.toString();
        let delimiterIndex;
        while ((delimiterIndex = buffer.indexOf('\n\n')) !== -1) {
          const frame = buffer.slice(0, delimiterIndex);
          buffer = buffer.slice(delimiterIndex + 2);
          await processFrame(frame);
        }
      }
      if (!disconnected && buffer.trim()) await processFrame(buffer);
      if (disconnected) {
        userMessage.status = 'failed';
        await userMessage.save();
        return;
      }
      if (streamFailure || !accumulatedAnswer) {
        userMessage.status = 'failed';
        await userMessage.save();
        if (!streamFailure) {
          await writeSse(res, {
            type: 'error',
            message: 'The response was not completed; please try again.'
          });
        }
        return res.end();
      }

      const stillActive = await Conversation.exists({
        _id: conversation._id,
        userId: req.user._id,
        $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
      });
      if (!stillActive) {
        userMessage.status = 'failed';
        await userMessage.save();
        await writeSse(res, {
          type: 'error',
          message: 'This conversation ended before the response completed.'
        });
        return res.end();
      }

      const assistantMessage = await Message.create({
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
      await cacheService.invalidateUser(req.user._id);
      await writeSse(res, { type: 'done', messageId: assistantMessage._id });
      return res.end();
    } catch (error) {
      console.error('[Stream Chat Error]', error.message);
      if (userMessage && userMessage.status !== 'failed') {
        userMessage.status = 'failed';
        try {
          await userMessage.save();
        } catch (persistError) {
          console.error('[Stream Chat] Could not mark user message failed:', persistError.message);
        }
      }
      if (disconnected) return;
      if (res.headersSent) {
        if (!res.writableEnded && !res.destroyed) {
          try {
            await writeSse(res, {
              type: 'error',
              message: 'The response could not be completed; please try again.'
            });
          } catch (writeError) {
            console.error('[Stream Chat] Could not send stream error:', writeError.message);
          }
          res.end();
        }
        return;
      }
      return next(error);
    } finally {
      req.removeListener('aborted', abortUpstream);
      res.removeListener('close', onResponseClose);
    }
  }

  /**
   * GET /api/conversations (and /api/chat/conversations)
   */
  async getConversations(req, res, next) {
    try {
      const cacheKey = cacheService.userKey(req.user._id, 'conversations');
      const cachedConversations = await cacheService.get(cacheKey);
      if (cachedConversations !== null) {
        return sendSuccess(res, 200, 'Conversations retrieved', cachedConversations);
      }

      const conversations = await Conversation.find({ userId: req.user._id })
        .populate('documentIds', 'originalFilename storedFilename fileSize totalPages totalChunks ingestionStatus')
        .sort({ lastMessageAt: -1, updatedAt: -1 });

      await cacheService.set(cacheKey, conversations, 15);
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
      const { title = 'New Conversation' } = req.body;

      const conversation = await Conversation.create({
        userId: req.user._id,
        title: title.slice(0, 100),
        documentIds: [],
        lastMessageAt: new Date(),
        messageCount: 0
      });

      await cacheService.invalidateUser(req.user._id);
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
      const cacheKey = cacheService.userKey(req.user._id, `conversation:${req.params.id}`);
      const cachedConversation = await cacheService.get(cacheKey);
      if (cachedConversation !== null) {
        return sendSuccess(res, 200, 'Conversation loaded', cachedConversation);
      }

      const conversation = await Conversation.findOne({
        _id: req.params.id,
        userId: req.user._id
      }).populate('documentIds', 'originalFilename storedFilename fileSize totalPages totalChunks ingestionStatus');

      if (!conversation) {
        return sendError(res, 404, 'Conversation not found');
      }

      const messages = await Message.find({ conversationId: conversation._id }).sort({
        createdAt: 1
      });

      const result = {
        conversation,
        messages
      };
      await cacheService.set(cacheKey, result, 15);
      return sendSuccess(res, 200, 'Conversation loaded', result);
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
      const cacheKey = cacheService.userKey(
        req.user._id,
        `messages:${req.params.id}:${limit}:${skip}`
      );
      const cachedMessages = await cacheService.get(cacheKey);
      if (cachedMessages !== null) {
        return sendSuccess(res, 200, 'Messages retrieved', cachedMessages);
      }

      const totalMessages = await Message.countDocuments({
        conversationId: conversation._id
      });

      const messages = await Message.find({ conversationId: conversation._id })
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(limit);

      const result = {
        messages,
        total: totalMessages,
        limit,
        skip,
        page,
        hasMore: skip + messages.length < totalMessages
      };
      await cacheService.set(cacheKey, result, 10);
      return sendSuccess(res, 200, 'Messages retrieved', result);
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
      if (title !== undefined) {
        const cleanedTitle = typeof title === 'string' ? title.trim().slice(0, 100) : '';
        if (!cleanedTitle) {
          return sendError(res, 400, 'Conversation title cannot be empty.');
        }
        updateData.title = cleanedTitle;
      }
      if (isPinned !== undefined) updateData.isPinned = Boolean(isPinned);

      const conversation = await Conversation.findOneAndUpdate(
        { _id: req.params.id, userId: req.user._id },
        updateData,
        { new: true }
      );

      if (!conversation) {
        return sendError(res, 404, 'Conversation not found');
      }

      await cacheService.invalidateUser(req.user._id);
      return sendSuccess(res, 200, 'Conversation updated', conversation);
    } catch (error) {
      next(error);
    }
  }

  async endConversation(req, res, next) {
    try {
      let conversation = await Conversation.findOne({
        _id: req.params.id,
        userId: req.user._id
      });
      if (!conversation) {
        return sendError(res, 404, 'Conversation not found');
      }
      if (conversation.status === 'CLOSED') {
        return sendSuccess(res, 200, 'Conversation is already closed', conversation);
      }

      if (!['CLOSING', 'CLEANUP_PENDING'].includes(conversation.status)) {
        conversation = await Conversation.findOneAndUpdate(
          {
            _id: conversation._id,
            userId: req.user._id,
            $or: [{ status: 'ACTIVE' }, { status: { $exists: false } }]
          },
          {
            $set: {
              status: 'CLOSING',
              cleanupRequestedAt: new Date(),
              cleanupError: ''
            }
          },
          { new: true }
        );
        if (!conversation) {
          return sendError(res, 409, 'Conversation state changed; refresh and try again.');
        }
      }

      try {
        await jobQueue.enqueueCleanup({
          conversationId: conversation._id.toString()
        });
        await cacheService.invalidateUser(req.user._id);
      } catch (queueError) {
        await Conversation.updateOne(
          { _id: conversation._id, status: 'CLOSING' },
          {
            $set: {
              status: 'CLEANUP_PENDING',
              cleanupError: 'Cleanup could not be queued in MongoDB. Retry End Chat.'
            }
          }
        );
        await cacheService.invalidateUser(req.user._id);
        return sendError(res, 503, 'Cleanup could not be queued. Please retry.');
      }

      return sendSuccess(res, 202, 'Conversation is closing; cleanup has been queued.', {
        ...conversation.toObject(),
        status: 'CLOSING'
      });
    } catch (error) {
      return next(error);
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

      const convDocs = await Document.find({
        conversationId: req.params.id,
        userId: req.user._id
      }).select('_id gridFsFileId ingestionStatus');

      await BackgroundJob.deleteMany({ conversationId: req.params.id });
      await Promise.allSettled(
        convDocs.map(async (doc) => {
          if (doc.ingestionStatus === 'COMPLETED') {
            await aiServiceClient.deleteDocument(doc._id.toString(), req.params.id);
          }
          if (doc.gridFsFileId) {
            await gridFsService.deletePDF(doc.gridFsFileId);
          }
        })
      );
      await Document.deleteMany({ conversationId: req.params.id, userId: req.user._id });
      await Message.deleteMany({ conversationId: req.params.id });
      await cacheService.invalidateUser(req.user._id);
      return sendSuccess(res, 200, 'Conversation deleted');
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ChatController();
