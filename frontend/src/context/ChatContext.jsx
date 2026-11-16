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

  const loadDocuments = async () => {
    try {
      const res = await documentService.getDocuments();
      if (res.success && res.data) {
        setDocuments(res.data);
      }
    } catch (e) {
      console.error('Failed to load documents:', e);
    }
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
    const res = await documentService.uploadDocument(file, onProgress);
    if (res.success && res.data) {
      setDocuments((prev) => [res.data, ...prev]);
      // Auto-select uploaded document
      setSelectedDocumentIds((prev) => Array.from(new Set([...prev, res.data._id])));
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

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
    }
  };

  const sendMessage = async (content) => {
    if (!content.trim() || isStreaming) return;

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
    let targetConversationId = currentConversation?._id || 'new';

    await chatService.streamMessage({
      conversationId: targetConversationId,
      message: content.trim(),
      documentIds: selectedDocumentIds,
      signal: controller.signal,
      onInit: (initData) => {
        if (!currentConversation) {
          setCurrentConversation({
            _id: initData.conversationId,
            title: initData.title
          });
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
