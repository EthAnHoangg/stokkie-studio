import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';

const steps = [
  {
    title: 'Upload & organize',
    body: 'Upload your images in workspace or canvas mode. All processing happens locally in your browser for complete privacy.',
    detail: 'Browser-based · Supports JPG, PNG, WebP',
  },
  {
    title: 'AI-powered analysis',
    body: 'Get intelligent critiques on composition, lighting, and technical quality. Generate SEO-optimized metadata and check editorial compliance using Google Gemini AI.',
    detail: 'Professional feedback · Metadata generation · Compliance checking',
  },
  {
    title: 'Visual workflow & export',
    body: 'Use the canvas mode to visually organize images, create variations, and enhance with AI. Export your refined images and metadata.',
    detail: 'Node-based canvas · AI enhancement · Download ready',
  },
];

export const HowItWorks: React.FC = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <section id="how-it-works" className={`py-16 sm:py-20 md:py-28 px-4 ${isDark ? 'bg-slate-950/95' : 'bg-slate-50'}`}>
      <div className="max-w-5xl mx-auto">
        <div className="text-center space-y-4 mb-16">
          <p className="text-xs uppercase tracking-[0.25em] text-indigo-300">Workflow</p>
          <h2
            className={`text-3xl md:text-5xl font-bold ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Simple, intelligent workflow in three steps
          </h2>
          <p
            className={`${isDark ? 'text-slate-400' : 'text-slate-600'} text-base md:text-lg max-w-2xl mx-auto`}
            style={{ fontFamily: 'var(--font-body)' }}
          >
            From upload to export, streamline your stock photography process with AI-powered tools.
          </p>
        </div>

        <div className="relative">
          <div className="absolute left-4 md:left-8 top-0 bottom-0 w-px bg-gradient-to-b from-indigo-500 via-purple-500 to-transparent" />
          <div className="space-y-12">
            {steps.map((step, idx) => (
              <div key={step.title} className="relative pl-12 sm:pl-16 md:pl-24">
                <div className="absolute left-0 top-0 flex items-center gap-4">
                  <div className="flex flex-col items-center">
                    <span
                      className="w-3 h-3 rounded-full bg-indigo-500 shadow-lg"
                    />
                    <span className="w-1 h-16 bg-gradient-to-b from-indigo-500 to-transparent" />
                  </div>
                </div>

                <div
                  className={`rounded-3xl border p-5 sm:p-6 md:p-8 ${
                    isDark
                      ? 'bg-slate-900/70 border-slate-800/80'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.25em] text-indigo-300 mb-3">Checkpoint</p>
                  <h3
                    className={`text-xl sm:text-2xl md:text-3xl font-display mb-3 ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {step.title}
                  </h3>
                  <p
                    className={`${isDark ? 'text-slate-300' : 'text-slate-600'} text-base mb-4`}
                    style={{ fontFamily: 'var(--font-body)' }}
                  >
                    {step.body}
                  </p>
                  <p className="text-sm text-indigo-300 uppercase tracking-[0.25em]">
                    {step.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};


