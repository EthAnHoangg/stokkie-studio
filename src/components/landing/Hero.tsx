import React, { useLayoutEffect, useRef, useState } from 'react';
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
  
  // Theme-aware utility function to reduce redundancy
  const themeClass = (darkClass: string, lightClass: string) => isDark ? darkClass : lightClass;
  
  const nodeCardClass = themeClass('bg-slate-900/80 border border-slate-700/80', 'bg-white border border-slate-200');
  const nodeHeaderBorderClass = themeClass('border-slate-700/80', 'border-slate-200');
  const nodeHeaderTextClass = themeClass('text-slate-100', 'text-slate-600');
  const nodeContentBorderClass = themeClass('border-slate-700/80', 'border-slate-200');
  const analysisStatusBadgeClass = themeClass('bg-emerald-900/40 text-emerald-200 border border-emerald-700/40', 'bg-emerald-100 text-emerald-700');
  const analysisDividerClass = themeClass('bg-slate-700/70', 'bg-slate-200');
  const analysisBarClass = themeClass('bg-slate-700', 'bg-slate-200');
  const badgeBaseClass = `${themeClass('bg-slate-900/85 text-slate-100 border border-slate-700/60 shadow-[0_15px_30px_rgba(15,23,42,0.35)]', 'bg-white/90 text-slate-700 border border-white/60 shadow-[0_15px_30px_rgba(148,163,184,0.35)]')} backdrop-blur-md px-3.5 py-2 rounded-full flex items-center gap-2 text-xs font-semibold`;
  const badgeAccentBase = 'flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold text-white';
  const floatingBadges = [
    {
      id: 'ai',
      label: 'AI Powered',
      icon: '✓',
      accentClass: 'bg-emerald-500 shadow-[0_8px_18px_rgba(16,185,129,0.45)]',
      positionClass: 'md:-top-5 md:-right-5 -top-6 right-0',
      delay: '0s',
    },
    {
      id: 'analysis',
      label: 'Smart Analysis',
      icon: <span className="text-[13px]">📊</span>,
      accentClass: 'bg-sky-500 shadow-[0_8px_18px_rgba(14,165,233,0.45)]',
      positionClass: 'md:top-[50%] md:left-1/3 top-1/2 left-1/4',
      delay: '0.6s',
    },
    {
      id: 'speed',
      label: 'Lightning Fast',
      icon: <span className="text-[13px]">⚡</span>,
      accentClass: 'bg-orange-500 shadow-[0_8px_18px_rgba(249,115,22,0.45)]',
      positionClass: 'md:-bottom-6 md:-right-4 -bottom-8 right-0',
      delay: '1.2s',
    },
  ];

  const connectionContainerRef = useRef<HTMLDivElement>(null);
  const imageOutputPortRef = useRef<HTMLDivElement>(null);
  const generateInputPortRef = useRef<HTMLDivElement>(null);
  const generateOutputPortRef = useRef<HTMLDivElement>(null);
  const analysisInputPortRef = useRef<HTMLDivElement>(null);

  // Browser tab header component (reused)
  const BrowserTabHeader = ({ title }: { title: string }) => (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <div className="w-2.5 h-2.5 rounded-full bg-red-500"></div>
        <div className="w-2.5 h-2.5 rounded-full bg-yellow-500"></div>
        <div className="w-2.5 h-2.5 rounded-full bg-green-500"></div>
      </div>
      <div className={`text-xs font-semibold ${themeClass('text-slate-400', 'text-slate-600')}`}>
        {title}
      </div>
    </div>
  );

  // Mockup card container styling (reused)
  const mockupCardClass = themeClass('bg-slate-900/40', 'bg-white/95');
  const mockupCardBorderClass = themeClass('border-slate-700/40', 'border-slate-200/80');

  const [connectionPaths, setConnectionPaths] = useState<{
    imageToGenerate: string;
    imageToAnalysis: string;
    generateToExternal: string;
  }>({
    imageToGenerate: '',
    imageToAnalysis: '',
    generateToExternal: '',
  });

  useLayoutEffect(() => {
    if (typeof window === 'undefined' || !connectionContainerRef.current) {
      return;
    }

    let rafId: number | null = null;

    const computePaths = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      rafId = window.requestAnimationFrame(() => {
        const containerRect = connectionContainerRef.current?.getBoundingClientRect();
        const imageOutputRect = imageOutputPortRef.current?.getBoundingClientRect();
        const generateInputRect = generateInputPortRef.current?.getBoundingClientRect();
        const generateOutputRect = generateOutputPortRef.current?.getBoundingClientRect();
        const analysisInputRect = analysisInputPortRef.current?.getBoundingClientRect();

        if (!containerRect || !imageOutputRect || !generateInputRect || !generateOutputRect || !analysisInputRect) {
          return;
        }

        const toLocal = (rect: DOMRect) => ({
          x: rect.left - containerRect.left + rect.width / 2,
          y: rect.top - containerRect.top + rect.height / 2,
        });

        const imageOutput = toLocal(imageOutputRect);
        const generateInput = toLocal(generateInputRect);
        const generateOutput = toLocal(generateOutputRect);
        const analysisInput = toLocal(analysisInputRect);

        const createCurve = (start: { x: number; y: number }, end: { x: number; y: number }) => {
          const dx = end.x - start.x;
          const minOffset = 48;
          const maxOffset = 160;
          const controlOffset = Math.min(Math.max(Math.abs(dx) * 0.5, minOffset), maxOffset);
          const controlStartX = start.x + controlOffset;
          const controlEndX = end.x - controlOffset;
          return `M ${start.x} ${start.y} C ${controlStartX} ${start.y}, ${controlEndX} ${end.y}, ${end.x} ${end.y}`;
        };

        const exitLength = 24;

        const newPaths = {
          imageToGenerate: createCurve(imageOutput, generateInput),
          imageToAnalysis: createCurve(imageOutput, analysisInput),
          generateToExternal: `M ${generateOutput.x} ${generateOutput.y} L ${generateOutput.x + exitLength} ${generateOutput.y}`,
        };

        setConnectionPaths(prev => {
          if (
            prev.imageToGenerate === newPaths.imageToGenerate &&
            prev.imageToAnalysis === newPaths.imageToAnalysis &&
            prev.generateToExternal === newPaths.generateToExternal
          ) {
            return prev;
          }
          return newPaths;
        });
      });
    };

    const handleResize = () => computePaths();

    computePaths();
    window.addEventListener('resize', handleResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => handleResize());
      [
        connectionContainerRef.current,
        imageOutputPortRef.current,
        generateInputPortRef.current,
        generateOutputPortRef.current,
        analysisInputPortRef.current,
      ].forEach(el => {
        if (el) {
          observer!.observe(el);
        }
      });
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      if (observer) {
        observer.disconnect();
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <section className={`${styles.hero.container} relative overflow-hidden pt-20 md:pt-32 pb-16 md:pb-24 px-4`}>
      {/* Animated background gradient orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className={`absolute top-0 left-0 w-96 h-96 bg-indigo-500 rounded-full mix-blend-multiply filter blur-3xl opacity-15 animate-float`}></div>
        <div className={`absolute top-32 right-0 w-[500px] h-[500px] bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-15 animate-float`} style={{ animationDelay: '1s' }}></div>
        <div className={`absolute -bottom-40 left-1/3 w-96 h-96 bg-pink-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-float`} style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-12 lg:gap-16 items-center lg:items-start">
          {/* Left Column - Text Content */}
          <div className="text-center lg:text-left animate-slideInLeft">
            {/* Hero Statement Block */}
            <div className="mb-8 md:mb-12">
              {/* Compact Logo + Badge Section */}
              <div className="flex items-center justify-center lg:justify-start gap-3 mb-4 md:mb-6">
                <div className="relative flex-shrink-0">
                  <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-lg blur-md opacity-30 animate-glow"></div>
                  <BrandLogoIcon className={`relative w-9 h-9 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
                </div>
                <div className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full ${isDark ? 'bg-indigo-500/15 border border-indigo-500/30' : 'bg-indigo-100/50 border border-indigo-200/60'} backdrop-blur-sm`}>
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-500 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-indigo-600"></span>
                  </span>
                  <span className={`text-xs font-semibold tracking-wide ${isDark ? 'text-indigo-200' : 'text-indigo-700'}`} style={{ fontFamily: 'var(--font-body)' }}>
                    AI-Powered Platform
                  </span>
                </div>
              </div>

              {/* Headline with optimized spacing */}
              <h1
                className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold leading-tight sm:leading-relaxed mb-6 tracking-tight whitespace-balance"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <span className={isDark ? 'text-white' : 'text-slate-900'}>
                  Turn Your Photos{' '}
                </span>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 animate-gradient italic font-semibold py-1" style={{ fontFamily: 'Georgia, "Times New Roman", serif', display: 'inline-block' }}>
                  Into Photography Gold
                </span>
              </h1>
            </div>

            {/* Subheadline - refined */}
            <p className={`text-sm sm:text-base md:text-lg ${isDark ? 'text-slate-300' : 'text-slate-600'} mb-8 md:mb-10 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-light`} style={{ fontFamily: 'var(--font-body)' }}>
              Analyze, optimize, and transform your images for maximum commercial success. AI-powered insights, instant metadata, and intelligent workflows—all in one browser-based platform.
            </p>

            {/* CTA Buttons - enhanced spacing */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mb-8 md:mb-12">
              <button
                onClick={onGetStarted}
                className={`${styles.cta.primary} font-semibold shadow-lg hover:shadow-xl transition-shadow`}
              >
                <span>Start Creating</span>
                <svg className="w-5 h-5 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
              <button className={`${styles.cta.secondary} font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors`}>
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>Watch Demo</span>
              </button>
            </div>

            {/* Stats - refined styling */}
            <div className={`grid grid-cols-3 gap-3 md:gap-6 pt-6 md:pt-8 border-t ${isDark ? 'border-slate-700/40' : 'border-slate-200'}`}>
              <div className="text-center lg:text-left">
                <div className={`text-2xl md:text-3xl font-bold ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} style={{ fontFamily: 'var(--font-display)' }}>
                  10x
                </div>
                <div className={`text-xs md:text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-1`} style={{ fontFamily: 'var(--font-body)' }}>
                  Faster
                </div>
              </div>
              <div className="text-center lg:text-left">
                <div className={`text-2xl md:text-3xl font-bold ${isDark ? 'text-purple-400' : 'text-purple-600'}`} style={{ fontFamily: 'var(--font-display)' }}>
                  AI
                </div>
                <div className={`text-xs md:text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-1`} style={{ fontFamily: 'var(--font-body)' }}>
                  Powered
                </div>
              </div>
              <div className="text-center lg:text-left">
                <div className={`text-2xl md:text-3xl font-bold ${isDark ? 'text-pink-400' : 'text-pink-600'}`} style={{ fontFamily: 'var(--font-display)' }}>
                  100%
                </div>
                <div className={`text-xs md:text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-1`} style={{ fontFamily: 'var(--font-body)' }}>
                  Browser
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Dual Workflow Showcase */}
          <div className="hidden lg:block relative animate-slideInRight space-y-6">
            {/* Canvas Workflow Mockup */}
            <div className="relative">
              {/* Glow effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-2xl blur-2xl opacity-15 animate-glow"></div>

              {/* Mockup Card */}
              <div className={`relative ${mockupCardClass} backdrop-blur-xl border ${mockupCardBorderClass} rounded-2xl p-6 shadow-lg hover:shadow-2xl transition-shadow duration-300`}>
                <div className="space-y-3">
                  {/* Header */}
                  <BrowserTabHeader title="🎨 Canvas Workflow" />

                  {/* Canvas with Nodes and Connections */}
                  <div ref={connectionContainerRef} className="relative min-h-[280px] px-4 py-6">
                    {/* SVG for connection lines - connecting actual port positions */}
                    <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" style={{ zIndex: 0 }}>
                      {connectionPaths.imageToGenerate && (
                        <path
                          d={connectionPaths.imageToGenerate}
                          stroke="#6366f1"
                          strokeWidth="2.5"
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="animate-pulse"
                        />
                      )}
                      {connectionPaths.imageToAnalysis && (
                        <path
                          d={connectionPaths.imageToAnalysis}
                          stroke="#6366f1"
                          strokeWidth="2.5"
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="animate-pulse"
                          style={{ animationDelay: '0.5s' }}
                        />
                      )}
                      {connectionPaths.generateToExternal && (
                        <path
                          d={connectionPaths.generateToExternal}
                          stroke="#10b981"
                          strokeWidth="2.5"
                          fill="none"
                          strokeLinecap="round"
                          className="animate-pulse"
                          style={{ animationDelay: '1s' }}
                        />
                      )}
                    </svg>

                    <div className="relative z-10 flex h-full w-full items-center justify-between">
                      {/* IMAGE Node (Left) */}
                      <div className="relative flex items-center">
                        <div className={`relative ${nodeCardClass} rounded-lg shadow-lg w-[130px]`}>
                          {/* Node Header */}
                          <div className={`px-2 py-1 border-b ${nodeHeaderBorderClass}`}>
                            <div className={`text-[9px] font-semibold uppercase tracking-wide ${nodeHeaderTextClass}`}>IMAGE</div>
                          </div>
                          {/* Node Content */}
                          <div className="p-2">
                            <div className={`w-full aspect-video overflow-hidden rounded border ${nodeContentBorderClass}`}>
                              <img
                                src="/fix-blurry-photos.jpg"
                                alt="Original photography sample"
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            </div>
                          </div>
                          {/* Ports - centered vertically */}
                          <div className="absolute left-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-blue-600 border-2 border-white shadow"></div>
                          <div ref={imageOutputPortRef} className="absolute right-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-green-600 border-2 border-white shadow"></div>
                        </div>
                      </div>

                      {/* Right Column Nodes */}
                      <div className="relative flex h-full flex-col items-end justify-between gap-12">
                        <div className="relative translate-y-[-12px]">
                          <div className={`relative ${nodeCardClass} rounded-lg shadow-lg w-[140px]`}>
                            {/* Input Port - centered vertically */}
                            <div ref={generateInputPortRef} className="absolute left-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-blue-600 border-2 border-white shadow"></div>
                            {/* Node Header */}
                            <div className={`px-2 py-1 border-b ${nodeHeaderBorderClass}`}>
                              <div className={`text-[9px] font-semibold uppercase tracking-wide ${nodeHeaderTextClass}`}>GENERATE</div>
                            </div>
                            {/* Node Content */}
                            <div className="p-2">
                              <div className={`w-full aspect-video overflow-hidden rounded border ${nodeContentBorderClass}`}>
                                <img
                                  src="/fix-blurry-enhanced.jpeg"
                                  alt="Enhanced photography sample"
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              </div>
                            </div>
                            {/* Output Port - centered vertically */}
                            <div ref={generateOutputPortRef} className="absolute right-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-green-600 border-2 border-white shadow"></div>
                          </div>
                        </div>

                        <div className="relative translate-y-[12px]">
                          <div className={`relative ${nodeCardClass} rounded-lg shadow-lg w-[155px]`}>
                            {/* Input Port - centered vertically */}
                            <div ref={analysisInputPortRef} className="absolute left-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-blue-600 border-2 border-white shadow"></div>
                            {/* Node Header */}
                            <div className={`px-2 py-1 border-b ${nodeHeaderBorderClass}`}>
                              <div className={`text-[9px] font-semibold uppercase tracking-wide ${nodeHeaderTextClass}`}>ANALYSIS</div>
                            </div>
                            {/* Node Content */}
                            <div className="p-3">
                              <div className="flex items-center justify-start mb-2">
                                <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-semibold ${analysisStatusBadgeClass}`}>
                                  Ready
                                </span>
                              </div>
                              <div className="space-y-1">
                                <div className={`h-1 ${analysisBarClass} rounded w-full`}></div>
                                <div className={`h-1 ${analysisBarClass} rounded w-4/5`}></div>
                                <div className={`h-1 ${analysisBarClass} rounded w-3/5`}></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Image Workspace Analysis Mockup */}
            <div className="relative">
              {/* Glow effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-2xl blur-2xl opacity-15 animate-glow" style={{ animationDelay: '1s' }}></div>

              {/* Mockup Card */}
              <div className={`relative ${mockupCardClass} backdrop-blur-xl border ${mockupCardBorderClass} rounded-2xl p-6 shadow-lg hover:shadow-2xl transition-shadow duration-300`}>
                <div className="space-y-3">
                  {/* Header */}
                  <BrowserTabHeader title="📊 Image Analysis" />

                  <div className="grid grid-cols-5 gap-3">
                    {/* Left Panel - Image Preview */}
                      <div className="col-span-2">
                      <div className={`${isDark ? 'bg-slate-900/50' : 'bg-slate-50'} border ${isDark ? 'border-slate-700' : 'border-slate-200'} rounded-lg p-3`}>
                        <div className={`w-full aspect-[3/4] rounded-md mb-2 relative overflow-hidden border ${nodeContentBorderClass}`}>
                          <img
                            src="/fix-blurry-photos.jpg"
                            alt="Image analysis preview"
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
                        </div>
                        <div className={`h-1.5 ${analysisDividerClass} rounded w-3/4 mx-auto`}></div>
                      </div>
                    </div>

                    {/* Right Panel - Analysis Results */}
                    <div className="col-span-3 space-y-2">
                      {/* Tabs mockup */}
                      <div className="flex gap-2 border-b border-slate-700/50 pb-2">
                        {['Overview', 'Analysis', 'Metadata'].map((tab, idx) => (
                          <div
                            key={tab}
                            className={`text-[10px] px-2 py-1 rounded-t ${
                              idx === 1
                                ? `${isDark ? 'bg-slate-700 text-white' : 'bg-slate-200 text-slate-900'} font-semibold`
                                : `${isDark ? 'text-slate-500' : 'text-slate-400'}`
                            }`}
                          >
                            {tab}
                          </div>
                        ))}
                      </div>

                      {/* Action Required Banner */}
                      <div className={`${isDark ? 'bg-amber-900/20 border-amber-700/50' : 'bg-amber-50 border-amber-200'} border rounded-lg p-2`}>
                        <div className="flex items-center gap-1.5 mb-1">
                          <svg className="w-3 h-3 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                          <span className={`text-[10px] font-semibold ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>
                            Action Required
                          </span>
                        </div>
                        <div className={`h-1 ${isDark ? 'bg-slate-700' : 'bg-slate-200'} rounded w-full mb-1`}></div>
                        <div className={`h-1 ${isDark ? 'bg-slate-700' : 'bg-slate-200'} rounded w-4/5`}></div>
                      </div>

                      {/* Score Cards */}
                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { label: 'Composition', score: 4, color: 'green' },
                          { label: 'Lighting', score: 3, color: 'yellow' },
                          { label: 'Focus', score: 1, color: 'red' },
                          { label: 'Color', score: 3, color: 'yellow' }
                        ].map((item) => (
                          <div
                            key={item.label}
                            className={`${isDark ? 'bg-slate-900/50' : 'bg-slate-50'} border ${isDark ? 'border-slate-700' : 'border-slate-200'} rounded-lg p-1.5 text-center`}
                          >
                            <div className={`text-[9px] ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-0.5`}>
                              {item.label}
                            </div>
                            <div className={`text-sm font-bold ${
                              item.color === 'green' ? 'text-green-500' :
                              item.color === 'red' ? 'text-red-500' : 'text-yellow-500'
                            }`}>
                              {item.score}/5
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Export Button */}
                      <div className={`${isDark ? 'bg-indigo-600' : 'bg-indigo-500'} text-white rounded-lg py-1.5 text-center text-[10px] font-semibold`}>
                        Export Metadata
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Floating badges */}
            <div className="pointer-events-none absolute inset-0">
              {floatingBadges.map(badge => (
                <div
                  key={badge.id}
                  className={`absolute transform-gpu animate-float z-10 ${badge.positionClass}`}
                  style={{ animationDelay: badge.delay }}
                >
                  <div className={badgeBaseClass}>
                    <span className={`${badgeAccentBase} ${badge.accentClass}`}>
                      {badge.icon}
                    </span>
                    <span className="tracking-tight">{badge.label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

