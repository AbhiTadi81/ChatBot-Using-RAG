import api from './api';

export const documentService = {
  async uploadDocument(file, onProgress) {
    const formData = new FormData();
    formData.append('file', file);

    const res = await api.post('/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percentCompleted);
        }
      }
    });

    return res.data;
  },

  async getDocuments() {
    const res = await api.get('/documents');
    return res.data;
  },

  async deleteDocument(id) {
    const res = await api.delete(`/documents/${id}`);
    return res.data;
  }
};
