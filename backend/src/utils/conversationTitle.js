const DEFAULT_CONVERSATION_TITLE = 'New Conversation';

/**
 * Returns true when a conversation still uses the empty or default placeholder title.
 */
const isDefaultConversationTitle = (title) => {
  const normalized = typeof title === 'string' ? title.trim().toLowerCase() : '';
  return !normalized || normalized === DEFAULT_CONVERSATION_TITLE.toLowerCase();
};

/**
 * Derives a clean, sidebar-friendly conversation title from user text or an uploaded PDF filename.
 */
const buildConversationTitle = (rawText, { stripPdfExt = false, maxLength = 42 } = {}) => {
  if (typeof rawText !== 'string') return DEFAULT_CONVERSATION_TITLE;
  let cleaned = rawText.trim();
  if (stripPdfExt) {
    cleaned = cleaned.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ');
  }
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  if (!cleaned) return DEFAULT_CONVERSATION_TITLE;
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength).trim()}...`;
};

module.exports = {
  DEFAULT_CONVERSATION_TITLE,
  isDefaultConversationTitle,
  buildConversationTitle
};
