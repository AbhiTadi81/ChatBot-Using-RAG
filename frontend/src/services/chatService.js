import api, { API_BASE_URL, API_CONFIG_ERROR, formatApiError } from './api';
import { buildApiUrl } from '../config/api';

export const chatService = {
  async getConversations() {
    const res = await api.get('/chat/conversations');
    return res.data;
  },

  async createConversation(title = 'New Conversation', documentIds = []) {
    const res = await api.post('/chat/conversations', { title, documentIds });
    return res.data;
  },

  async getConversationById(id) {
    const res = await api.get(`/chat/conversations/${id}`);
    return res.data;
  },

  async updateConversation(id, data) {
    const res = await api.patch(`/chat/conversations/${id}`, data);
    return res.data;
  },

  async deleteConversation(id) {
    const res = await api.delete(`/chat/conversations/${id}`);
    return res.data;
  },

  async endConversation(id) {
    const res = await api.post(`/chat/conversations/${id}/end`);
    return res.data;
  },

  async streamMessage({
    conversationId,
    message,
    documentIds = [],
    signal,
    onInit,
    onToken,
    onCitations,
    onDone,
    onError
  }) {
    const token = localStorage.getItem('beyond_token');

    let isCompleted = false;
    let hasFailed = false;
    const notifyDone = () => {
      if (!isCompleted) {
        isCompleted = true;
        if (onDone) onDone();
      }
    };

    try {
      if (API_CONFIG_ERROR || !API_BASE_URL) {
        throw new Error(
          API_CONFIG_ERROR || 'Backend API URL is not configured (VITE_API_URL).'
        );
      }

      const streamUrl = buildApiUrl(API_BASE_URL, '/chat/stream');
      const response = await fetch(streamUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          conversationId,
          message,
          documentIds
        }),
        signal
      });

      if (!response.ok) {
        if (response.status === 401 && localStorage.getItem('beyond_token')) {
          localStorage.removeItem('beyond_token');
          localStorage.removeItem('beyond_user');
          window.location.href = '/login';
          return;
        }
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Server returned ${response.status}`);
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        throw new Error(
          `Received HTML instead of an event stream from ${streamUrl}. Verify VITE_API_URL points to your backend /api endpoint.`
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop(); // save incomplete trailing chunk

        for (const event of events) {
          const lines = event.split('\n');
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6).trim();
              if (!dataStr) continue;

              try {
                const data = JSON.parse(dataStr);
                if (data.type === 'init' && onInit) {
                  onInit(data);
                } else if (data.type === 'token' && onToken) {
                  onToken(data.content);
                } else if (data.type === 'citations' && onCitations) {
                  onCitations(data.citations);
                } else if (data.type === 'done') {
                  notifyDone();
                } else if (data.type === 'error') {
                  hasFailed = true;
                  isCompleted = true;
                  if (onError) onError(new Error(data.message));
                }
              } catch (parseErr) {
                console.warn('[SSE Parse Error]', parseErr, dataStr);
              }
            }
          }
        }
      }

      if (!hasFailed) notifyDone();
    } catch (err) {
      if (err.name === 'AbortError') {
        isCompleted = true;
      } else {
        hasFailed = true;
        isCompleted = true;
        const message =
          err instanceof TypeError || /failed to fetch|networkerror/i.test(err?.message || '')
            ? formatApiError(err)
            : err?.message || 'Streaming connection failed.';
        if (onError) onError(new Error(message));
      }
    }
  }
};
