import api from './api';

export const documentService = {
  async uploadDocument(file, conversationId, onProgress) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('conversationId', conversationId);

    const res = await api.post('/documents/upload', formData, {
      headers: {
        // Let the browser & Axios set multipart/form-data with the exact boundary automatically
        'Content-Type': undefined
      },
      timeout: 120000,
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentCompleted = Math.min(
            100,
            Math.round((progressEvent.loaded * 100) / progressEvent.total)
          );
          onProgress(percentCompleted);
        }
      }
    });

    return res.data;
  },

  async getDocuments(conversationId) {
    const res = await api.get('/documents', {
      params: conversationId ? { conversationId } : {}
    });
    return res.data;
  },

  async getDocumentStatus(id) {
    const res = await api.get(`/documents/${id}/status`);
    return res.data;
  },

  async reprocessDocument(id) {
    const res = await api.post(`/documents/${id}/reprocess`);
    return res.data;
  },

  async deleteDocument(id) {
    const res = await api.delete(`/documents/${id}`);
    return res.data;
  },

  async openDocument(id, filename = 'document.pdf', download = false) {
    const res = await api.get(`/documents/${id}/download`, {
      responseType: 'blob'
    });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const objectUrl = window.URL.createObjectURL(blob);
    if (download) {
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
    }
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60000);
  }
};
