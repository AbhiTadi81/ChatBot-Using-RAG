import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles, Shield, Cpu, FileText } from 'lucide-react';

const Hero = () => {
  return (
    <section
      id="hero"
      className="relative min-h-[92vh] lg:min-h-screen flex items-center justify-center overflow-hidden pt-28 pb-20"
      style={{
        background: 'radial-gradient(ellipse 90% 80% at 50% 20%, #303387 0%, #1e2055 40%, #10111B 100%)'
      }}
    >
      {/* Dynamic Ambient Background Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-gradient-to-tr from-[#5656E8]/30 via-[#704BEB]/25 to-[#4263FF]/30 rounded-full blur-[120px] pointer-events-none animate-pulse-glow" />
      <div className="absolute bottom-10 left-10 w-96 h-96 bg-[#4263FF]/15 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute top-20 right-10 w-96 h-96 bg-[#704BEB]/20 rounded-full blur-[110px] pointer-events-none" />

      {/* Floating 3D Geometric Artifacts (Exact inspiration from REFERENCE.png) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden max-w-[1500px] mx-auto">
        {/* 1. Large Top-Right Matte Textured Sphere */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: -20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          className="absolute top-16 right-[12%] md:right-[18%] w-36 h-36 md:w-52 md:h-52 rounded-full sphere-matte animate-float-slow"
        />

        {/* 2. Frosted Glass Rounded Capsule / Card with Iridescent Rim */}
        <motion.div
          initial={{ opacity: 0, rotate: -25, scale: 0.9 }}
          animate={{ opacity: 1, rotate: -18, scale: 1 }}
          transition={{ duration: 1.4, delay: 0.2, ease: 'easeOut' }}
          className="absolute top-[38%] right-[8%] md:right-[15%] w-64 h-36 md:w-96 md:h-52 rounded-[36px] capsule-frosted shadow-2xl backdrop-blur-2xl animate-float-reverse"
        >
          {/* Subtle inside gradient reflection */}
          <div className="w-full h-full rounded-[34px] border border-white/20 p-6 flex flex-col justify-between opacity-80">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-semibold tracking-wider uppercase text-white/90">RAG Engine Active</span>
              </div>
              <Cpu className="w-4 h-4 text-indigo-300" />
            </div>
            <div className="space-y-1.5">
              <div className="h-1.5 w-3/4 rounded bg-white/30" />
              <div className="h-1.5 w-1/2 rounded bg-white/20" />
            </div>
          </div>
        </motion.div>

        {/* 3. Center-Left Speckled Terrazzo Reflective Glass Sphere */}
        <motion.div
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.3, delay: 0.3 }}
          className="absolute top-[48%] left-[10%] md:left-[22%] w-28 h-28 md:w-40 md:h-40 rounded-full sphere-terrazzo animate-float-slow"
          style={{ animationDelay: '1.5s' }}
        />

        {/* 4. Left Pill / Capsule with Soft Metallic Blue Sheen */}
        <motion.div
          initial={{ opacity: 0, x: -40, rotate: 30 }}
          animate={{ opacity: 1, x: 0, rotate: 35 }}
          transition={{ duration: 1.2, delay: 0.4 }}
          className="absolute bottom-[22%] -left-8 md:left-[4%] w-32 h-64 md:w-44 md:h-80 rounded-full pill-metallic shadow-2xl animate-float-reverse"
          style={{ animationDelay: '0.8s' }}
        />

        {/* 5. Deep Indigo Bottom-Right Soft Sphere */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 0.8, y: 0 }}
          transition={{ duration: 1.5, delay: 0.5 }}
          className="absolute bottom-8 right-[6%] md:right-[12%] w-32 h-32 md:w-48 md:h-48 rounded-full sphere-matte opacity-75 animate-float-slow"
          style={{ animationDelay: '2.5s' }}
        />
      </div>

      {/* Main Hero Foreground Content */}
      <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 backdrop-blur-md mb-8 shadow-inner"
        >
          <Sparkles className="w-4 h-4 text-indigo-300 animate-spin" style={{ animationDuration: '6s' }} />
          <span className="text-xs md:text-sm font-medium tracking-wide text-indigo-100">
            Next-Generation Conversational Knowledge Platform
          </span>
        </motion.div>

        {/* Main Heading (Exact wording & typography from reference image) */}
        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.15 }}
          className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl tracking-tight leading-[1.08] mb-6"
        >
          <span className="block font-extrabold text-white drop-shadow-md">
            Smart Retrieval.
          </span>
          <span className="block font-light text-slate-100 drop-shadow-sm">
            Smarter Conversations.
          </span>
        </motion.h1>

        {/* Supporting Subtext */}
        <motion.p
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="max-w-2xl mx-auto text-base sm:text-lg md:text-xl text-[#DADAFB]/90 font-normal leading-relaxed mb-10"
        >
          Transform the way you explore knowledge. Upload documents, ask questions, and discover intelligent answers powered by Retrieval-Augmented Generation.
        </motion.p>

        {/* Hero Interactive Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.45 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6"
        >
          {/* Glass-Pill Button matching reference image button style */}
          <Link
            to="/register"
            className="glass-pill-btn px-9 py-4 rounded-full text-white text-base font-bold uppercase tracking-widest flex items-center justify-center gap-3 w-full sm:w-auto"
          >
            <span>Get Started</span>
            <ArrowRight className="w-5 h-5 text-indigo-300" />
          </Link>

          <a
            href="#features"
            className="px-8 py-4 rounded-full bg-white/5 hover:bg-white/10 text-white text-base font-semibold border border-white/15 transition-all flex items-center justify-center gap-2 w-full sm:w-auto"
          >
            <span>Explore Features</span>
          </a>
        </motion.div>

        {/* Live Metrics / Trust Badges */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.65 }}
          className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto pt-8 border-t border-white/10 text-slate-300"
        >
          <div className="text-center">
            <div className="text-xl md:text-2xl font-bold text-white">Pinecone</div>
            <div className="text-xs text-indigo-200/70">Vector Retrieval</div>
          </div>
          <div className="text-center">
            <div className="text-xl md:text-2xl font-bold text-white">FastAPI</div>
            <div className="text-xs text-indigo-200/70">AI Microservice</div>
          </div>
          <div className="text-center">
            <div className="text-xl md:text-2xl font-bold text-white">Mailjet</div>
            <div className="text-xs text-indigo-200/70">Secure 4-Digit OTP</div>
          </div>
          <div className="text-center">
            <div className="text-xl md:text-2xl font-bold text-white">SSE Stream</div>
            <div className="text-xs text-indigo-200/70">Real-Time Tokens</div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
