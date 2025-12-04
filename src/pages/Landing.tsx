import React from 'react';
import { LandingNav } from '../components/landing/LandingNav';
import { Hero } from '../components/landing/Hero';
import { FeatureGrid } from '../components/landing/FeatureGrid';
import { HowItWorks } from '../components/landing/HowItWorks';
import { ProductPillars } from '../components/landing/ProductPillars';
import { PricingTeaser } from '../components/landing/PricingTeaser';
import { PressMarquee } from '../components/landing/PressMarquee';
import { useTheme } from '../contexts/ThemeContext';
import { useNavigate } from 'react-router-dom';

export const Landing: React.FC = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const navigate = useNavigate();

  const handleGetStarted = () => {
    navigate('/signup');
  };

  const handleLaunchApp = () => {
    navigate('/login');
  };

  return (
    <div
      className={`min-h-screen ${isDark
          ? 'bg-gradient-to-b from-slate-950 via-slate-950 to-slate-950'
          : 'bg-gradient-to-b from-slate-50 via-slate-50 to-slate-50'
        }`}
    >
      {/* Navigation */}
      <LandingNav onLaunchApp={handleLaunchApp} />

      {/* Hero Section */}
      <Hero onGetStarted={handleGetStarted} />

      {/* Press / Awards Marquee */}
      <PressMarquee />

      {/* Feature Stories */}
      <FeatureGrid />

      {/* Creator Workflow Timeline */}
      <HowItWorks />

      {/* Product Pillars */}
      <ProductPillars />

      {/* Pricing */}
      <PricingTeaser onGetStarted={handleGetStarted} />

      {/* Immersive CTA */}
      <section
        id="contact"
        className="py-24 px-4 bg-cover bg-center bg-[url('/node-water%20color.png')]"
      >
        <div
          className={`max-w-5xl mx-auto relative overflow-hidden rounded-[32px] border ${isDark ? 'border-white/10' : 'border-slate-200/70'
            }`}
        >
          <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-lg mix-blend-multiply" />
          <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500/40 via-purple-500/30 to-pink-500/30 blur-3xl opacity-60" />

          <div className="relative z-10 px-8 md:px-14 py-14 text-center text-white">
            <p
              className="text-xs sm:text-sm tracking-[0.3em] uppercase mb-4 text-indigo-200"
              style={{ fontFamily: 'var(--font-body)' }}
            >
              Try Stokkie Beta
            </p>
            <h2
              className="text-3xl md:text-5xl font-bold mb-6 leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Ready to streamline your stock photography workflow?
            </h2>
            <p
              className="text-base md:text-lg text-slate-200 max-w-2xl mx-auto mb-10"
              style={{ fontFamily: 'var(--font-body)' }}
            >
              Start using Stokkie's AI-powered tools to analyze, enhance, and organize your images.
              Free while in beta.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <button
                onClick={handleGetStarted}
                className="inline-flex items-center justify-center px-8 py-4 rounded-2xl bg-white text-slate-900 font-semibold shadow-[0_20px_40px_rgba(15,23,42,0.35)] hover:-translate-y-1 transition-transform"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Launch Stokkie
                <svg className="w-5 h-5 ml-2" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path d="M13 7l5 5-5 5M18 12H6" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer
        className={`py-12 px-4 border-t ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
          }`}
      >
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            {/* Brand */}
            <div className="col-span-1 md:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <span className="font-bold text-2xl bg-gradient-to-r from-indigo-500 to-purple-500 text-transparent bg-clip-text" style={{ fontFamily: 'var(--font-display)' }}>
                  Stokkie
                </span>
              </div>
              <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} max-w-sm`} style={{ fontFamily: 'var(--font-body)' }}>
                AI-powered toolkit for stock photographers. Analyze, enhance, and organize your images with intelligent workflows powered by Google Gemini.
              </p>
            </div>

            {/* Links */}
            <div>
              <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-slate-900'}`} style={{ fontFamily: 'var(--font-display)' }}>
                Product
              </h3>
              <ul className="space-y-2">
                <li><a href="#features" className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>Features</a></li>
                <li><a href="#pricing" className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>Pricing</a></li>
                <li><a href="#how-it-works" className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>How it Works</a></li>
              </ul>
            </div>

            <div>
              <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-slate-900'}`} style={{ fontFamily: 'var(--font-display)' }}>
                Company
              </h3>
              <ul className="space-y-2">
                <li><a href="#about" className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>About</a></li>
                <li><a href="#contact" className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>Contact</a></li>
                <li><a href="#privacy" className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>Privacy</a></li>
              </ul>
            </div>
          </div>

          {/* Bottom bar */}
          <div className={`pt-8 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'} flex flex-col md:flex-row justify-between items-center gap-4`}>
            <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              © 2025 Stokkie. All rights reserved.
            </p>
            <div className="flex items-center gap-6">
              <a href="#twitter" className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8.29 20.251c7.547 0 11.675-6.253 11.675-11.675 0-.178 0-.355-.012-.53A8.348 8.348 0 0022 5.92a8.19 8.19 0 01-2.357.646 4.118 4.118 0 001.804-2.27 8.224 8.224 0 01-2.605.996 4.107 4.107 0 00-6.993 3.743 11.65 11.65 0 01-8.457-4.287 4.106 4.106 0 001.27 5.477A4.072 4.072 0 012.8 9.713v.052a4.105 4.105 0 003.292 4.022 4.095 4.095 0 01-1.853.07 4.108 4.108 0 003.834 2.85A8.233 8.233 0 012 18.407a11.616 11.616 0 006.29 1.84" />
                </svg>
              </a>
              <a href="#github" className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
