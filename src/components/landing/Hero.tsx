import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { getLandingComponentStyles } from '../../constants/design-system';
import { BrandLogoIcon } from '../common/icons';

interface HeroProps {
  onGetStarted: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onGetStarted }) => {
  const { theme } = useTheme();
  const styles = getLandingComponentStyles(theme);
  const isDark = theme === 'dark';

  return (
    <section className={`${styles.hero.container} relative overflow-hidden pt-32 pb-20 px-4`}>
      {/* Animated background gradient orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className={`absolute top-20 left-10 w-72 h-72 bg-indigo-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-float`}></div>
        <div className={`absolute top-40 right-10 w-96 h-96 bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-float`} style={{ animationDelay: '1s' }}></div>
        <div className={`absolute -bottom-20 left-1/3 w-80 h-80 bg-pink-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-float`} style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left Column - Text Content */}
          <div className="text-center lg:text-left animate-slideInLeft">
            {/* Brand Logo */}
            <div className="flex justify-center lg:justify-start mb-6">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-2xl blur-xl opacity-30 animate-glow"></div>
                <BrandLogoIcon className={`relative w-16 h-16 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
              </div>
            </div>

            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 mb-6">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              <span className={`text-sm font-medium ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`} style={{ fontFamily: 'var(--font-body)' }}>
                AI-Powered Stock Photography Platform
              </span>
            </div>

            {/* Headline */}
            <h1
              className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <span className={isDark ? 'text-white' : 'text-slate-900'}>
                Turn Your Photos Into{' '}
              </span>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 animate-gradient">
                Stock Photography Gold
              </span>
            </h1>

            {/* Subheadline */}
            <p className={`${styles.hero.subheadline} mb-8 max-w-xl mx-auto lg:mx-0`}>
              Stokkie analyzes, optimizes, and transforms your images for maximum commercial success. Get AI-powered insights, instant metadata, and visual workflows—all in one platform.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <button
                onClick={onGetStarted}
                className={styles.cta.primary}
              >
                <span>Start Creating Free</span>
                <svg className="w-5 h-5 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
              <button className={styles.cta.secondary}>
                <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Watch Demo</span>
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-8 mt-12 pt-8 border-t border-slate-700/50">
              <div className="text-center lg:text-left">
                <div className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`} style={{ fontFamily: 'var(--font-display)' }}>
                  10x
                </div>
                <div className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`} style={{ fontFamily: 'var(--font-body)' }}>
                  Faster Workflow
                </div>
              </div>
              <div className="text-center lg:text-left">
                <div className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`} style={{ fontFamily: 'var(--font-display)' }}>
                  AI
                </div>
                <div className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`} style={{ fontFamily: 'var(--font-body)' }}>
                  Powered Analysis
                </div>
              </div>
              <div className="text-center lg:text-left">
                <div className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`} style={{ fontFamily: 'var(--font-display)' }}>
                  100%
                </div>
                <div className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`} style={{ fontFamily: 'var(--font-body)' }}>
                  Browser-Based
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Visual Showcase */}
          <div className="relative animate-slideInRight">
            {/* Mockup Container with glow effect */}
            <div className="relative">
              {/* Glow effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-3xl blur-3xl opacity-20 animate-glow"></div>

              {/* Mockup Card */}
              <div className={`relative ${isDark ? 'bg-slate-800/50' : 'bg-white/80'} backdrop-blur-xl border ${isDark ? 'border-slate-700/50' : 'border-slate-200'} rounded-3xl p-8 shadow-2xl`}>
                {/* Canvas Preview Mockup */}
                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-red-500"></div>
                      <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                      <div className="w-3 h-3 rounded-full bg-green-500"></div>
                    </div>
                    <div className={`text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      Canvas Workflow
                    </div>
                  </div>

                  {/* Node visualization */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className={`${isDark ? 'bg-slate-900/50' : 'bg-slate-50'} border ${isDark ? 'border-slate-700' : 'border-slate-200'} rounded-xl p-4 hover:border-indigo-500 transition-all duration-300`}>
                      <div className="w-full aspect-video bg-gradient-to-br from-indigo-500 to-purple-500 rounded-lg mb-3"></div>
                      <div className={`h-2 ${isDark ? 'bg-slate-700' : 'bg-slate-200'} rounded w-3/4 mb-2`}></div>
                      <div className={`h-2 ${isDark ? 'bg-slate-700' : 'bg-slate-200'} rounded w-1/2`}></div>
                    </div>
                    <div className={`${isDark ? 'bg-slate-900/50' : 'bg-slate-50'} border ${isDark ? 'border-slate-700' : 'border-slate-200'} rounded-xl p-4 hover:border-purple-500 transition-all duration-300`}>
                      <div className="w-full aspect-video bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg mb-3"></div>
                      <div className={`h-2 ${isDark ? 'bg-slate-700' : 'bg-slate-200'} rounded w-2/3 mb-2`}></div>
                      <div className={`h-2 ${isDark ? 'bg-slate-700' : 'bg-slate-200'} rounded w-1/2`}></div>
                    </div>
                  </div>

                  {/* Analysis results mockup */}
                  <div className={`${isDark ? 'bg-slate-900/50' : 'bg-slate-50'} border ${isDark ? 'border-slate-700' : 'border-slate-200'} rounded-xl p-4`}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center">
                        <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        Analysis Complete
                      </span>
                    </div>
                    <div className="space-y-2">
                      <div className={`h-2 ${isDark ? 'bg-slate-700' : 'bg-slate-200'} rounded w-full`}></div>
                      <div className={`h-2 ${isDark ? 'bg-slate-700' : 'bg-slate-200'} rounded w-5/6`}></div>
                      <div className={`h-2 ${isDark ? 'bg-slate-700' : 'bg-slate-200'} rounded w-4/6`}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Floating badges */}
            <div className="absolute -top-6 -right-6 bg-gradient-to-r from-green-500 to-emerald-500 text-white px-4 py-2 rounded-full shadow-lg text-sm font-semibold animate-float">
              ✓ AI Powered
            </div>
            <div className="absolute -bottom-6 -left-6 bg-gradient-to-r from-orange-500 to-red-500 text-white px-4 py-2 rounded-full shadow-lg text-sm font-semibold animate-float" style={{ animationDelay: '1.5s' }}>
              ⚡ Lightning Fast
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
