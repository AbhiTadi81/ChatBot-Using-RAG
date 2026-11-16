import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';

const CTA = () => {
  return (
    <section className="py-24 bg-[#0d0e17] relative overflow-hidden">
      <div className="max-w-6xl mx-auto px-6 md:px-12 relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="relative rounded-3xl p-10 md:p-16 overflow-hidden border border-white/15 text-center"
          style={{
            background: 'radial-gradient(ellipse 100% 100% at 50% 0%, #3d42b0 0%, #20235e 50%, #131428 100%)'
          }}
        >
          {/* Subtle lighting orbs */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 bg-[#5656E8]/30 rounded-full blur-[90px] pointer-events-none" />

          <div className="relative z-10 max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 backdrop-blur-md mb-6">
              <Sparkles className="w-4 h-4 text-indigo-300" />
              <span className="text-xs font-semibold uppercase tracking-wider text-white">
                Ready for Smarter Conversations?
              </span>
            </div>

            <h2 className="text-3xl sm:text-5xl md:text-6xl font-extrabold text-white tracking-tight mb-6 leading-tight">
              Your Knowledge Deserves More Than Search.
            </h2>

            <p className="text-base sm:text-lg md:text-xl text-[#DADAFB]/90 font-normal max-w-2xl mx-auto mb-10 leading-relaxed">
              Start exploring your knowledge through intelligent AI-powered conversations with verified page citations and real-time streaming.
            </p>

            <Link
              to="/register"
              className="glass-pill-btn inline-flex items-center gap-3 px-10 py-4 rounded-full text-white font-bold text-base tracking-wider uppercase shadow-2xl"
            >
              <span>Start Your AI Journey</span>
              <ArrowRight className="w-5 h-5 text-indigo-300" />
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default CTA;
