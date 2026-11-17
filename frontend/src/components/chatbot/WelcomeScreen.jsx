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
    <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 text-center max-w-2xl mx-auto my-auto w-full">
      {/* Centered AI Brand Sparkle Icon */}
      <div className="w-14 h-14 rounded-2xl bg-[#3730FF] text-white flex items-center justify-center shadow-lg shadow-[#3730FF]/25 mx-auto mb-6 flex-shrink-0">
        <Sparkles className="w-7 h-7 fill-white/10 stroke-[2.2]" />
      </div>

      {/* Main Serif Headline */}
      <h2 className="font-display font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#0F172A] tracking-tight leading-tight mb-3">
        Where should we begin?
      </h2>

      {/* Descriptive Subtitle */}
      <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed mb-8 sm:mb-10 font-normal">
        Ask questions, explore your connected documents, and uncover insights with verified provenance.
      </p>

      {/* Four 2-Column Suggestion Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full text-left">
        {suggestionCards.map((card, idx) => {
          const Icon = card.icon;
          const isSelected = selectedPrompt === card.prompt;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectPrompt(card.prompt)}
              className={`p-4 sm:p-4.5 rounded-2xl border transition-all duration-150 text-left group flex items-start gap-3.5 cursor-pointer ${
                isSelected
                  ? 'bg-blue-50/60 border-[#3730FF] ring-2 ring-[#3730FF]/20 shadow-xs'
                  : 'bg-white hover:bg-slate-50/70 border-[#D9EAF7] hover:border-[#3730FF]/40 shadow-xs hover:shadow-sm active:translate-y-0.5'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center flex-shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-[#3730FF] border-[#3730FF] text-white'
                    : 'bg-[#EEF2FF] border-[#3730FF]/15 text-[#3730FF] group-hover:bg-[#E0E7FF]'
                }`}
              >
                <Icon className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div className="flex-1 min-w-0">
                <h4
                  className={`text-xs sm:text-sm font-bold mb-1 transition-colors ${
                    isSelected ? 'text-[#3730FF]' : 'text-slate-900 group-hover:text-[#3730FF]'
                  }`}
                >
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
