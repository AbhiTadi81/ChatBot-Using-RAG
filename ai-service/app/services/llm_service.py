import asyncio
import re
from typing import AsyncGenerator, Optional
from app.core.config import settings
from app.core.logging import logger

class LLMService:
    def __init__(self):
        self._gemini_model = None
        self._init_gemini()

    def _init_gemini(self):
        if settings.GOOGLE_API_KEY:
            try:
                import google.generativeai as genai
                genai.configure(api_key=settings.GOOGLE_API_KEY)
                self._gemini_model = genai.GenerativeModel(
                    model_name="gemini-1.5-flash-latest"
                )
                logger.info("Initialized Gemini 1.5 Flash GenerativeModel")
            except Exception as e:
                logger.warning(f"Could not load Gemini model: {e}")

    async def generate_response(self, prompt: str, context: str) -> str:
        """Generates a complete response for prompt + context."""
        full_prompt = self._build_prompt(prompt, context)

        if self._gemini_model and settings.GOOGLE_API_KEY:
            try:
                response = self._gemini_model.generate_content(full_prompt)
                return response.text
            except Exception as e:
                logger.warning(f"Gemini generation failed: {e}. Falling back to internal grounded synthesizer.")

        return self._synthesize_grounded_answer(prompt, context)

    async def stream_response(self, prompt: str, context: str) -> AsyncGenerator[str, None]:
        """Streams response tokens asynchronously."""
        full_prompt = self._build_prompt(prompt, context)

        if self._gemini_model and settings.GOOGLE_API_KEY:
            try:
                response = self._gemini_model.generate_content(full_prompt, stream=True)
                for chunk in response:
                    if chunk.text:
                        yield chunk.text
                return
            except Exception as e:
                logger.warning(f"Gemini stream failed: {e}. Falling back to grounded token stream.")

        # Grounded streaming synthesis
        full_text = self._synthesize_grounded_answer(prompt, context)
        # Yield tokens with natural cadence
        words = full_text.split(" ")
        for i, word in enumerate(words):
            token = word + (" " if i < len(words) - 1 else "")
            yield token
            await asyncio.sleep(0.02)

    def _build_prompt(self, query: str, context: str) -> str:
        """Preserves the exact prompt instructions from the repository's gemini_geminiBot.py"""
        return f"""You are an advanced conversational AI intelligence platform.
Answer strictly from the context below. If the answer is not present, say "I don't know based on the provided documents."
Cite key findings with specificity, clarity, and structural formatting.

Context:
{context}

Question:
{query}
"""

    def _synthesize_grounded_answer(self, query: str, context: str) -> str:
        """
        Intelligent context extractor and summarizer that provides grounded answers
        directly from document text when an external LLM key is absent or expired.
        """
        if not context or not context.strip():
            return "I couldn't find any relevant content in the uploaded documents to answer your question. Please ensure you have uploaded a relevant PDF document."

        # Find most relevant sentences in context
        q_clean = re.sub(r"[^\w\s]", "", query.lower())
        keywords = [w for w in q_clean.split() if len(w) > 3 and w not in {
            "what", "when", "where", "which", "about", "could", "would", "should", "explain", "tell", "summarize", "does"
        }]

        paragraphs = [p.strip() for p in context.split("\n\n") if p.strip()]
        scored_paras = []
        for p in paragraphs:
            p_lower = p.lower()
            score = sum(p_lower.count(k) for k in keywords)
            scored_paras.append((score, p))

        scored_paras.sort(key=lambda x: x[0], reverse=True)
        top_passages = [p for s, p in scored_paras if s > 0][:3]
        if not top_passages and scored_paras:
            top_passages = [scored_paras[0][1]]

        answer_intro = f"Based on the provided documents:\n\n"
        body = "\n\n".join(top_passages)

        conclusion = "\n\n*Source excerpts retrieved directly from your indexed knowledge base.*"
        return f"{answer_intro}{body}{conclusion}"

llm_service = LLMService()

