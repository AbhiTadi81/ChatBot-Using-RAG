import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const demoScenarios = [
  {
    query: "Summarize EMEA operating profit margin benchmark",
    tokens: [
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
    ],
    step1: "Searching hybrid vector indices & reranking BM25...",
    step2: "Cross-referencing verified provenance in Doc_#41...",
    citations: [
      { name: "EMEA_Q3_Disclosure.pdf", page: "p.14", match: "99.8%", isPdf: true },
      { name: "FY26_KPI_Ledger.xlsx", page: "Row 84", match: "99.2%", isPdf: false }
    ]
  },
  {
    query: "Analyze Q3 expansion metrics against our FY26 goals",
    tokens: [
      { text: "Q3 ", highlight: false },
      { text: "expansion ", highlight: false },
      { text: "reached ", highlight: false },
      { text: "142% ", highlight: true },
      { text: "of ", highlight: false },
      { text: "target ", highlight: false },
      { text: "capacity, ", highlight: false },
      { text: "driven ", highlight: false },
      { text: "by ", highlight: false },
      { text: "multi-tenant ", highlight: true },
      { text: "enterprise ", highlight: false },
      { text: "adoption.", highlight: false }
    ],
    step1: "Vector clustering & namespace filtering...",
    step2: "Validating financial disclosures against FY26 roadmap...",
    citations: [
      { name: "FY26_Executive_Roadmap.pdf", page: "p.3", match: "99.5%", isPdf: true },
      { name: "Global_Expansion_Q3.pdf", page: "p.28", match: "98.9%", isPdf: true }
    ]
  },
  {
    query: "What are the compliance rules for cross-border vectors?",
    tokens: [
      { text: "Vectors ", highlight: false },
      { text: "must ", highlight: false },
      { text: "maintain ", highlight: false },
      { text: "strict ", highlight: false },
      { text: "regional ", highlight: true },
      { text: "isolation ", highlight: true },
      { text: "with ", highlight: false },
      { text: "zero-egress ", highlight: true },
      { text: "encryption ", highlight: false },
      { text: "and ", highlight: false },
      { text: "GDPR-certified ", highlight: true },
      { text: "tenant ", highlight: false },
      { text: "hashing.", highlight: false }
    ],
    step1: "Extracting regulatory schemas from legal corpus...",
    step2: "Cross-checking jurisdiction boundaries & encryption policies...",
    citations: [
      { name: "Enterprise_Data_Governance.pdf", page: "p.9", match: "99.9%", isPdf: true },
      { name: "Security_Audit_Report.pdf", page: "p.42", match: "99.4%", isPdf: true }
    ]
  }
];

const LandingPage = () => {
  const { isAuthenticated } = useAuth();

  // Chat window interactive simulation state
  const [queryIndex, setQueryIndex] = useState(0);
  const [typewriterText, setTypewriterText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [chatState, setChatState] = useState("idle"); // 'idle' | 'typing' | 'generating' | 'streaming' | 'completed'
  const [stepText, setStepText] = useState("");
  const [statusMsg, setStatusMsg] = useState("Assistant awaiting instruction...");
  const [streamedWords, setStreamedWords] = useState([]);
  const [citationsVisible, setCitationsVisible] = useState(false);

  const timersRef = useRef([]);
  const streamIntervalRef = useRef(null);
  const typeIntervalRef = useRef(null);

  const currentScenario = demoScenarios[queryIndex] || demoScenarios[0];

  const clearAllTimers = () => {
    clearInterval(streamIntervalRef.current);
    clearInterval(typeIntervalRef.current);
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  const scheduleTimeout = (fn, delay) => {
    const id = window.setTimeout(fn, delay);
    timersRef.current.push(id);
    return id;
  };

  // Typewriter effect — types query character by character
  const startTypewriter = (query, onDone) => {
    setChatState("typing");
    setTypewriterText("");
    let charIdx = 0;
    clearInterval(typeIntervalRef.current);
    typeIntervalRef.current = setInterval(() => {
      if (charIdx < query.length) {
        setTypewriterText(query.slice(0, charIdx + 1));
        charIdx++;
      } else {
        clearInterval(typeIntervalRef.current);
        onDone();
      }
    }, 32);
  };

  // Generation + streaming phase
  const startGeneration = (scenario, idx) => {
    setUserQuery(scenario.query);
    setTypewriterText("");
    setChatState("generating");
    setStepText(scenario.step1);
    setStatusMsg("Searching vector clusters...");
    setCitationsVisible(false);
    setStreamedWords([]);

    scheduleTimeout(() => {
      setStepText(scenario.step2);
      setStatusMsg("Verifying cryptographic citations...");
    }, 700);

    scheduleTimeout(() => {
      setStepText("Grounding tokens and pruning unverified claims...");
    }, 1300);

    scheduleTimeout(() => {
      setChatState("streaming");
      setStatusMsg("Grounded Answer generated (210ms)");
      let wordIdx = 0;
      const wordsAcc = [];

      clearInterval(streamIntervalRef.current);
      streamIntervalRef.current = setInterval(() => {
        if (wordIdx < scenario.tokens.length) {
          wordsAcc.push(scenario.tokens[wordIdx]);
          setStreamedWords([...wordsAcc]);
          wordIdx++;
        } else {
          clearInterval(streamIntervalRef.current);
          setChatState("completed");
          scheduleTimeout(() => {
            setCitationsVisible(true);
          }, 200);

          scheduleTimeout(() => {
            const nextIdx = (idx + 1) % demoScenarios.length;
            setQueryIndex(nextIdx);
            runDemo(nextIdx);
          }, 4000);
        }
      }, 45);
    }, 1800);
  };

  // Full demo cycle: type query -> submit -> generate -> stream -> repeat
  const runDemo = (idx) => {
    clearAllTimers();
    const scenario = demoScenarios[idx];
    setUserQuery("");
    setTypewriterText("");
    setCitationsVisible(false);
    setStreamedWords([]);
    setChatState("idle");
    setStatusMsg("Assistant awaiting instruction...");

    scheduleTimeout(() => {
      startTypewriter(scenario.query, () => {
        setIsSubmitting(true);
        scheduleTimeout(() => {
          setIsSubmitting(false);
          startGeneration(scenario, idx);
        }, 300);
      });
    }, 400);
  };

  // Start auto-demo loop on mount
  useEffect(() => {
    runDemo(0);
    return () => {
      clearAllTimers();
    };
  }, []);

  const handleReplay = () => {
    const nextIdx = (queryIndex + 1) % demoScenarios.length;
    setQueryIndex(nextIdx);
    runDemo(nextIdx);
  };

  return (
    <div className="bg-brand-ice text-slate-800 font-sans antialiased selection:bg-brand-blue selection:text-white min-h-screen flex flex-col justify-between overflow-x-hidden">
      {/* BEGIN: SiteNavigation */}
      <header className="w-full sticky top-0 z-50 backdrop-blur-md bg-brand-ice/90 border-b border-brand-iceBorder">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 h-16 sm:h-20 flex items-center justify-between gap-2">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2 group flex-shrink-0" data-purpose="brand-logo">
            <span className="w-8 h-8 rounded-xl bg-brand-blue text-white flex items-center justify-center shadow-button-blue">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="text-xl sm:text-2xl font-black tracking-tight text-brand-blue group-hover:opacity-90 transition-opacity">
              Knowora
            </span>
          </Link>

          {/* Primary Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-600" data-purpose="main-nav-links" aria-label="Primary navigation">
            <a className="hover:text-brand-blue transition-colors" href="#features">Features</a>
            <a className="hover:text-brand-blue transition-colors" href="#how-it-works">How It Works</a>
            <a className="hover:text-brand-blue transition-colors" href="#architecture">Architecture</a>
          </nav>

          {/* Action & Auth Controls */}
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0" data-purpose="auth-controls">
            {isAuthenticated ? (
              <Link
                to="/chat"
                className="inline-flex items-center justify-center h-9 sm:h-10 px-4 sm:px-6 rounded-full text-xs sm:text-sm font-bold bg-brand-blue text-white shadow-pill hover:bg-brand-blueDark hover:shadow-lg transition-all duration-200 whitespace-nowrap"
              >
                Go to Workspace &rarr;
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center h-9 sm:h-10 px-3 text-xs sm:text-sm font-semibold text-slate-700 hover:text-brand-blue transition-colors whitespace-nowrap"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center h-9 sm:h-10 px-4 sm:px-6 rounded-full text-xs sm:text-sm font-bold bg-brand-blue text-white shadow-pill hover:bg-brand-blueDark hover:shadow-lg transition-all duration-200 whitespace-nowrap"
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
        <section className="relative pt-10 pb-16 sm:pt-12 sm:pb-24 lg:pt-16 lg:pb-28 overflow-hidden" data-purpose="hero-section">
          {/* Decorative background blur */}
          <div aria-hidden="true" className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] max-w-[95vw] h-[380px] bg-blue-200/40 rounded-full blur-3xl pointer-events-none -z-10"></div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
              {/* Hero Left Column */}
              <div className="lg:col-span-6 flex flex-col items-start min-w-0" data-purpose="hero-copy">
                <h1 className="font-display text-[clamp(2.35rem,5.4vw,5rem)] leading-[1.06] text-brand-blue font-bold tracking-tight mb-5 sm:mb-6 break-words">
                  Next-Gen<br />
                  Knowledge<br />
                  <span className="highlight-pill text-brand-blue">Exploration</span>
                </h1>

                <div className="mb-3 sm:mb-4">
                  <span className="text-base sm:text-xl font-bold text-slate-800 tracking-normal block">
                    Smart Retrieval. Smarter Conversations.
                  </span>
                </div>
                <p className="text-sm sm:text-base lg:text-lg text-slate-600 max-w-xl leading-relaxed mb-7 sm:mb-9">
                  Transform unstructured company silos into high-fidelity conversational synthesis. Upload PDFs, enterprise wikis, and databases to discover instant answers with grounded, cryptographically verified source citations.
                </p>

                <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto" data-purpose="hero-ctas">
                  <Link
                    to={isAuthenticated ? '/chat' : '/register'}
                    className="h-12 px-8 rounded-full bg-brand-blue text-white font-bold text-sm sm:text-base shadow-pill hover:bg-brand-blueDark hover:scale-[1.02] transition-all duration-200 inline-flex items-center justify-center gap-2"
                  >
                    <span>{isAuthenticated ? 'Open Workspace' : 'Start Free'}</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M14 5l7 7m0 0l-7 7m7-7H3" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
                    </svg>
                  </Link>
                </div>

                {/* Trust Metrics */}
                <div className="mt-8 sm:mt-10 pt-6 sm:pt-8 border-t border-brand-iceBorder w-full grid grid-cols-1 min-[420px]:grid-cols-3 gap-4 sm:gap-6">
                  <div>
                    <p className="text-xl sm:text-2xl font-black text-brand-blue">99.4%</p>
                    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Citation Accuracy</p>
                  </div>
                  <div>
                    <p className="text-xl sm:text-2xl font-black text-slate-900">&lt;240ms</p>
                    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Vector Retrieval</p>
                  </div>
                  <div>
                    <p className="text-xl sm:text-2xl font-black text-slate-900">100k+</p>
                    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pages Per Corpus</p>
                  </div>
                </div>
              </div>

              {/* Hero Right Column: Interactive Chat Window Preview */}
              <div className="lg:col-span-6 relative lg:-mt-2 min-w-0 w-full" data-purpose="hero-media-showcase">
                <div className="relative bg-white rounded-[24px] sm:rounded-[32px] p-4 sm:p-6 lg:p-7 shadow-soft-card border border-brand-iceBorder transition-all duration-300 min-h-[420px] sm:min-h-[500px] lg:min-h-[540px] flex flex-col justify-between overflow-hidden">
                  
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
                          <span className="text-xs font-bold text-slate-900">Knowora Synthesis Engine</span>
                          <span className={`w-2 h-2 rounded-full ${chatState === 'ready' || chatState === 'completed' ? 'bg-emerald-500 status-pulse' : 'bg-brand-blue status-pulse'}`}></span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-medium">{statusMsg}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleReplay}
                        aria-label="Replay demonstration animation"
                        className="w-8 h-8 flex items-center justify-center text-slate-500 hover:text-brand-blue hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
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
                    {userQuery && (
                      <div className="flex justify-end transition-all duration-300 animate-fadeInUp">
                        <div className="bg-brand-blue text-white rounded-2xl rounded-tr-sm px-4 py-2.5 max-w-[85%] text-xs sm:text-sm font-medium shadow-sm">
                          {userQuery}
                        </div>
                      </div>
                    )}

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
                    {(chatState === 'streaming' || chatState === 'completed') && (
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
                          {citationsVisible && currentScenario.citations && (
                            <div className="pt-3 border-t border-brand-iceBorder transition-opacity duration-300 animate-fadeInUp">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                                  <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
                                  </svg>
                                  Verified Provenance
                                </span>
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                                  {currentScenario.citations[0]?.match || '99.8% Match'}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-2 text-[11px]">
                                {currentScenario.citations.map((c, i) => (
                                  <span key={i} className="inline-flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-brand-iceBorder text-slate-700 font-medium shadow-2xs hover:border-brand-blue cursor-pointer transition-colors">
                                    <svg className={`w-3.5 h-3.5 ${c.isPdf ? 'text-rose-500' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                                    </svg>
                                    {c.name}
                                    <span className="text-slate-400 font-mono text-[10px]">{c.page}</span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* BOTTOM: Auto-Typing Prompt Display Bar */}
                  <div className="pt-3 border-t border-slate-100" data-purpose="ai-prompt-input-wrapper">
                    <div className="relative flex items-center bg-brand-ice/70 rounded-full border border-brand-iceBorder px-4 py-2.5 shadow-inner">
                      {/* Leading AI Spark Icon */}
                      <div className="w-7 h-7 rounded-full bg-brand-blue/10 text-brand-blue flex items-center justify-center shrink-0 mr-2.5">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path d="M13 10V3L4 14h7v7l9-11h-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                        </svg>
                      </div>

                      {/* Auto-Typing Display */}
                      <div className="flex-grow min-w-0 pr-2">
                        {typewriterText ? (
                          <div className="text-xs sm:text-sm font-semibold text-slate-800 truncate select-none">
                            <span>{typewriterText}</span>
                            <span className="typewriter-cursor"></span>
                          </div>
                        ) : (
                          <div className="text-xs sm:text-sm font-medium text-slate-400 select-none truncate">
                            {chatState === 'generating'
                              ? 'Searching knowledge corpus & reranking vectors...'
                              : chatState === 'streaming'
                              ? 'Synthesizing verified grounded answer...'
                              : chatState === 'completed'
                              ? 'Answer grounded with verified citations.'
                              : 'Ask anything across enterprise docs...'}
                          </div>
                        )}
                      </div>

                      {/* Send Indicator Button with auto-click animation */}
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shadow-md shrink-0 transition-all duration-200 ${
                          isSubmitting
                            ? 'scale-90 bg-brand-blueDark ring-4 ring-brand-blue/30 text-white shadow-inner'
                            : chatState === 'generating' || chatState === 'streaming'
                            ? 'bg-brand-blue/30 text-white/70'
                            : 'bg-brand-blue text-white shadow-pill'
                        }`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 12h14M12 5l7 7-7 7"></path>
                        </svg>
                      </div>
                    </div>

                    <div className="flex items-center justify-between px-3 mt-2 text-[11px] text-slate-500 font-medium">
                      <span>Hybrid RAG &bull; Verified Citations</span>
                      <span className="hidden xs:inline">Interactive Demo</span>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BEGIN: HowItWorksFlow */}
        <section className="py-16 sm:py-20 bg-white border-y border-brand-iceBorder" data-purpose="how-it-works-section" id="how-it-works">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
            {/* Section Header */}
            <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16" id="architecture">
              <div className="inline-block bg-brand-ice text-brand-blue font-bold text-xs uppercase px-4 py-1.5 rounded-full tracking-wider mb-3">
                Hybrid RAG Architecture
              </div>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-brand-blue font-bold tracking-tight">
                How Knowora RAG Operates
              </h2>
              <p className="text-slate-600 mt-3 sm:mt-4 text-sm sm:text-base leading-relaxed">
                Dense BGE-M3 + SPLADE++ sparse retrieval, Reciprocal Rank Fusion, and cross-encoder reranking ground every Gemini response.
              </p>
            </div>

            {/* 3-Step Interactive Process Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
              {/* Step 1 */}
              <div className="relative bg-brand-ice/50 rounded-3xl p-6 sm:p-8 border border-brand-iceBorder hover:shadow-soft-card transition-shadow duration-300">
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
        <section className="py-16 sm:py-24 bg-brand-ice" data-purpose="core-features" id="features">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 sm:mb-14 gap-5">
              <div>
                <span className="text-xs font-black uppercase text-brand-blue tracking-widest">Enterprise Foundation</span>
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-slate-900 font-bold mt-2">
                  Features Built for Serious Knowledge Bases
                </h2>
              </div>
              <p className="text-slate-600 max-w-md text-sm sm:text-base leading-relaxed">
                Engineered for compliance officers, engineering leads, and research analysts who require grounded, traceable outputs.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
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
        <section className="pb-16 sm:pb-24 pt-6 bg-brand-ice" data-purpose="cta-banner">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
            <div className="relative bg-brand-blue rounded-[24px] sm:rounded-[36px] p-7 sm:p-14 lg:p-16 overflow-hidden text-center text-white shadow-2xl">
              {/* Decorative glow accents */}
              <div aria-hidden="true" className="absolute -right-20 -top-20 w-80 h-80 bg-brand-lime opacity-25 rounded-full blur-3xl pointer-events-none"></div>
              <div aria-hidden="true" className="absolute -left-20 -bottom-20 w-80 h-80 bg-indigo-400 opacity-20 rounded-full blur-3xl pointer-events-none"></div>
              <div className="relative z-10 max-w-3xl mx-auto">
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight mb-6">
                  Elevate your internal knowledge into active intelligence today.
                </h2>
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <Link
                    to={isAuthenticated ? '/chat' : '/register'}
                    className="h-12 px-8 rounded-full bg-brand-lime text-slate-900 font-extrabold hover:bg-brand-limeGlow transition-colors duration-200 shadow-lg inline-flex items-center justify-center text-sm sm:text-base"
                  >
                    {isAuthenticated ? 'Enter Workspace' : 'Create Free Account'}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
        {/* END: CallToActionBanner */}
      </main>

      {/* BEGIN: SiteFooter */}
      <footer className="bg-white border-t border-brand-iceBorder py-12 sm:py-14" data-purpose="site-footer">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-8 sm:gap-10 mb-10 sm:mb-12">
            {/* Col 1: Brand Info */}
            <div className="sm:col-span-2">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-7 h-7 rounded-lg bg-brand-blue text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <span className="text-xl font-black text-brand-blue tracking-tight">Knowora</span>
              </div>
              <p className="text-slate-600 text-sm max-w-sm leading-relaxed">
                Hybrid RAG intelligence platform built for verified PDF synthesis, dense-sparse retrieval, and citation-backed answers.
              </p>
            </div>
            {/* Col 2: Product */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3.5">Platform</h4>
              <ul className="space-y-2.5 text-sm text-slate-600 font-medium">
                <li><a className="hover:text-brand-blue transition-colors" href="#architecture">Hybrid RAG Engine</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#how-it-works">Ingestion Pipeline</a></li>
                <li><a className="hover:text-brand-blue transition-colors" href="#features">Security &amp; RBAC</a></li>
              </ul>
            </div>
            {/* Col 3: Workspace */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3.5">Workspace</h4>
              <ul className="space-y-2.5 text-sm text-slate-600 font-medium">
                <li><Link className="hover:text-brand-blue transition-colors" to="/chat">Chat Workspace</Link></li>
                <li><Link className="hover:text-brand-blue transition-colors" to="/documents">Documents</Link></li>
                <li><Link className="hover:text-brand-blue transition-colors" to="/analytics">Analytics</Link></li>
              </ul>
            </div>
            {/* Col 4: Account */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3.5">Account</h4>
              <ul className="space-y-2.5 text-sm text-slate-600 font-medium">
                <li><Link className="hover:text-brand-blue transition-colors" to="/login">Log In</Link></li>
                <li><Link className="hover:text-brand-blue transition-colors" to="/register">Create Account</Link></li>
                <li><Link className="hover:text-brand-blue transition-colors" to="/forgot-password">Reset Password</Link></li>
              </ul>
            </div>
          </div>
          {/* Bottom Bar */}
          <div className="pt-6 sm:pt-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3 text-center sm:text-left">
            <p>&copy; 2026 Knowora RAG Solutions Inc. All rights reserved.</p>
            <span className="text-slate-500 font-medium">BGE-M3 &bull; SPLADE++ &bull; Pinecone &bull; Gemini</span>
          </div>
        </div>
      </footer>
      {/* END: SiteFooter */}
    </div>
  );
};

export default LandingPage;
