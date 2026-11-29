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
    prompt: 'Analyze the primary arguments presented in the document and outline any limitations.'
  }
];

const WelcomeScreen = ({ onSelectPrompt, selectedPrompt }) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-2 sm:p-6 text-center max-w-2xl mx-auto my-auto w-full">
      {/* Centered AI Sparkle Icon */}
      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-brand-blue text-white flex items-center justify-center shadow-pill mx-auto mb-4 sm:mb-5 flex-shrink-0">
        <Sparkles className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2.2]" />
      </div>

      {/* Main Display Headline */}
      <h2 className="font-display font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight leading-tight mb-2.5">
        Where should we begin?
      </h2>

      {/* Subtitle */}
      <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed mb-6 sm:mb-8 font-normal">
        Ask questions, explore your connected documents, and uncover insights with verified provenance.
      </p>

      {/* Suggestion Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5 w-full text-left">
        {suggestionCards.map((card, idx) => {
          const Icon = card.icon;
          const isSelected = selectedPrompt === card.prompt;
          return (
            <button
              key={idx}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectPrompt(card.prompt)}
              className={`p-3.5 sm:p-4 rounded-card border transition-all duration-150 text-left group flex items-start gap-3 cursor-pointer ${
                isSelected
                  ? 'bg-blue-50/70 border-brand-blue ring-2 ring-brand-blue/15 shadow-xs'
                  : 'bg-white hover:bg-surface-subtle border-brand-iceBorder hover:border-brand-blue/40 shadow-subtle hover:shadow-card active:translate-y-0.5'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-control border flex items-center justify-center flex-shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-brand-blue border-brand-blue text-white'
                    : 'bg-brand-blueTint border-brand-blue/15 text-brand-blue group-hover:bg-blue-100/80'
                }`}
              >
                <Icon className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div className="flex-1 min-w-0">
                <h3
                  className={`text-xs sm:text-sm font-bold mb-1 transition-colors ${
                    isSelected ? 'text-brand-blue' : 'text-slate-900 group-hover:text-brand-blue'
                  }`}
                >
                  {card.title}
                </h3>
                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed font-normal">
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
