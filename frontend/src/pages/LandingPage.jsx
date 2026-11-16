import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const sampleQueries = [
  "Summarize EMEA operating profit margin benchmark",
  "Analyze Q3 expansion metrics against our FY26 goals",
  "What are the compliance rules for cross-border vectors?"
];

const answerTokens = [
  { text: "Operating ", highlight: false },
  { text: "margin ", highlight: false },
  { text: "expanded ", highlight: false },
  { text: "by ", highlight: false },
  { text: "18.4% ", highlight: true },
  { text: "in ", highlight: false },
  { text: "EMEA ", highlight: false },
  { text: "markets, ", highlight: false },
  { text: "exceeding ", highlight: false },
  { text: "the ", highlight: false },
  { text: "FY26 ", highlight: false },
  { text: "benchmark ", highlight: false },
  { text: "by ", highlight: false },
  { text: "320bps.", highlight: false }
];

const LandingPage = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // Chat window interactive simulation state
  const [queryIndex, setQueryIndex] = useState(0);
  const [typewriterText, setTypewriterText] = useState("Summarize EMEA operating profit margin benchmark");
  const [isTyping, setIsTyping] = useState(false);
  const [userQuery, setUserQuery] = useState("Summarize EMEA operating profit margin benchmark");
  const [customInput, setCustomInput] = useState("");
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [chatState, setChatState] = useState("ready"); // 'ready' | 'generating' | 'streaming' | 'completed'
  const [stepText, setStepText] = useState("Grounding tokens and pruning unverified claims...");
  const [statusMsg, setStatusMsg] = useState("Assistant awaiting instruction...");
  const [streamedWords, setStreamedWords] = useState(answerTokens);
  const [citationsVisible, setCitationsVisible] = useState(true);

  const loopTimeoutRef = useRef(null);
  const streamIntervalRef = useRef(null);

  // Auto demonstration loop
  const startGeneration = (query) => {
    setUserQuery(query);
    setChatState("generating");
    setStepText("Searching hybrid vector indices & reranking BM25...");
    setStatusMsg("Searching vector clusters...");
    setCitationsVisible(false);
    setStreamedWords([]);

    setTimeout(() => {
      setStepText("Cross-referencing verified provenance in Doc_#41...");
      setStatusMsg("Verifying cryptographic citations...");
    }, 700);

    setTimeout(() => {
      setStepText("Grounding tokens and pruning unverified claims...");
    }, 1300);

    setTimeout(() => {
      // Start streaming answer words
      setChatState("streaming");
      setStatusMsg("Grounded Answer generated (210ms)");
      let wordIdx = 0;
      const wordsAcc = [];

      clearInterval(streamIntervalRef.current);
      streamIntervalRef.current = setInterval(() => {
        if (wordIdx < answerTokens.length) {
          wordsAcc.push(answerTokens[wordIdx]);
          setStreamedWords([...wordsAcc]);
          wordIdx++;
        } else {
          clearInterval(streamIntervalRef.current);
          setChatState("completed");
          setTimeout(() => {
            setCitationsVisible(true);
          }, 200);
        }
      }, 50);
    }, 1800);
  };

  const handleManualSubmit = (e) => {
    if (e) e.preventDefault();
    const query = customInput.trim() || typewriterText || sampleQueries[0];
    setCustomInput("");
    setIsCustomMode(false);
    startGeneration(query);
  };

  const handleReplay = () => {
    clearInterval(streamIntervalRef.current);
    clearTimeout(loopTimeoutRef.current);
    const nextIdx = (queryIndex + 1) % sampleQueries.length;
    setQueryIndex(nextIdx);
    const nextQuery = sampleQueries[nextIdx];
    setTypewriterText(nextQuery);
    startGeneration(nextQuery);
  };

  return (
    <div className="bg-brand-ice text-slate-800 font-sans antialiased selection:bg-brand-lime selection:text-brand-blue min-h-screen flex flex-col justify-between overflow-x-hidden">
      {/* BEGIN: SiteNavigation */}
      <header className="w-full sticky top-0 z-50 backdrop-blur-md bg-brand-ice/90 border-b border-brand-iceBorder">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 h-20 flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3 group" data-purpose="brand-logo">
            <div className="w-10 h-10 rounded-2xl bg-brand-blue flex items-center justify-center text-white shadow-md shadow-brand-blue/30 group-hover:scale-105 transition-transform duration-300">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" viewBox="0 0 24 24">
                <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 14a4 4 0 1 1 4-4 4 4 0 0 1-4 4z"></path>
                <path d="M12 6v2m0 8v2M6 12H4m16 0h-2"></path>
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-xl font-extrabold tracking-tight text-brand-blue flex items-center gap-1">
                BEYOND <span className="text-slate-900 font-bold">AI</span>
              </span>
            </div>
          </Link>

          {/* Primary Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-[15px] font-semibold text-slate-600" data-purpose="main-nav-links">
            <a className="hover:text-brand-blue transition-colors" href="#features">Features</a>
            <a className="hover:text-brand-blue transition-colors" href="#how-it-works">How It Works</a>
            <a className="hover:text-brand-blue transition-colors" href="#architecture">Architecture</a>
          </nav>

          {/* Action & Auth Controls */}
          <div className="flex items-center gap-4" data-purpose="auth-controls">
            {isAuthenticated ? (
              <Link
                to="/chat"
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-full text-sm font-bold bg-brand-blue text-white shadow-pill hover:bg-brand-blueDark hover:shadow-lg transition-all duration-200"
              >
                Go to Workspace &rarr;
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-semibold text-slate-700 hover:text-brand-blue px-3 py-2 transition-colors"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center px-6 py-2.5 rounded-full text-sm font-bold bg-brand-blue text-white shadow-pill hover:bg-brand-blueDark hover:shadow-lg transition-all duration-200"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      {/* END: SiteNavigation */}

      {/* BEGIN: HeroSection */}
      <main className="flex-grow">
        <section className="relative pt-12 pb-24 lg:pt-16 lg:pb-32 overflow-hidden" data-purpose="hero-section">
          {/* Decorative background blur elements */}
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-blue-200/40 rounded-full blur-3xl pointer-events-none -z-10"></div>
          
          <div className="max-w-7xl mx-auto px-6 lg:px-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
              {/* Hero Left Column: Headline and Details */}
              <div className="lg:col-span-6 flex flex-col items-start" data-purpose="hero-copy">
                {/* Massive Display Typography directly matching reference font & style */}
                <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl xl:text-[84px] leading-[1.06] text-brand-blue font-bold tracking-tight mb-6">
                  Next-Gen<br />
                  Knowledge<br />
                  <span className="highlight-pill text-brand-blue">Exploration</span>
                </h1>

                {/* Subtitle and Description */}
                <div className="mb-4">
                  <span className="text-lg sm:text-xl font-bold text-slate-800 tracking-normal block">
                    Beyond Answers, Into Verified Intelligence.
                  </span>
                </div>
                <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed mb-9">
                  Transform unstructured company silos into high-fidelity conversational synthesis. Upload PDFs, enterprise wikis, and databases to discover instant answers with grounded, cryptographically verified source citations.
                </p>

                {/* Action Buttons matching rounded edge pills in reference UI */}
                <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto" data-purpose="hero-ctas">
                  <Link
                    to="/register"
                    className="px-8 py-4 rounded-full bg-brand-blue text-white font-bold text-base shadow-pill hover:bg-brand-blueDark hover:scale-[1.02] transition-all duration-200 flex items-center justify-center gap-2"
                  >
                    <span>Start Free Trial</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path d="M14 5l7 7m0 0l-7 7m7-7H3" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
                    </svg>
                  </Link>
                </div>

                {/* Trust Metrics / Quick Spec Badges */}
                <div className="mt-10 pt-8 border-t border-brand-iceBorder w-full grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-2xl font-black text-brand-blue">99.4%</p>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Citation Accuracy</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black text-slate-900">&lt;240ms</p>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Vector Retrieval</p>
                  </div>
                  <div>
                    <p className="text-2xl font-black text-slate-900">100k+</p>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pages Per Corpus</p>
                  </div>
                </div>
              </div>

              {/* Hero Right Column: Tall Modern AI Chat Window Preview */}
              <div className="lg:col-span-6 relative" data-purpose="hero-media-showcase">
                <div className="relative bg-white rounded-[36px] p-6 lg:p-7 shadow-soft-card border border-brand-iceBorder/80 transition-all duration-300 min-h-[540px] flex flex-col justify-between overflow-hidden">
                  
                  {/* Chat Window Header with Status & Replay Button */}
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-brand-blue/10 flex items-center justify-center text-brand-blue">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path d="M13 10V3L4 14h7v7l9-11h-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                        </svg>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">Beyond Synthesis Engine</span>
                          <span className={`w-2 h-2 rounded-full ${chatState === 'ready' || chatState === 'completed' ? 'bg-emerald-500 status-pulse' : 'bg-brand-blue status-pulse'}`}></span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-medium">{statusMsg}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleReplay}
                        className="text-slate-400 hover:text-brand-blue hover:bg-slate-50 p-1.5 rounded-lg transition-colors"
                        title="Replay Animation"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.038 8.038 0 01-15.357-2m15.357 2H15" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Chat Body: Conversational Dialogue Stream */}
                  <div className="flex-grow py-5 space-y-4 overflow-y-auto">
                    {/* User Message Bubble */}
                    <div className="flex justify-end transition-all duration-300 animate-fadeInUp">
                      <div className="bg-brand-blue text-white rounded-2xl rounded-tr-sm px-4 py-2.5 max-w-[85%] text-xs sm:text-sm font-medium shadow-sm">
                        {userQuery}
                      </div>
                    </div>

                    {/* AI Generating State */}
                    {chatState === 'generating' && (
                      <div className="flex items-start gap-3 transition-opacity duration-300 animate-fadeInUp">
                        <div className="w-8 h-8 rounded-full bg-brand-blue text-white flex items-center justify-center shrink-0 shadow-sm">
                          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" d="M4 12a8 8 0 018-8v8H4z" fill="currentColor"></path>
                          </svg>
                        </div>
                        <div className="bg-brand-ice/70 rounded-2xl rounded-tl-sm p-3.5 border border-brand-iceBorder max-w-[88%] w-full">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-xs font-bold text-brand-blue">{stepText}</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full overflow-hidden gemini-gradient-bar mb-2.5"></div>
                          <div className="space-y-1.5">
                            <div className="h-2 rounded bg-blue-200/50 w-4/5 animate-pulse"></div>
                            <div className="h-2 rounded bg-blue-200/50 w-3/5 animate-pulse"></div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Grounded AI Response Message Container */}
                    {(chatState === 'streaming' || chatState === 'completed' || chatState === 'ready') && (
                      <div className="flex items-start gap-3 transition-opacity duration-300 animate-fadeInUp">
                        <div className="w-8 h-8 rounded-full bg-brand-blue text-white flex items-center justify-center shrink-0 shadow-sm font-black text-xs">
                          AI
                        </div>
                        <div className="flex-grow space-y-3 bg-brand-ice/40 rounded-2xl rounded-tl-sm p-4 border border-brand-iceBorder">
                          {/* Grounded Answer Content with streamed tokens */}
                          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-normal">
                            {streamedWords.map((token, idx) => (
                              <span key={idx} className="stream-word">
                                {token.highlight ? (
                                  <span className="bg-brand-lime px-1.5 py-0.5 rounded font-bold text-slate-900 shadow-2xs">
                                    {token.text}
                                  </span>
                                ) : (
                                  token.text
                                )}
                              </span>
                            ))}
                          </p>

                          {/* Verified Provenance Citations Footer */}
                          {citationsVisible && (
                            <div className="pt-3 border-t border-brand-iceBorder transition-opacity duration-300 animate-fadeInUp">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                                  <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
                                  </svg>
                                  Verified Provenance
                                </span>
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">99.8% Match</span>
                              </div>
                              <div className="flex flex-wrap gap-2 text-[11px]">
                                <span className="inline-flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-brand-iceBorder text-slate-700 font-medium shadow-2xs hover:border-brand-blue cursor-pointer transition-colors">
                                  <svg className="w-3.5 h-3.5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                                  </svg>
                                  EMEA_Q3_Disclosure.pdf
                                  <span className="text-slate-400 font-mono text-[10px]">p.14</span>
                                </span>
                                <span className="inline-flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-brand-iceBorder text-slate-700 font-medium shadow-2xs hover:border-brand-blue cursor-pointer transition-colors">
                                  <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                                  </svg>
                                  FY26_KPI_Ledger.xlsx
                                  <span className="text-slate-400 font-mono text-[10px]">Row 84</span>
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* BOTTOM: Interactive Prompt Input Bar (ChatGPT style) */}
                  <div className="pt-3 border-t border-slate-100" data-purpose="ai-prompt-input-wrapper">
                    <form
                      onSubmit={handleManualSubmit}
                      className="relative flex items-center bg-brand-ice/70 hover:bg-brand-ice transition-colors rounded-full border border-brand-iceBorder px-4 py-2.5 shadow-inner focus-within:ring-2 focus-within:ring-brand-blue focus-within:border-brand-blue focus-within:bg-white transition-all group"
                      onClick={() => setIsCustomMode(true)}
                    >
                      {/* Leading AI Spark Icon */}
                      <div className="w-7 h-7 rounded-full bg-brand-blue/10 text-brand-blue flex items-center justify-center shrink-0 mr-2.5">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path d="M13 10V3L4 14h7v7l9-11h-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                        </svg>
                      </div>

                      {/* Input / Typing Field */}
                      <div className="flex-grow min-w-0 pr-2">
                        {isCustomMode ? (
                          <input
                            autoFocus
                            type="text"
                            value={customInput}
                            onChange={(e) => setCustomInput(e.target.value)}
                            placeholder="Ask anything across enterprise docs..."
                            className="w-full bg-transparent border-0 p-0 text-xs sm:text-sm font-semibold text-slate-800 focus:ring-0 focus:outline-none placeholder-slate-400"
                          />
                        ) : (
                          <div className="text-xs sm:text-sm font-semibold text-slate-800 truncate select-none">
                            <span>{typewriterText}</span>
                            <span className="typewriter-cursor"></span>
                          </div>
                        )}
                      </div>

                      {/* Action / Submit Button */}
                      <button
                        type="submit"
                        className="w-8 h-8 rounded-full bg-brand-blue hover:bg-brand-blueDark text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-90 transition-all duration-200 shrink-0 group-focus-within:ring-2 ring-brand-lime"
                        title="Send Query"
                      >
                        <svg className="w-4 h-4 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 12h14M12 5l7 7-7 7"></path>
                        </svg>
                      </button>
                    </form>

                    <div className="flex items-center justify-between px-3 mt-2 text-[10px] text-slate-400 font-medium">
                      <span>Deterministic RAG • Zero hallucination</span>
                      <span>Press ↵ to send</span>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BEGIN: HowItWorksFlow */}
        <section className="py-20 bg-white border-y border-brand-iceBorder" data-purpose="how-it-works-section" id="how-it-works">
          <div className="max-w-7xl mx-auto px-6 lg:px-12">
            {/* Section Header */}
            <div className="text-center max-w-2xl mx-auto mb-16">
              <div className="inline-block bg-brand-ice text-brand-blue font-bold text-xs uppercase px-4 py-1.5 rounded-full tracking-wider mb-3">
                Architectural Pipeline
              </div>
              <h2 className="font-display text-4xl lg:text-5xl text-brand-blue font-bold tracking-tight">
                How Beyond RAG Operates
              </h2>
              <p className="text-slate-600 mt-4 text-base">
                Engineered specifically to avoid model hallucinations through deterministic vector retrieval and context synthesis.
              </p>
            </div>

            {/* 3-Step Interactive Process Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Step 1 */}
              <div className="relative bg-brand-ice/50 rounded-3xl p-8 border border-brand-iceBorder hover:shadow-soft-card transition-shadow duration-300">
                <div className="w-12 h-12 rounded-2xl bg-brand-blue text-white flex items-center justify-center font-black text-xl mb-6 shadow-md shadow-brand-blue/20">
                  1
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">Ingestion & Chunking</h3>
                <p className="text-slate-600 text-sm leading-relaxed mb-4">
                  Recursive semantic segmenting parses raw PDFs, Markdown, Notion databases, and SQL records into optimized contextual nodes.
                </p>
                <div className="mt-4 pt-4 border-t border-brand-iceBorder">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                    </svg>
                    Context boundary preserving
                  </span>
                </div>
              </div>

              {/* Step 2 */}
              <div className="relative bg-brand-ice/50 rounded-3xl p-8 border border-brand-iceBorder hover:shadow-soft-card transition-shadow duration-300">
                <div className="w-12 h-12 rounded-2xl bg-brand-lime text-slate-900 flex items-center justify-center font-black text-xl mb-6 shadow-sm">
                  2
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">Vector Embedding & Hybrid Search</h3>
                <p className="text-slate-600 text-sm leading-relaxed mb-4">
                  High-dimensional cosine similarity coupled with BM25 keyword reranking retrieves the exact mathematical matches in milliseconds.
                </p>
                <div className="mt-4 pt-4 border-t border-brand-iceBorder">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                    </svg>
                    Hybrid dense-sparse vectors
                  </span>
                </div>
              </div>

              {/* Step 3 */}
              <div className="relative bg-brand-ice/50 rounded-3xl p-8 border border-brand-iceBorder hover:shadow-soft-card transition-shadow duration-300">
                <div className="w-12 h-12 rounded-2xl bg-brand-blue text-white flex items-center justify-center font-black text-xl mb-6 shadow-md shadow-brand-blue/20">
                  3
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">Synthesis & Verified Grounding</h3>
                <p className="text-slate-600 text-sm leading-relaxed mb-4">
                  The LLM constructs verifiable answers with pinpoint citations. Any claim without 100% provenance is strictly pruned before generation.
                </p>
                <div className="mt-4 pt-4 border-t border-brand-iceBorder">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                    </svg>
                    Zero-shot factual grounding
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
        {/* END: HowItWorksFlow */}

        {/* BEGIN: FeatureGrid */}
        <section className="py-24 bg-brand-ice" data-purpose="core-features" id="features">
          <div className="max-w-7xl mx-auto px-6 lg:px-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6">
              <div>
                <span className="text-xs font-black uppercase text-brand-blue tracking-widest">Enterprise Foundation</span>
                <h2 className="font-display text-4xl lg:text-5xl text-slate-900 font-bold mt-2">
                  Features Built for Serious Knowledge Bases
                </h2>
              </div>
              <p className="text-slate-600 max-w-md text-sm sm:text-base">
                Engineered for compliance officers, engineering leads, and research analysts who cannot afford fabricated outputs.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {/* Card 1 */}
              <div className="bg-white rounded-3xl p-7 shadow-sm border border-brand-iceBorder hover:-translate-y-1 transition-transform duration-200">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-brand-blue flex items-center justify-center mb-5">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Multimodal Document Parsing</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Extract complex data effortlessly from nested tables, mathematical equations, diagrams, and multi-column financial disclosures.
                </p>
              </div>

              {/* Card 2 */}
              <div className="bg-white rounded-3xl p-7 shadow-sm border border-brand-iceBorder hover:-translate-y-1 transition-transform duration-200">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-5">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Role-Based Access Control (RBAC)</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Enforce document permissions dynamically at the vector retrieval stage. Users never receive responses to sources they are not authorized to view.
                </p>
              </div>

              {/* Card 3 */}
              <div className="bg-white rounded-3xl p-7 shadow-sm border border-brand-iceBorder hover:-translate-y-1 transition-transform duration-200">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-5">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path d="M13 10V3L4 14h7v7l9-11h-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Live Continuous Re-indexing</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Sync automatically with GitHub, Google Drive, and Confluence. As your documentation evolves, vector embeddings update incrementally.
                </p>
              </div>
            </div>
          </div>
        </section>
        {/* END: FeatureGrid */}

        {/* BEGIN: CallToActionBanner */}
        <section className="pb-24 pt-6 bg-brand-ice" data-purpose="cta-banner">
          <div className="max-w-7xl mx-auto px-6 lg:px-12">
            <div className="relative bg-brand-blue rounded-[36px] p-10 sm:p-16 overflow-hidden text-center text-white shadow-2xl">
              {/* Decorative glow accents */}
              <div className="absolute -right-20 -top-20 w-80 h-80 bg-brand-lime opacity-25 rounded-full blur-3xl pointer-events-none"></div>
              <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-indigo-400 opacity-20 rounded-full blur-3xl pointer-events-none"></div>
              <div className="relative z-10 max-w-3xl mx-auto">
                <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight mb-6">
                  Elevate your internal knowledge into active intelligence today.
                </h2>
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <Link
                    to="/register"
                    className="px-8 py-4 rounded-full bg-brand-lime text-slate-900 font-extrabold hover:bg-brand-limeGlow transition-colors duration-200 shadow-lg"
                  >
                    Create Free Account
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
        {/* END: CallToActionBanner */}
      </main>

      {/* BEGIN: SiteFooter */}
      <footer className="bg-white border-t border-brand-iceBorder py-14" data-purpose="site-footer">
        <div className="max-w-7xl mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-10 mb-12">
            {/* Col 1: Brand Info */}
            <div className="md:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 rounded-xl bg-brand-blue flex items-center justify-center text-white font-black text-sm">
                  K
                </div>
                <span className="text-lg font-bold text-brand-blue tracking-tight">Knowora RAG</span>
              </div>
              <p className="text-slate-500 text-sm max-w-sm mb-6 leading-relaxed">
                The next-generation retrieval-augmented intelligence platform for modern engineering, legal, and operational enterprise teams.
              </p>
            </div>
            {/* Col 2: Product */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-4">Product</h4>
              <ul className="space-y-2.5 text-sm text-slate-600 font-medium">
                <li><a className="hover:text-brand-blue transition-colors" href="#">Vector Engine</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#">Hybrid Reranker</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#">Citation Verifier</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#">Connector Hub</a></li>
              </ul>
            </div>
            {/* Col 3: Resources */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-4">Resources</h4>
              <ul className="space-y-2.5 text-sm text-slate-600 font-medium">
                <li><a className="hover:text-brand-blue transition-colors" href="#">Documentation</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#">API Reference</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#">Benchmark Papers</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#">Python SDK</a></li>
              </ul>
            </div>
            {/* Col 4: Company */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-4">Company</h4>
              <ul className="space-y-2.5 text-sm text-slate-600 font-medium">
                <li><a className="hover:text-brand-blue transition-colors" href="#">About Us</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#">Careers</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#">Privacy Policy</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#">Contact</a></li>
              </ul>
            </div>
          </div>
          {/* Bottom Bar */}
          <div className="pt-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
            <p>© 2026 Knowora RAG Solutions Inc. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <a className="hover:text-slate-800" href="#">System Status</a>
              <a className="hover:text-slate-800" href="#">Trust Center</a>
              <a className="hover:text-slate-800" href="#">Subprocessors</a>
            </div>
          </div>
        </div>
      </footer>
      {/* END: SiteFooter */}
    </div>
  );
};

export default LandingPage;
