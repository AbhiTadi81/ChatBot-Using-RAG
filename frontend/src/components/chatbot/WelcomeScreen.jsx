import React from 'react';
import { Sparkles, FileText, Lightbulb, Search, BookOpen } from 'lucide-react';

const suggestionCards = [
  {
    icon: FileText,
    title: 'Summarize a Document',
    prompt: 'Can you provide a high-level executive summary of the uploaded document, highlighting key findings and takeaways?'
  },
  {
    icon: Lightbulb,
    title: 'Explain Complex Concepts',
    prompt: 'Explain the core methodology and theoretical architecture described in the document in clear, step-by-step terms.'
  },
  {
    icon: Search,
    title: 'Find Key Information',
    prompt: 'What specific conclusions, metrics, or experimental results are reported in the text? Please cite pages.'
  },
  {
    icon: BookOpen,
    title: 'Analyze Document Disclosures',
    prompt: 'Analyze the primary arguments presented in the document and outline any limitations or benchmarks discussed.'
  }
];

const WelcomeScreen = ({ onSelectPrompt }) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 md:p-10 text-center max-w-3xl mx-auto">
      {/* Brand Icon */}
      <div className="w-14 h-14 rounded-2xl bg-brand-blue flex items-center justify-center text-white shadow-md shadow-brand-blue/30 mb-6">
        <Sparkles className="w-7 h-7" />
      </div>

      {/* Main Headline */}
      <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight mb-3">
        Where should we begin?
      </h2>

      {/* Description */}
      <p className="text-sm sm:text-base text-slate-600 max-w-lg mx-auto mb-10 font-normal">
        Ask questions, explore your connected documents, and uncover insights with verified provenance.
      </p>

      {/* 4 Suggestion Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full text-left">
        {suggestionCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <button
              key={idx}
              onClick={() => onSelectPrompt(card.prompt)}
              className="p-4 sm:p-5 rounded-2xl bg-white hover:bg-slate-50/60 border border-brand-iceBorder hover:border-brand-blue/35 shadow-subtle hover:shadow-card active:translate-y-0.5 transition-all duration-200 text-left group flex items-start gap-3.5"
            >
              <div className="w-9 h-9 rounded-xl bg-blue-50/80 border border-brand-blue/20 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform text-brand-blue shadow-2xs">
                <Icon className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div className="flex-1 overflow-hidden">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 mb-1 group-hover:text-brand-blue transition-colors">
                  {card.title}
                </h4>
                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed font-normal">
                  {card.prompt}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default WelcomeScreen;
