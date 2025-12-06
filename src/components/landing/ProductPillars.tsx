import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';

const pillars = [
  {
    label: 'Workflow',
    title: 'Canvas workspace',
    description: 'Plan shoots, remix sets, and keep enhancements organized in a tactile, node-based canvas built for stock contributors.',
  },
  {
    label: 'Analysis',
    title: 'AI critique powered by Gemini',
    description: 'Get focus, exposure, and compliance insights paired with marketplace-ready talking points, all generated on-device with Google Gemini.',
  },
  {
    label: 'Metadata',
    title: 'Metadata lab',
    description: 'Generate captions, keywords, usage notes, and release reminders that actually reflect your series, not generic stock boilerplate.',
  },
  {
    label: 'Privacy',
    title: 'Browser-based control',
    description: 'Images stay inside your browser session. Nothing uploads to our servers unless you choose to export a deliverable.',
  },
];

export const ProductPillars: React.FC = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <section className={`py-16 sm:py-20 md:py-28 px-4 ${isDark ? 'bg-slate-950/90' : 'bg-slate-100'}`}>
      <div className="max-w-6xl mx-auto">
        <div className="text-center space-y-6 mb-16">
          <p className={`text-xs uppercase tracking-[0.25em] ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>Beta MVP</p>
          <h2
            className={`text-3xl md:text-5xl font-display ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            Built for stock photographers who want intelligent workflows
          </h2>
          <p
            className={`${isDark ? 'text-slate-300' : 'text-slate-600'} text-base md:text-lg max-w-2xl mx-auto`}
            style={{ fontFamily: 'var(--font-body)' }}
          >
            Stokkie is an AI-powered toolkit currently in beta. We're building tools for image analysis,
            metadata generation, and visual workflows designed specifically for stock photography contributors.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 md:gap-6">
          {pillars.map((pillar) => (
            <div
              key={pillar.title}
              className={`rounded-[24px] border p-5 sm:p-6 ${
                isDark
                  ? 'bg-slate-900/70 border-slate-800/70'
                  : 'bg-white border-slate-200'
              }`}
            >
              <p className={`text-xs uppercase tracking-[0.2em] mb-3 ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>
                {pillar.label}
              </p>
              <h3
                className={`text-xl font-display mb-3 ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                {pillar.title}
              </h3>
              <p
                className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}
                style={{ fontFamily: 'var(--font-body)' }}
              >
                {pillar.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <p
            className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-sm`}
            style={{ fontFamily: 'var(--font-body)' }}
          >
            Currently in beta. Features and functionality are actively being developed and refined.
          </p>
        </div>
      </div>
    </section>
  );
};


