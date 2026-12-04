import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { chatService } from '../services/chatService';
import { documentService } from '../services/documentService';
import { useAuth } from './AuthContext';

const NON_TERMINAL_INGESTION_STATUSES = [
  'UPLOADED',
  'PROCESSING',
  'EXTRACTING',
  'CHUNKING',
  'EMBEDDING',
  'INDEXING'
];

const ChatContext = createContext(null);

export const ChatProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [currentConversation, setCurrentConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState([]);

  const [loadingHistory, setLoadingHistory] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingAnswer, setStreamingAnswer] = useState('');
  const [streamingCitations, setStreamingCitations] = useState([]);
  const abortControllerRef = useRef(null);
  const inFlightUploadsRef = useRef(new Set());
  const selectionSeqRef = useRef(0);
  const cleanupTimersRef = useRef(new Map());

  const clearCleanupTimer = (id) => {
    const timer = cleanupTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      cleanupTimersRef.current.delete(id);
    }
  };

  useEffect(() => {
    const timers = cleanupTimersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  // Load initial conversations & documents when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadConversations();
      loadDocuments();
    } else {
      setConversations([]);
      setCurrentConversation(null);
      setMessages([]);
      setDocuments([]);
    }
  }, [isAuthenticated]);

  // Poll per-document status every 2.5s while any conversation document is non-terminal;
  // automatically stops when all documents reach COMPLETED or FAILED.
  useEffect(() => {
    if (!isAuthenticated || !currentConversation?._id) return undefined;
    const convDocs = documents.filter((d) => d.conversationId === currentConversation._id);
    const pendingDocs = convDocs.filter((d) => NON_TERMINAL_INGESTION_STATUSES.includes(d.ingestionStatus));
    if (pendingDocs.length === 0) return undefined;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const updates = await Promise.all(
          pendingDocs.map(async (doc) => {
            try {
              const res = await documentService.getDocumentStatus(doc._id);
              return res?.success && res?.data ? res.data : null;
            } catch {
              return null;
            }
          })
        );
        if (cancelled) return;
        const byId = new Map(
          updates
            .filter(Boolean)
            .map((u) => [String(u.documentId), u])
        );
        if (byId.size > 0) {
          setDocuments((prev) =>
            prev.map((d) => {
              const u = byId.get(String(d._id));
              if (!u) return d;
              return {
                ...d,
                ingestionStatus: u.ingestionStatus || u.status || d.ingestionStatus,
                ingestionError: u.ingestionError || '',
                totalPages: u.totalPages ?? d.totalPages,
                pageCount: u.totalPages ?? d.pageCount,
                totalChunks: u.totalChunks ?? d.totalChunks,
                chunksCount: u.totalChunks ?? d.chunksCount
              };
            })
          );
        }
      } catch (e) {
        console.error('Failed to poll document statuses:', e);
      }
    }, 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isAuthenticated, currentConversation?._id, documents]);

  const loadConversations = async () => {
    try {
      const res = await chatService.getConversations();
      if (res.success && res.data) {
        setConversations(res.data);
      }
    } catch (e) {
      console.error('Failed to load conversations:', e);
    }
  };

  const loadDocuments = async (conversationId) => {
    try {
      const res = await documentService.getDocuments(conversationId);
      if (res.success && res.data) {
        setDocuments(res.data);
        return res.data;
      }
    } catch (e) {
      console.error('Failed to load documents:', e);
    }
    return [];
  };

  const selectConversation = async (conversationId) => {
    if (!conversationId) {
      startNewChat();
      return;
    }
    const seq = ++selectionSeqRef.current;
    setLoadingHistory(true);
    try {
      const res = await chatService.getConversationById(conversationId);
      if (seq !== selectionSeqRef.current) return;
      if (res.success && res.data) {
        setCurrentConversation(res.data.conversation);
        setMessages(res.data.messages || []);
        const conversationDocuments = await loadDocuments(conversationId);
        if (seq !== selectionSeqRef.current) return;
        setSelectedDocumentIds(
          conversationDocuments
            .filter((document) => document.ingestionStatus === 'COMPLETED')
            .map((document) => document._id)
        );
      }
    } catch (e) {
      console.error('Failed to select conversation:', e);
    } finally {
      if (seq === selectionSeqRef.current) {
        setLoadingHistory(false);
      }
    }
  };

  const startNewChat = async (createImmediately = false) => {
    const seq = ++selectionSeqRef.current;
    stopGeneration();
    setLoadingHistory(false);
    setCurrentConversation(null);
    setMessages([]);
    setDocuments([]);
    setSelectedDocumentIds([]);
    setStreamingAnswer('');
    setStreamingCitations([]);

    if (createImmediately && isAuthenticated) {
      try {
        const created = await chatService.createConversation();
        if (created.success && created.data) {
          setConversations((prev) => [created.data, ...prev]);
          if (seq === selectionSeqRef.current) {
            setCurrentConversation(created.data);
          }
        }
      } catch (e) {
        console.error('Failed to initialize new conversation:', e);
      }
    }
  };

  const syncConversationTitle = (id, title, attachedDocId = null) => {
    setConversations((prev) =>
      prev.map((c) =>
        c._id === id
          ? {
            ...c,
            ...(title ? { title } : {}),
            ...(attachedDocId
              ? { documentIds: Array.from(new Set([...(c.documentIds || []), attachedDocId])) }
              : {})
          }
          : c
      )
    );
    setCurrentConversation((prev) =>
      prev && prev._id === id
        ? {
          ...prev,
          ...(title ? { title } : {}),
          ...(attachedDocId
            ? { documentIds: Array.from(new Set([...(prev.documentIds || []), attachedDocId])) }
            : {})
        }
        : prev
    );
  };

  const renameConversation = async (id, newTitle) => {
    try {
      const res = await chatService.updateConversation(id, { title: newTitle });
      if (res.success) {
        syncConversationTitle(id, res.data?.title || newTitle);
      }
    } catch (e) {
      console.error('Failed to rename conversation:', e);
    }
  };

  const deleteConversation = async (id) => {
    clearCleanupTimer(id);
    try {
      const res = await chatService.deleteConversation(id);
      if (res.success) {
        setConversations((prev) => prev.filter((c) => c._id !== id));
        const removedDocIds = new Set(
          documents.filter((d) => d.conversationId === id).map((d) => d._id)
        );
        if (removedDocIds.size > 0) {
          setDocuments((prev) => prev.filter((d) => d.conversationId !== id));
          setSelectedDocumentIds((prev) => prev.filter((docId) => !removedDocIds.has(docId)));
        }
        if (currentConversation?._id === id) {
          startNewChat();
        }
      }
    } catch (e) {
      console.error('Failed to delete conversation:', e);
    }
  };

  const uploadDocument = async (file, onProgress) => {
    let conversation = currentConversation;
    if (!conversation) {
      const created = await chatService.createConversation();
      if (!created.success || !created.data) {
        throw new Error(created.message || 'Could not create a conversation for this document.');
      }
      conversation = created.data;
      setCurrentConversation(conversation);
      setConversations((prev) => [conversation, ...prev]);
    }
    if (conversation.status && conversation.status !== 'ACTIVE') {
      throw new Error('Cannot upload files to an ended conversation. Start a new chat before uploading.');
    }

    const dedupeKey = `${conversation._id}:${file.name}:${file.size}`;
    if (inFlightUploadsRef.current.has(dedupeKey)) {
      throw new Error(`'${file.name}' is already uploading.`);
    }
    inFlightUploadsRef.current.add(dedupeKey);

    try {
      const res = await documentService.uploadDocument(file, conversation._id, onProgress);
      if (res.success && res.data) {
        setDocuments((prev) => [res.data, ...prev.filter((d) => d._id !== res.data._id)]);
        // Auto-select uploaded document
        setSelectedDocumentIds((prev) => Array.from(new Set([...prev, res.data._id])));
        syncConversationTitle(conversation._id, res.conversationTitle, res.data._id);
        loadConversations();
      }
      return res;
    } finally {
      inFlightUploadsRef.current.delete(dedupeKey);
    }
  };

  const endConversation = async (id = currentConversation?._id) => {
    if (!id) return;
    stopGeneration();
    clearCleanupTimer(id);
    const res = await chatService.endConversation(id);
    if (res.success) {
      if (currentConversation?._id === id) {
        setSelectedDocumentIds([]);
      }
      setDocuments((prev) => prev.filter((doc) => doc.conversationId !== id));
      setConversations((prev) =>
        prev.map((conversation) =>
          conversation._id === id ? { ...conversation, status: 'CLOSING' } : conversation
        )
      );
      setCurrentConversation((previous) =>
        previous && previous._id === id ? { ...previous, status: 'CLOSING' } : previous
      );
      const refreshStatus = async (remainingAttempts) => {
        try {
          const latest = await chatService.getConversationById(id);
          const updated = latest.data?.conversation;
          if (!latest.success || !updated) {
            clearCleanupTimer(id);
            return;
          }
          setConversations((previous) =>
            previous.map((conversation) => conversation._id === id ? updated : conversation)
          );
          setCurrentConversation((previous) =>
            previous && previous._id === id ? updated : previous
          );
          if (updated.status === 'CLOSED') {
            if (currentConversation?._id === id) {
              setSelectedDocumentIds([]);
            }
            setDocuments((prev) => prev.filter((doc) => doc.conversationId !== id));
            loadDocuments(currentConversation?._id === id ? id : undefined);
            clearCleanupTimer(id);
            return;
          }
          if (
            remainingAttempts > 0 &&
            ['CLOSING', 'CLEANUP_PENDING'].includes(updated.status)
          ) {
            const nextTimer = window.setTimeout(() => refreshStatus(remainingAttempts - 1), 2000);
            cleanupTimersRef.current.set(id, nextTimer);
          } else {
            clearCleanupTimer(id);
          }
        } catch (error) {
          clearCleanupTimer(id);
          console.error('Failed to refresh conversation cleanup status:', error);
        }
      };
      const initialTimer = window.setTimeout(() => refreshStatus(15), 1000);
      cleanupTimersRef.current.set(id, initialTimer);
    }
    return res;
  };

  const removeDocument = async (id) => {
    const res = await documentService.deleteDocument(id);
    if (res.success) {
      setDocuments((prev) => prev.filter((d) => d._id !== id));
      setSelectedDocumentIds((prev) => prev.filter((docId) => docId !== id));
      setConversations((prev) =>
        prev.map((c) => ({
          ...c,
          documentIds: (c.documentIds || []).filter((doc) => (doc._id || doc) !== id)
        }))
      );
      loadConversations();
    }
    return res;
  };

  const reprocessDocument = async (id) => {
    const res = await documentService.reprocessDocument(id);
    if (res.success && res.data) {
      setDocuments((previous) =>
        previous.map((document) => document._id === id ? res.data : document)
      );
    }
    return res;
  };

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
    }
  };

  const sendMessage = async (content) => {
    if (!content.trim() || isStreaming) return;
    let targetConversation = currentConversation;
    if (!targetConversation) {
      try {
        const created = await chatService.createConversation();
        if (!created.success || !created.data) {
          throw new Error(created.message || 'Could not create a conversation.');
        }
        targetConversation = created.data;
        setCurrentConversation(targetConversation);
        setConversations((prev) => [targetConversation, ...prev]);
      } catch (error) {
        console.error('Failed to create conversation:', error);
        setMessages((prev) => [
          ...prev,
          {
            _id: `temp_err_${Date.now()}`,
            role: 'assistant',
            content: `⚠️ Could not start conversation: ${error.message || 'Backend connection failed.'}`,
            sources: [],
            createdAt: new Date().toISOString()
          }
        ]);
        return;
      }
    }
    if (targetConversation.status && targetConversation.status !== 'ACTIVE') return;

    const userMessage = {
      _id: `temp_user_${Date.now()}`,
      role: 'user',
      content: content.trim(),
      createdAt: new Date().toISOString()
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsStreaming(true);
    setStreamingAnswer('');
    setStreamingCitations([]);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let accumulatedAnswer = '';
    let accumulatedCitations = [];
    const targetConversationId = targetConversation._id;

    await chatService.streamMessage({
      conversationId: targetConversationId,
      message: content.trim(),
      documentIds: selectedDocumentIds,
      signal: controller.signal,
      onInit: (initData) => {
        if (initData.conversationId === targetConversationId) {
          if (initData.title) {
            syncConversationTitle(targetConversationId, initData.title);
          }
          loadConversations();
        }
      },
      onToken: (token) => {
        accumulatedAnswer += token;
        setStreamingAnswer((prev) => prev + token);
      },
      onCitations: (cits) => {
        accumulatedCitations = cits;
        setStreamingCitations(cits);
      },
      onDone: () => {
        setIsStreaming(false);
        const botMessage = {
          _id: `temp_bot_${Date.now()}`,
          role: 'assistant',
          content: accumulatedAnswer,
          sources: accumulatedCitations,
          createdAt: new Date().toISOString()
        };
        setMessages((prev) => [...prev, botMessage]);
        setStreamingAnswer('');
        setStreamingCitations([]);
        loadConversations();
      },
      onError: (err) => {
        setIsStreaming(false);
        const errorMessage = {
          _id: `temp_err_${Date.now()}`,
          role: 'assistant',
          content: `⚠️ Error during response generation: ${err.message}`,
          sources: [],
          createdAt: new Date().toISOString()
        };
        setMessages((prev) => [...prev, errorMessage]);
        setStreamingAnswer('');
      }
    });
  };

  const regenerateMessage = (prompt) => {
    sendMessage(prompt);
  };

  return (
    <ChatContext.Provider
      value={{
        conversations,
        currentConversation,
        messages,
        documents,
        selectedDocumentIds,
        setSelectedDocumentIds,
        loadingHistory,
        isStreaming,
        streamingAnswer,
        streamingCitations,
        selectConversation,
        startNewChat,
        renameConversation,
        deleteConversation,
        uploadDocument,
        removeDocument,
        reprocessDocument,
        endConversation,
        sendMessage,
        regenerateMessage,
        stopGeneration,
        loadDocuments
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};
