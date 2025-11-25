import React, { useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { getLandingComponentStyles } from '../../constants/design-system';

interface HeroProps {
  onGetStarted: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onGetStarted }) => {
  const { theme } = useTheme();
  const styles = getLandingComponentStyles(theme);
  const isDark = theme === 'dark';
  const accentLabelClass = isDark ? 'text-indigo-300' : 'text-indigo-600';
  const themeClass = (darkClass: string, lightClass: string) => (isDark ? darkClass : lightClass);
  const nodeCardClass = themeClass('bg-slate-900/80 border border-slate-800/80', 'bg-white border border-slate-200');
  const nodeHeaderBorderClass = themeClass('border-slate-800/70', 'border-slate-200');
  const nodeHeaderTextClass = themeClass('text-slate-100', 'text-slate-600');
  const nodeContentBorderClass = themeClass('border-slate-800/70', 'border-slate-200');
  const analysisStatusBadgeClass = themeClass(
    'bg-emerald-900/40 text-emerald-200 border border-emerald-800/40',
    'bg-emerald-100 text-emerald-700'
  );
  const analysisDividerClass = themeClass('bg-slate-800/60', 'bg-slate-200');
  const analysisBarClass = themeClass('bg-slate-700', 'bg-slate-200');
  const mockupCardClass = themeClass('bg-slate-900/40', 'bg-white/95');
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
    <section className={`${styles.hero.container} relative overflow-hidden pt-28 pb-20 px-4`}>
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-0 opacity-40 mix-blend-screen bg-[radial-gradient(circle_at_top,_rgba(99,102,241,0.15),_transparent_55%)]" />
        <div className="absolute inset-0 backdrop-blur-[120px]" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-12 items-center">
          <div className="space-y-8 text-center lg:text-left">
            {/* Beta Badge */}
            <div className="flex items-center justify-center lg:justify-start">
              <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border backdrop-blur-sm ${isDark
                  ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                }`}>
                <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-semibold tracking-wider">BETA · FREE DURING BETA</span>
              </div>
            </div>

            {/* Main Headline with Visual Emphasis */}
            <div className="space-y-4">
              {/* Eyebrow */}
              <div className="flex items-center justify-center lg:justify-start gap-2">
                <div className={`h-px w-8 ${isDark ? 'bg-gradient-to-r from-transparent to-indigo-500' : 'bg-gradient-to-r from-transparent to-indigo-400'}`} />
                <p className={`font-display text-sm uppercase tracking-[0.3em] ${accentLabelClass} font-bold`}>
                  For Creators & Photographers
                </p>
              </div>

              {/* Main Headline with Gradient Emphasis */}
              <h1 className="space-y-2">
                <div className={`font-display text-5xl sm:text-6xl md:text-7xl xl:text-8xl font-bold leading-[1.05] ${isDark ? 'text-white' : 'text-slate-900'
                  }`}>
                  AI-powered
                </div>
                <div className="font-display text-4xl sm:text-5xl md:text-6xl xl:text-7xl font-bold leading-[1.05] bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-transparent bg-clip-text">
                  toolkit
                </div>
                <div className={`font-display text-3xl sm:text-4xl md:text-5xl xl:text-6xl leading-[1.05] ${isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}>
                  for stock photography
                </div>
              </h1>
            </div>

            {/* Description */}
            <p
              className={`${isDark ? 'text-slate-300' : 'text-slate-600'} text-lg md:text-xl leading-relaxed max-w-2xl mx-auto lg:mx-0`}
              style={{ fontFamily: 'var(--font-body)' }}
            >
              Analyze images with professional AI critique, generate SEO-optimized metadata, and organize your workflow with a visual canvas.
              <span className={`block mt-2 text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                All in your browser, powered by Google Gemini AI
              </span>
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              {/* Primary CTA */}
              <button
                onClick={onGetStarted}
                className="group relative inline-flex items-center justify-center"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {/* Subtle glow effect */}
                <div className="absolute inset-0 rounded-[1.25rem] bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-20 blur-md group-hover:opacity-30 transition-opacity" />

                {/* Button */}
                <div className="relative px-10 py-4 rounded-[1.25rem] bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white font-semibold text-base shadow-lg group-hover:shadow-xl group-hover:scale-[1.02] transition-all duration-300">
                  Get Started Free
                  <svg className="w-4 h-4 ml-2 inline-block group-hover:translate-x-1 transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path d="M13 7l5 5-5 5M18 12H6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </button>

              {/* Secondary CTA */}
              <button
                onClick={onGetStarted}
                className={`group inline-flex items-center justify-center px-8 py-4 rounded-[1.25rem] border font-medium text-base transition-all duration-300 hover:scale-[1.02] ${
                  isDark
                    ? 'border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800 hover:border-slate-600 shadow-lg'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400 shadow-lg'
                }`}
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Watch Demo
                <svg className="w-4 h-4 ml-2 opacity-70 group-hover:opacity-100 transition-opacity" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </button>
            </div>

            <div
              className={`flex flex-wrap gap-6 text-left justify-center lg:justify-start border-t ${isDark ? 'border-white/10' : 'border-slate-200'
                } pt-6`}
            >
              {[
                'AI image analysis & critique',
                'Automated metadata generation',
                'Visual canvas workflow',
              ].map((statement) => (
                <p
                  key={statement}
                  className={`text-xs uppercase tracking-[0.25em] ${isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}
                >
                  {statement}
                </p>
              ))}
            </div>
          </div>

          <div className="hidden lg:block relative space-y-6">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-2xl blur-[80px] opacity-20" />
              <div
                className={`relative ${mockupCardClass} backdrop-blur-xl border ${mockupCardBorderClass} rounded-2xl p-6 shadow-lg`}
              >
                <BrowserTabHeader title="Canvas workflow" />
                <div ref={connectionContainerRef} className="relative min-h-[100px] px-3 py-3">
                  <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }}>
                    {connectionPaths.imageToGenerate && (
                      <path
                        d={connectionPaths.imageToGenerate}
                        stroke="#6366f1"
                        strokeWidth={2.5}
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {connectionPaths.imageToAnalysis && (
                      <path
                        d={connectionPaths.imageToAnalysis}
                        stroke="#6366f1"
                        strokeWidth={2.5}
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={0.8}
                      />
                    )}
                    {connectionPaths.generateToExternal && (
                      <path
                        d={connectionPaths.generateToExternal}
                        stroke="#10b981"
                        strokeWidth={2.5}
                        fill="none"
                        strokeLinecap="round"
                      />
                    )}
                  </svg>
                  <div className="relative z-10 flex h-full w-full items-center justify-between gap-6">
                    <div className="relative flex items-center">
                      <div className={`relative ${nodeCardClass} rounded-lg shadow-lg w-[135px]`}>
                        <div className={`px-2.5 py-1.5 border-b ${nodeHeaderBorderClass}`}>
                          <p className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${nodeHeaderTextClass}`}>Image</p>
                        </div>
                        <div className="p-2.5">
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
                        <div className={`relative ${nodeCardClass} rounded-lg shadow-lg w-[150px]`}>
                          <div ref={generateInputPortRef} className="absolute left-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-sky-500 border-2 border-white shadow" />
                          <div className={`px-2.5 py-1.5 border-b ${nodeHeaderBorderClass}`}>
                            <p className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${nodeHeaderTextClass}`}>Generate</p>
                          </div>
                          <div className="p-2.5">
                            <div className={`w-full aspect-[2/1] overflow-hidden rounded border ${nodeContentBorderClass}`}>
                              <img src="/fix-blurry-enhanced.jpeg" alt="Enhanced preview" className="h-full w-full object-cover" loading="lazy" />
                            </div>
                          </div>
                          <div ref={generateOutputPortRef} className="absolute right-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white shadow" />
                        </div>
                      </div>
                      <div className="relative">
                        <div className={`relative ${nodeCardClass} rounded-lg shadow-lg w-[165px]`}>
                          <div ref={analysisInputPortRef} className="absolute left-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-sky-500 border-2 border-white shadow" />
                          <div className={`px-2.5 py-1.5 border-b ${nodeHeaderBorderClass}`}>
                            <p className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${nodeHeaderTextClass}`}>Analysis</p>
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

            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-2xl blur-[80px] opacity-20" />
              <div
                className={`relative ${mockupCardClass} backdrop-blur-xl border ${mockupCardBorderClass} rounded-2xl p-6 shadow-lg`}
              >
                <BrowserTabHeader title="Image analysis" />
                <div className="grid grid-cols-5 gap-4">
                  <div className="col-span-2">
                    <div className={`${themeClass('bg-slate-900/50', 'bg-slate-50')} border ${themeClass('border-slate-800', 'border-slate-200')} rounded-lg p-3`}>
                      <div className={`w-full aspect-[3/4] rounded-md mb-3 relative overflow-hidden border ${nodeContentBorderClass}`}>
                        <img src="/fix-blurry-photos.jpg" alt="Analysis preview" className="h-full w-full object-cover" loading="lazy" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
                      </div>
                      <div className={`h-1.5 ${analysisDividerClass} rounded w-3/4 mx-auto`} />
                    </div>
                  </div>
                  <div className="col-span-3 space-y-3">
                    <div className={`flex gap-2 border-b pb-2 ${themeClass('border-slate-800/60', 'border-slate-200')}`}>
                      {['Overview', 'Analysis', 'Metadata', 'Editorial'].map((tab, idx) => (
                        <span
                          key={tab}
                          className={`text-[10px] px-3 py-1 rounded-full relative ${idx === 0
                            ? themeClass('bg-indigo-500 text-white', 'bg-indigo-500 text-white')
                            : themeClass('text-slate-500', 'text-slate-400')
                            }`}
                        >
                          {tab}
                          {idx === 3 && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full border border-white" />
                          )}
                        </span>
                      ))}
                    </div>
                    <div className="space-y-3">
                      <div>
                        <div className={`text-[10px] font-semibold mb-2 ${themeClass('text-emerald-400', 'text-emerald-600')}`}>
                          ✓ Needs Improvement
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { label: 'Composition', score: '3/5', color: 'text-amber-500' },
                            { label: 'Lighting', score: '4/5', color: 'text-emerald-500' },
                            { label: 'Focus', score: '1/5', color: 'text-red-500' },
                            { label: 'Color', score: '4/5', color: 'text-emerald-500' },
                          ].map((metric) => (
                            <div
                              key={metric.label}
                              className={`text-[10px] ${themeClass('text-slate-300', 'text-slate-600')} rounded-lg px-2 py-2 border ${themeClass('border-slate-800/50', 'border-slate-200/70')}`}
                            >
                              <div className="mb-1">{metric.label}</div>
                              <div className={`text-sm font-bold ${metric.color}`}>{metric.score}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className={`text-[10px] font-semibold mb-2 ${themeClass('text-red-400', 'text-red-600')}`}>
                          ⚠ Critical Issues (1)
                        </div>
                        <div className={`text-[10px] ${themeClass('text-slate-300', 'text-slate-600')} rounded-lg px-2 py-2 border ${themeClass('border-red-800/50', 'border-red-200/70')} ${themeClass('bg-red-900/20', 'bg-red-50')}`}>
                          Model Release Required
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
    </section>
  );
};

