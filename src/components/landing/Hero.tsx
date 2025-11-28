import React, { useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { getLandingComponentStyles } from '../../constants/design-system';
import { WarningIcon } from '../common/icons';

interface HeroProps {
  onGetStarted: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onGetStarted }) => {
  const { theme } = useTheme();
  const styles = getLandingComponentStyles(theme);
  const isDark = theme === 'dark';
  const themeClass = (darkClass: string, lightClass: string) => (isDark ? darkClass : lightClass);
  const nodeCardClass = themeClass('bg-slate-900/80 border border-slate-800/80', 'bg-white border border-slate-200');
  const nodeHeaderBorderClass = themeClass('border-slate-800/70', 'border-slate-200');
  const nodeHeaderTextClass = themeClass('text-slate-100', 'text-slate-600');
  const nodeContentBorderClass = themeClass('border-slate-800/70', 'border-slate-200');
  const analysisStatusBadgeClass = themeClass(
    'bg-emerald-900/40 text-emerald-200 border border-emerald-800/40',
    'bg-emerald-100 text-emerald-700'
  );

  const analysisBarClass = themeClass('bg-slate-700', 'bg-slate-200');
  const mockupCardClass = themeClass('bg-slate-900/90', 'bg-white/95');
  const mockupCardBorderClass = themeClass('border-slate-800/40', 'border-slate-200/80');

  const connectionContainerRef = useRef<HTMLDivElement>(null);
  const imageOutputPortRef = useRef<HTMLDivElement>(null);
  const generateInputPortRef = useRef<HTMLDivElement>(null);
  const generateOutputPortRef = useRef<HTMLDivElement>(null);
  const analysisInputPortRef = useRef<HTMLDivElement>(null);

  const [connectionPaths, setConnectionPaths] = useState({
    imageToGenerate: '',
    imageToAnalysis: '',
    generateToExternal: '',
  });

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId: number | null = null;

    const computePaths = () => {
      if (!connectionContainerRef.current) return;
      const containerRect = connectionContainerRef.current.getBoundingClientRect();
      const toLocal = (rect: DOMRect | undefined) => {
        if (!rect) return null;
        return {
          x: rect.left - containerRect.left + rect.width / 2,
          y: rect.top - containerRect.top + rect.height / 2,
        };
      };

      const imageOutput = toLocal(imageOutputPortRef.current?.getBoundingClientRect());
      const generateInput = toLocal(generateInputPortRef.current?.getBoundingClientRect());
      const generateOutput = toLocal(generateOutputPortRef.current?.getBoundingClientRect());
      const analysisInput = toLocal(analysisInputPortRef.current?.getBoundingClientRect());

      if (!imageOutput || !generateInput || !generateOutput || !analysisInput) return;

      const createCurve = (start: { x: number; y: number }, end: { x: number; y: number }) => {
        const dx = end.x - start.x;
        const minOffset = 48;
        const maxOffset = 160;
        const controlOffset = Math.min(Math.max(Math.abs(dx) * 0.5, minOffset), maxOffset);
        const controlStartX = start.x + controlOffset;
        const controlEndX = end.x - controlOffset;
        return `M ${start.x} ${start.y} C ${controlStartX} ${start.y}, ${controlEndX} ${end.y}, ${end.x} ${end.y}`;
      };

      const newPaths = {
        imageToGenerate: createCurve(imageOutput, generateInput),
        imageToAnalysis: createCurve(imageOutput, analysisInput),
        generateToExternal: `M ${generateOutput.x} ${generateOutput.y} L ${generateOutput.x + 32} ${generateOutput.y}`,
      };

      setConnectionPaths((prev) => {
        if (
          prev.imageToGenerate === newPaths.imageToGenerate &&
          prev.imageToAnalysis === newPaths.imageToAnalysis &&
          prev.generateToExternal === newPaths.generateToExternal
        ) {
          return prev;
        }
        return newPaths;
      });
    };

    const handleResize = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(computePaths);
    };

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
      ].forEach((el) => el && observer?.observe(el));
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      if (observer) observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const BrowserTabHeader = ({ title }: { title: string }) => (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
        <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
        <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
      </div>
      <div className={`text-xs font-semibold ${themeClass('text-slate-400', 'text-slate-600')}`}>{title}</div>
    </div>
  );

  return (
    <section className={`${styles.hero.container} relative overflow-hidden pt-24 sm:pt-28 lg:pt-32 pb-16 sm:pb-20 lg:pb-24 px-4`}>
      {/* Dynamic Background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-0 opacity-30 mix-blend-screen bg-[radial-gradient(circle_at_50%_0%,_rgba(99,102,241,0.15),_transparent_70%)]" />
        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-indigo-500/10 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/3 mix-blend-screen" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-purple-500/10 rounded-full blur-[100px] translate-y-1/3 -translate-x-1/4 mix-blend-screen" />
        <div className="absolute inset-0 backdrop-blur-[100px]" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-12 sm:gap-16 lg:gap-24 items-center">
          {/* Left Column: Content */}
          <div className="space-y-12 text-center lg:text-left relative z-20">
            {/* Beta Badge */}
            <div className="flex items-center justify-center lg:justify-start animate-fade-in-up" style={{ animationDelay: '0ms' }}>
              <div className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full border backdrop-blur-md shadow-sm transition-all hover:shadow-md ${isDark
                ? 'bg-white/5 border-white/10 text-indigo-200 hover:bg-white/10'
                : 'bg-white/60 border-slate-200 text-indigo-700 hover:bg-white/80'
                }`}>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-[11px] font-bold tracking-widest uppercase font-display">Public Beta Now Live</span>
              </div>
            </div>

            {/* Main Headline */}
            <div className="space-y-6 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
              <h1 className="relative">
                <div className={`font-display text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-7xl font-bold tracking-tight leading-[0.95] ${isDark ? 'text-white' : 'text-slate-900'
                  }`}>
                  Elevate your
                </div>
                <div className="font-display text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-7xl font-bold tracking-tight leading-[0.95] bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-transparent bg-clip-text pb-2">
                  stock portfolio
                </div>
                <div className={`font-display text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-7xl font-bold tracking-tight leading-[0.95] ${isDark ? 'text-slate-400' : 'text-slate-400'
                  }`}>
                  with AI
                </div>
              </h1>

              <p
                className={`${isDark ? 'text-slate-300' : 'text-slate-600'} text-lg md:text-xl leading-relaxed max-w-xl mx-auto lg:mx-0 font-light`}
                style={{ fontFamily: 'var(--font-body)' }}
              >
                The all-in-one toolkit for modern stock photographers. Analyze quality, generate metadata, and organize workflows—powered by Google Gemini.
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start items-center animate-fade-in-up" style={{ animationDelay: '200ms' }}>
              <button
                onClick={onGetStarted}
                className="group relative inline-flex items-center justify-center"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 opacity-100 blur transition-all duration-300 group-hover:opacity-80 group-hover:blur-md" />
                <div className="relative px-8 py-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white font-bold text-lg shadow-xl transition-all duration-300 group-hover:scale-[1.02] flex items-center gap-2">
                  Start Creating Free
                  <svg className="w-5 h-5 transition-transform group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path d="M13 7l5 5-5 5M18 12H6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </button>

              <button
                onClick={onGetStarted}
                className={`group inline-flex items-center justify-center px-8 py-4 rounded-2xl border font-semibold text-lg transition-all duration-300 hover:scale-[1.02] ${isDark
                  ? 'border-white/10 bg-white/5 text-white hover:bg-white/10 backdrop-blur-sm'
                  : 'border-slate-200 bg-white/60 text-slate-700 hover:bg-white/80 backdrop-blur-sm'
                  }`}
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <span className="mr-2">▶</span> Watch Demo
              </button>
            </div>

            {/* Feature List */}
            <div className="space-y-5 pt-4 animate-fade-in-up" style={{ animationDelay: '300ms' }}>
              {[
                { title: 'AI Quality Scoring', desc: 'Instant technical analysis for acceptance.' },
                { title: 'Smart Metadata', desc: 'Auto-tagging and keywording.' },
                { title: 'Batch Processing', desc: 'Enhance hundreds of photos at once.' },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3 text-left">
                  <div className={`mt-1 p-1.5 rounded-full ${isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-100 text-indigo-600'}`}>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div>
                    <h3 className={`font-bold text-base ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{item.title}</h3>
                    <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: 3D Visuals */}
          <div className="relative hidden lg:block perspective-[2000px] group">
            <div className="relative transform-style-3d rotate-y-[-12deg] rotate-x-[5deg] transition-transform duration-700 ease-out group-hover:rotate-y-[-8deg] group-hover:rotate-x-[2deg]">

              {/* Background Glow */}
              <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/30 via-purple-500/30 to-pink-500/30 blur-[100px] rounded-full opacity-50 transform translate-z-[-100px]" />

              {/* Card 1: Workflow (Back Layer) */}
              <div className="absolute top-[-140px] right-[120px] w-[85%] transform translate-z-[-80px] transition-transform duration-500 group-hover:translate-z-[-40px] group-hover:translate-x-[20px]">
                <div className={`relative ${mockupCardClass} backdrop-blur-xl border ${mockupCardBorderClass} rounded-2xl p-6 shadow-2xl`}>
                  <BrowserTabHeader title="Canvas workflow" />
                  <div ref={connectionContainerRef} className="relative min-h-[100px] px-3 py-3">
                    <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }}>
                      {connectionPaths.imageToGenerate && (
                        <path d={connectionPaths.imageToGenerate} stroke="#6366f1" strokeWidth={2} fill="none" strokeLinecap="round" />
                      )}
                      {connectionPaths.imageToAnalysis && (
                        <path d={connectionPaths.imageToAnalysis} stroke="#6366f1" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.6} />
                      )}
                      {connectionPaths.generateToExternal && (
                        <path d={connectionPaths.generateToExternal} stroke="#10b981" strokeWidth={2} fill="none" strokeLinecap="round" />
                      )}
                    </svg>
                    <div className="relative z-10 flex h-full w-full items-center justify-between gap-6">
                      <div className="relative flex items-center">
                        <div className={`relative ${nodeCardClass} rounded-lg shadow-lg w-32 sm:w-36 lg:w-[150px]`}>
                          <div className={`px-2.5 py-0.5 border-b ${nodeHeaderBorderClass}`}>
                            <p className={`text-[8px] font-semibold uppercase tracking-[0.2em] ${nodeHeaderTextClass}`}>Image</p>
                          </div>
                          <div className="p-1">
                            <div className={`w-full aspect-[2/1] overflow-hidden rounded border ${nodeContentBorderClass}`}>
                              <img src="/fix-blurry-photos.jpg" alt="Original preview" className="h-full w-full object-cover" loading="lazy" />
                            </div>
                          </div>
                          <div className="absolute left-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-sky-500 border-2 border-white shadow" />
                          <div ref={imageOutputPortRef} className="absolute right-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white shadow" />
                        </div>
                      </div>
                      <div className="flex flex-col gap-5 items-end">
                        <div className="relative">
                          <div className={`relative ${nodeCardClass} rounded-lg shadow-lg w-32 sm:w-36 lg:w-[150px]`}>
                            <div ref={generateInputPortRef} className="absolute left-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-sky-500 border-2 border-white shadow" />
                            <div className={`px-2.5 py-0.5 border-b ${nodeHeaderBorderClass}`}>
                              <p className={`text-[8px] font-semibold uppercase tracking-[0.2em] ${nodeHeaderTextClass}`}>Generate</p>
                            </div>
                            <div className="p-1">
                              <div className={`w-full aspect-[2/1] overflow-hidden rounded border ${nodeContentBorderClass}`}>
                                <img src="/fix-blurry-enhanced.jpeg" alt="Enhanced preview" className="h-full w-full object-cover" loading="lazy" />
                              </div>
                            </div>
                            <div ref={generateOutputPortRef} className="absolute right-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white shadow" />
                          </div>
                        </div>
                        <div className="relative">
                          <div className={`relative ${nodeCardClass} rounded-lg shadow-lg w-36 sm:w-40 lg:w-[165px]`}>
                            <div ref={analysisInputPortRef} className="absolute left-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-sky-500 border-2 border-white shadow" />
                            <div className={`px-2.5 py-1 border-b ${nodeHeaderBorderClass}`}>
                              <p className={`text-[8px] font-semibold uppercase tracking-[0.2em] ${nodeHeaderTextClass}`}>Analysis</p>
                            </div>
                            <div className="p-2 space-y-1.5">
                              <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[9px] font-semibold ${analysisStatusBadgeClass}`}>
                                Ready
                              </span>
                              <div className="space-y-1">
                                <div className={`h-1 rounded ${analysisBarClass}`} />
                                <div className={`h-1 rounded ${analysisBarClass}`} style={{ width: '80%' }} />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2: Analysis (Front Layer) */}
              <div className="relative transform translate-z-[20px] translate-y-[140px] translate-x-[40px]">
                <div className="transition-transform duration-500 group-hover:translate-z-[30px] group-hover:-translate-y-[150px]">
                  <div
                    className={`relative ${mockupCardClass} backdrop-blur-2xl border ${mockupCardBorderClass} rounded-2xl p-5 shadow-[0_50px_100px_-20px_rgba(0,0,0,0.3)] w-full max-w-[95vw] sm:max-w-[560px] md:max-w-[640px] lg:w-[640px]`}
                  >
                    <BrowserTabHeader title="Image analysis" />
                    <div className="grid grid-cols-2 gap-5">
                      {/* Left Column: Image */}
                      <div className="h-full">
                        <div className={`${themeClass('bg-slate-900/50', 'bg-slate-50')} border ${themeClass('border-slate-800', 'border-slate-200')} rounded-xl p-2 shadow-inner h-full`}>
                          <div className={`w-full h-full rounded-lg relative overflow-hidden border ${nodeContentBorderClass} shadow-sm group-hover:scale-[1.02] transition-transform duration-500`}>
                            <img src="/fix-blurry-photos.jpg" alt="Analysis preview" className="h-full w-full object-cover" loading="lazy" />

                            {/* Scanning effect overlay */}
                            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-indigo-500/20 to-transparent h-[20%] w-full animate-scan" />
                          </div>
                        </div>
                      </div>

                      {/* Right Column: Analysis UI */}
                      <div>
                        {/* Header */}
                        <div className="flex items-center justify-between mb-4">
                          <div className={`flex items-center gap-2 text-sm font-medium ${themeClass('text-slate-400', 'text-slate-500')}`}>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                            Back
                          </div>
                          <button className="px-3 py-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold shadow-lg shadow-indigo-500/25 flex items-center gap-1.5">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                            Enhance
                          </button>
                        </div>

                        {/* Tabs */}
                        <div className={`flex gap-4 border-b mb-4 overflow-x-auto pt-2 pb-1 no-scrollbar ${themeClass('border-slate-800/60', 'border-slate-200')}`}>
                          <div className={`pb-2 border-b-2 font-semibold text-xs flex items-center gap-1.5 ${themeClass('border-indigo-500 text-indigo-400', 'border-indigo-600 text-indigo-600')}`}>
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                            Overview
                          </div>
                          {/* <div className={`pb-2 border-b-2 border-transparent font-medium text-xs flex items-center gap-1.5 ${themeClass('text-slate-500', 'text-slate-500')}`}>
                          <AnalyzeLogoIcon className="w-3.5 h-3.5" />
                          Analysis
                        </div> */}
                          <div className={`pb-2 border-b-2 border-transparent font-medium text-xs flex items-center gap-1.5 ${themeClass('text-slate-500', 'text-slate-500')}`}>
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
                            Metadata
                          </div>
                          <div className={`pb-2 border-b-2 border-transparent font-medium text-xs flex items-center gap-1.5 relative ${themeClass('text-slate-500', 'text-slate-500')}`}>
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
                            Editorial
                            <span className="absolute -top-1 -right-2 w-3.5 h-3.5 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">1</span>
                          </div>
                        </div>

                        {/* Warning Banner */}
                        <div className={`rounded-lg p-3 border mb-4 ${themeClass('bg-amber-500/10 border-amber-500/20', 'bg-amber-50 border-amber-200')}`}>
                          <div className="flex justify-between items-start gap-3">
                            <div>
                              <div className="flex items-center gap-1.5 mb-1">
                                <WarningIcon className={`w-4 h-4 ${themeClass('text-amber-400', 'text-amber-600')}`} />
                                <h3 className={`font-bold text-xs ${themeClass('text-amber-300', 'text-amber-700')}`}>Action Required</h3>
                              </div>
                              <p className={`text-[10px] ${themeClass('text-slate-400', 'text-slate-600')} mb-2 leading-tight`}>
                                Please review and address the issues below.
                              </p>
                              <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-bold ${themeClass('bg-red-500/10 text-red-300 border-red-500/20', 'bg-red-100 text-red-700 border-red-200')}`}>
                                <WarningIcon className="w-2.5 h-2.5" />
                                Model Release Required
                              </div>
                            </div>
                            <div className={`flex flex-col items-center justify-center w-16 h-16 rounded-lg border ${themeClass('bg-red-500/10 border-red-500/20', 'bg-white border-red-100')}`}>
                              <span className={`text-xl font-bold ${themeClass('text-red-400', 'text-red-600')}`}>1</span>
                              <span className={`text-[9px] ${themeClass('text-slate-500', 'text-slate-500')}`}>/ 5</span>
                              <span className={`text-[8px] uppercase ${themeClass('text-slate-500', 'text-slate-500')}`}>Score</span>
                            </div>
                          </div>
                        </div>

                        {/* Metrics Grid */}
                        <div className="grid grid-cols-2 gap-2 mb-4">
                          {[
                            { label: 'Composition', score: '3/5', color: 'text-yellow-500' },
                            { label: 'Lighting', score: '4/5', color: 'text-emerald-500' },
                            { label: 'Focus', score: '1/5', color: 'text-red-500' },
                            { label: 'Color', score: '4/5', color: 'text-emerald-500' },
                          ].map((m) => (
                            <div key={m.label} className={`p-2 rounded-lg border text-center ${themeClass('bg-slate-800/50 border-slate-700/50', 'bg-white border-slate-100')}`}>
                              <div className={`text-[9px] uppercase tracking-wider mb-0.5 ${themeClass('text-slate-500', 'text-slate-400')}`}>{m.label}</div>
                              <div className={`text-sm font-bold ${m.color}`}>{m.score}</div>
                            </div>
                          ))}
                        </div>

                        {/* Export Button */}
                        <button className={`w-full py-2.5 rounded-lg border font-semibold text-xs flex items-center justify-center gap-2 transition-all ${themeClass('bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200', 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 shadow-sm')}`}>
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                          Export Metadata
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>

      <style>{`
        .perspective-[2000px] { perspective: 2000px; }
        .transform-style-3d { transform-style: preserve-3d; }
        .translate-z-[-100px] { transform: translateZ(-100px); }
        .translate-z-[-40px] { transform: translateZ(-40px); }
        .translate-z-[-20px] { transform: translateZ(-20px); }
        .translate-z-[20px] { transform: translateZ(20px); }
        .translate-z-[30px] { transform: translateZ(30px); }
        .translate-z-[50px] { transform: translateZ(50px); }
        .translate-z-[60px] { transform: translateZ(60px); }
        .rotate-y-\[-12deg\] { transform: rotateY(-12deg); }
        .rotate-x-\[5deg\] { transform: rotateX(5deg); }
        
        @keyframes scan {
          0% { top: -20%; opacity: 0; }
          50% { opacity: 1; }
          100% { top: 120%; opacity: 0; }
        }
        .animate-scan {
          animation: scan 3s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        
        @keyframes float {
          0%, 100% { transform: translateZ(60px) translateY(0); }
          50% { transform: translateZ(60px) translateY(-10px); }
        }
        .animate-float {
          animation: float 4s ease-in-out infinite;
        }

        @keyframes fade-in-up {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in-up {
          animation: fade-in-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          opacity: 0;
        }
        
        @keyframes dash {
          to { stroke-dashoffset: -20; }
        }
        .animate-dash {
          animation: dash 1s linear infinite;
        }
      `}</style>
    </section>
  );
};

