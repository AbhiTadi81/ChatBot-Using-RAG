import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { chatService } from '../services/chatService';
import { documentService } from '../services/documentService';
import { useAuth } from './AuthContext';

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
    setLoadingHistory(true);
    try {
      const res = await chatService.getConversationById(conversationId);
      if (res.success && res.data) {
        setCurrentConversation(res.data.conversation);
        setMessages(res.data.messages || []);
        const conversationDocuments = await loadDocuments(conversationId);
        setSelectedDocumentIds(
          conversationDocuments
            .filter((document) => document.ingestionStatus === 'COMPLETED')
            .map((document) => document._id)
        );
      }
    } catch (e) {
      console.error('Failed to select conversation:', e);
    } finally {
      setLoadingHistory(false);
    }
  };

  const startNewChat = () => {
    setCurrentConversation(null);
    setMessages([]);
    setDocuments([]);
    setSelectedDocumentIds([]);
    setStreamingAnswer('');
    setStreamingCitations([]);
  };

  const renameConversation = async (id, newTitle) => {
    try {
      const res = await chatService.updateConversation(id, { title: newTitle });
      if (res.success) {
        setConversations((prev) =>
          prev.map((c) => (c._id === id ? { ...c, title: newTitle } : c))
        );
        if (currentConversation?._id === id) {
          setCurrentConversation((prev) => ({ ...prev, title: newTitle }));
        }
      }
    } catch (e) {
      console.error('Failed to rename conversation:', e);
    }
  };

  const deleteConversation = async (id) => {
    try {
      const res = await chatService.deleteConversation(id);
      if (res.success) {
        setConversations((prev) => prev.filter((c) => c._id !== id));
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
      throw new Error('Start a new chat before uploading documents.');
    }

    const res = await documentService.uploadDocument(file, conversation._id, onProgress);
    if (res.success && res.data) {
      setDocuments((prev) => [res.data, ...prev]);
      // Auto-select uploaded document
      setSelectedDocumentIds((prev) => Array.from(new Set([...prev, res.data._id])));
    }
    return res;
  };

  const endConversation = async (id = currentConversation?._id) => {
    if (!id) return;
    const res = await chatService.endConversation(id);
    if (res.success) {
      setConversations((prev) =>
        prev.map((conversation) =>
          conversation._id === id ? { ...conversation, status: 'CLOSING' } : conversation
        )
      );
      if (currentConversation?._id === id) {
        setCurrentConversation((previous) => ({ ...previous, status: 'CLOSING' }));
      }
      const refreshStatus = async (remainingAttempts) => {
        try {
          const latest = await chatService.getConversationById(id);
          const updated = latest.data?.conversation;
          if (!latest.success || !updated) return;
          setConversations((previous) =>
            previous.map((conversation) => conversation._id === id ? updated : conversation)
          );
          if (currentConversation?._id === id) setCurrentConversation(updated);
          if (
            remainingAttempts > 0 &&
            ['CLOSING', 'CLEANUP_PENDING'].includes(updated.status)
          ) {
            window.setTimeout(() => refreshStatus(remainingAttempts - 1), 2000);
          }
        } catch (error) {
          console.error('Failed to refresh conversation cleanup status:', error);
        }
      };
      window.setTimeout(() => refreshStatus(15), 1000);
    }
    return res;
  };

  const removeDocument = async (id) => {
    try {
      const res = await documentService.deleteDocument(id);
      if (res.success) {
        setDocuments((prev) => prev.filter((d) => d._id !== id));
        setSelectedDocumentIds((prev) => prev.filter((docId) => docId !== id));
      }
    } catch (e) {
      console.error('Failed to delete document:', e);
    }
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
