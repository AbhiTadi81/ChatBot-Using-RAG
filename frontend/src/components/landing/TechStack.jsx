import React from 'react';
import { motion } from 'framer-motion';
import {
  Code2,
  Server,
  Terminal,
  Database,
  Mail,
  Cpu,
  Layers,
  Sparkles
} from 'lucide-react';

const technologies = [
  {
    name: 'React 18',
    category: 'Frontend UI',
    role: 'Modern declarative interface with Tailwind CSS & Motion animations',
    icon: Code2,
    color: 'text-cyan-400'
  },
  {
    name: 'Node.js & Express',
    category: 'API Gateway',
    role: 'Centralized authentication, rate limiting, and SSE streaming relay',
    icon: Server,
    color: 'text-emerald-400'
  },
  {
    name: 'Python & FastAPI',
    category: 'AI Microservice',
    role: 'Document ingestion, PDF parsing, semantic chunking, and RAG execution',
    icon: Terminal,
    color: 'text-yellow-400'
  },
  {
    name: 'Pinecone',
    category: 'Vector Database',
    role: 'Serverless vector indexing (dimension 1024) for low-latency retrieval',
    icon: Cpu,
    color: 'text-indigo-400'
  },
  {
    name: 'MongoDB Atlas',
    category: 'Primary Database',
    role: 'Persistent storage for user profiles, OTP hashes, chats, and metadata',
    icon: Database,
    color: 'text-green-500'
  },
  {
    name: 'Mailjet',
    category: 'Transactional Email',
    role: 'Official Node.js SDK delivering cryptographic 4-digit verification OTPs',
    icon: Mail,
    color: 'text-orange-400'
  },
  {
    name: 'Google Gemini',
    category: 'LLM & Embeddings',
    role: 'Generative AI model for grounding and context-based synthesis',
    icon: Sparkles,
    color: 'text-blue-400'
  },
  {
    name: 'Server-Sent Events',
    category: 'Real-Time Streaming',
    role: 'Direct token streaming from Python through Express to React browser',
    icon: Layers,
    color: 'text-purple-400'
  }
];

const TechStack = () => {
  return (
    <section id="technology" className="py-24 bg-[#10111B] relative">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-semibold uppercase tracking-wider mb-4">
            Production Stack
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight mb-4">
            Powered by Industry-Standard Infrastructure
          </h2>
          <p className="text-slate-400 text-base md:text-lg">
            Every technology in our stack is decoupled, benchmarked, and selected for optimal reliability and sub-second response times.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {technologies.map((tech, idx) => {
            const Icon = tech.icon;
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
                className="p-6 rounded-2xl bg-gradient-to-b from-[#181a2b] to-[#12131f] border border-white/10 hover:border-white/20 transition-all hover:-translate-y-1"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                    <Icon className={`w-5 h-5 ${tech.color}`} />
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 px-2 py-0.5 rounded bg-white/5">
                    {tech.category}
                  </span>
                </div>
                <h4 className="text-lg font-bold text-white mb-2">{tech.name}</h4>
                <p className="text-xs text-slate-400 leading-relaxed">{tech.role}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default TechStack;
