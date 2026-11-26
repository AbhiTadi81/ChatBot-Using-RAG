import asyncio
from typing import AsyncGenerator, Optional
from app.core.config import settings
from app.core.logging import logger

class LLMService:
    def __init__(self):
        self._gemini_model = None
        self._model_name = settings.LLM_MODEL or "models/gemini-3.8-flash"
        self._init_gemini()

    def _init_gemini(self):
        if settings.GOOGLE_API_KEY:
            try:
                import google.generativeai as genai
                genai.configure(api_key=settings.GOOGLE_API_KEY)
                self._gemini_model = genai.GenerativeModel(
                    model_name=self._model_name
                )
                logger.info(f"Initialized Gemini GenerativeModel: {self._model_name}")
            except Exception as e:
                logger.error(f"Could not load Gemini model '{self._model_name}': {e}")
                self._gemini_model = None
        else:
            logger.error("GOOGLE_API_KEY is not set. Real LLM generation is disabled.")

    async def generate_response(self, prompt: str, context: str) -> str:
        """
        Generates a 100% genuine LLM response strictly grounded on retrieved document context.
        Zero predefined, mock, or fallback keyword-synthesized answers.
        """
        if not context or not context.strip():
            return "Based on the provided documents, I could not find information to answer your question."

        if not self._gemini_model:
            raise RuntimeError("LLM service is not initialized or GOOGLE_API_KEY is missing. Real LLM inference required.")

        full_prompt = self._build_prompt(prompt, context)
        try:
            # Execute real LLM inference asynchronously in thread pool to prevent blocking event loop
            response = await asyncio.to_thread(self._gemini_model.generate_content, full_prompt)
            if not response or not response.text:
                raise RuntimeError("LLM returned an empty response.")
            return response.text
        except Exception as e:
            logger.error(f"Gemini LLM inference error: {e}")
            raise RuntimeError(f"Real LLM inference failed: {str(e)}")

    async def stream_response(self, prompt: str, context: str) -> AsyncGenerator[str, None]:
        """
        Streams response tokens directly from the live LLM.
        """
        if not context or not context.strip():
            yield "Based on the provided documents, I could not find information to answer your question."
            return

        if not self._gemini_model:
            raise RuntimeError("LLM service is not initialized or GOOGLE_API_KEY is missing. Real LLM inference required.")

        full_prompt = self._build_prompt(prompt, context)
        try:
            # Generate real streaming content from Gemini
            response = await asyncio.to_thread(self._gemini_model.generate_content, full_prompt, stream=True)
            for chunk in response:
                if chunk.text:
                    yield chunk.text
        except Exception as e:
            logger.error(f"Gemini LLM streaming error: {e}")
            raise RuntimeError(f"Real LLM stream failed: {str(e)}")

    def _build_prompt(self, query: str, context: str) -> str:
        """
        Constructs the deterministic RAG prompt strictly binding the LLM to retrieved context.
        """
        return f"""You are Knowora, an enterprise document intelligence and deterministic RAG assistant.
Your answers must be STRICTLY and EXCLUSIVELY grounded in the provided document context below.
Do not assume, extrapolate, or use outside training knowledge to answer facts that must come from the user's documents.
If the answer cannot be found in the provided context, state clearly and concisely:
"Based on the provided documents, I could not find information to answer your question."

ACTUAL RETRIEVED DOCUMENT CONTEXT:
----------------------------------------
{context.strip() if context and context.strip() else "[No document context retrieved]"}
----------------------------------------

ACTUAL USER QUESTION:
{query.strip()}

INSTRUCTIONS:
1. Provide a direct, comprehensive, and accurate answer based solely on the context above.
2. Cite the source document name and page number when referring to specific facts.
3. If the context contains conflicting or partial information, note it explicitly.
4. Format your answer with clear markdown (bolding, bullet points, headers) for readability.
"""

llm_service = LLMService()
