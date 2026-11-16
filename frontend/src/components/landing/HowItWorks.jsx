import React from 'react';
import { motion } from 'framer-motion';
import { UploadCloud, Cpu, MessageSquareText, ArrowRight } from 'lucide-react';

const steps = [
  {
    step: '01',
    title: 'Upload Documents',
    icon: UploadCloud,
    description:
      'Upload PDFs or reference materials directly through drag-and-drop. Our engine immediately parses pages, normalizes character encoding, and eliminates noisy artifacts.',
    details: ['High-speed PyPDF / PyMuPDF parsing', 'Automatic text cleaning & noise filtering', 'Support for multi-page research documents']
  },
  {
    step: '02',
    title: 'Intelligent Processing',
    icon: Cpu,
    description:
      'The document text is split into semantic chunks with 500-character sizing and 50-character overlap. Each chunk is transformed into dense vector embeddings and indexed into Pinecone.',
    details: ['Recursive Character Splitting', '1024-dimension vector embeddings', 'Pinecone serverless cloud indexing']
  },
  {
    step: '03',
    title: 'Ask & Receive Intelligence',
    icon: MessageSquareText,
    description:
      'Ask any question in natural language. The system retrieves relevant chunks, constructs strict grounding context, and streams AI answers with verifiable citations.',
    details: ['Cosine semantic similarity search', 'Exact source & page number citations', 'Real-time Server-Sent Events token stream']
  }
];

const HowItWorks = () => {
  return (
    <section id="how-it-works" className="py-24 bg-[#0d0e17] relative">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-20">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-semibold uppercase tracking-wider mb-4">
            Workflow Architecture
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight mb-4">
            How The RAG Pipeline Operates
          </h2>
          <p className="text-slate-400 text-base md:text-lg">
            A verified 3-stage pipeline transforming static files into an interactive intelligence engine.
          </p>
        </div>

        {/* 3 Steps */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 relative">
          {steps.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.6, delay: idx * 0.2 }}
                className="relative rounded-2xl p-8 bg-gradient-to-b from-[#161828] to-[#10111b] border border-white/10 hover:border-purple-500/40 transition-all duration-300 flex flex-col justify-between"
              >
                {/* Step badge */}
                <div className="flex items-center justify-between mb-8">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#5656E8] to-[#704BEB] p-[1px]">
                    <div className="w-full h-full bg-[#10111B] rounded-[15px] flex items-center justify-center">
                      <Icon className="w-7 h-7 text-indigo-400" />
                    </div>
                  </div>
                  <span className="text-4xl font-black text-white/10 tracking-tighter">
                    {item.step}
                  </span>
                </div>

                <div>
                  <h3 className="text-2xl font-bold text-white mb-3">
                    {item.title}
                  </h3>
                  <p className="text-slate-400 text-sm leading-relaxed mb-6">
                    {item.description}
                  </p>

                  <ul className="space-y-2.5">
                    {item.details.map((detail, dIdx) => (
                      <li key={dIdx} className="flex items-center gap-2 text-xs text-slate-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between text-xs font-semibold text-indigo-400">
                  <span>Stage {idx + 1} of 3</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
