import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';

interface FeatureStory {
  title: string;
  description: string;
  tag: string;
  image: string;
  highlight: string;
  caption: string;
}

const featureStories: FeatureStory[] = [
  {
    title: 'AI-powered image analysis',
    description:
      'Upload your images and get detailed feedback on composition, exposure, color balance, and technical quality. The AI analyzes each image and provides professional critique to help improve your stock photography.',
    tag: 'Gemini AI Analysis',
    image: '/editorial.png',
    highlight: 'Professional feedback powered by AI',
    caption: 'Image analysis results',
  },
  {
    title: 'Automated metadata generation',
    description:
      'Generate SEO-optimized titles, descriptions, and keywords for your images using AI. Edit and refine the suggestions to match your needs before exporting.',
    tag: 'Smart metadata',
    image: '/metadata.png',
    highlight: 'AI-generated titles, descriptions & keywords',
    caption: 'Metadata editor',
  },
  {
    title: 'Visual canvas workflow',
    description:
      'Organize your images in a node-based canvas. Create connections between images, generate variations, apply AI enhancements, and visually manage your workflow.',
    tag: 'Canvas mode',
    image: '/canvas.png',
    highlight: 'Node-based visual organization',
    caption: 'Canvas workspace',
  },
];

export const FeatureGrid: React.FC = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <section
      id="features"
      className={`py-16 sm:py-20 md:py-28 px-4 ${isDark ? 'bg-slate-950' : 'bg-white'}`}
    >
      <div className="max-w-6xl mx-auto space-y-20">
        <div className="text-center space-y-4">
          <p className="text-xs uppercase tracking-[0.25em] text-indigo-300">Core Features</p>
          <h2
            className={`text-3xl md:text-5xl font-bold ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Three powerful tools for stock photographers
          </h2>
          <p
            className={`${isDark ? 'text-slate-400' : 'text-slate-600'} text-base md:text-lg max-w-2xl mx-auto`}
            style={{ fontFamily: 'var(--font-body)' }}
          >
            Analyze images with AI, generate metadata automatically, and organize your workflow visually.
          </p>
        </div>

        <div className="space-y-14">
          {featureStories.map((story, index) => {
            const reverse = index % 2 === 1;
            return (
              <article
                key={story.title}
                className={`flex flex-col md:flex-row gap-8 items-stretch ${
                  reverse ? 'md:flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`relative rounded-[28px] border p-5 sm:p-6 md:p-8 ${
                    isDark
                      ? 'bg-gradient-to-br from-slate-900/70 to-slate-900/40 border-slate-800'
                      : 'bg-gradient-to-br from-white to-slate-50 border-slate-200'
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.25em] text-indigo-300 mb-4">{story.tag}</p>
                  <h3
                    className={`text-2xl sm:text-3xl font-display mb-4 ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {story.title}
                  </h3>
                  <p
                    className={`${isDark ? 'text-slate-300' : 'text-slate-600'} mb-6`}
                    style={{ fontFamily: 'var(--font-body)' }}
                  >
                    {story.description}
                  </p>
                  <p className="text-sm uppercase tracking-[0.25em] text-indigo-300">
                    {story.highlight}
                  </p>
                </div>

                <div className="relative rounded-[32px] overflow-hidden border border-white/10 shadow-2xl">
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent z-10" />
                  <img
                    src={story.image}
                    alt={story.title}
                    className="w-full h-full object-cover min-h-[240px] sm:min-h-[280px] md:min-h-[320px]"
                    loading="lazy"
                  />
                  <div className="absolute bottom-6 left-6 z-20 text-white space-y-1">
                    <p className="text-sm uppercase tracking-[0.2em]">Feature preview</p>
                    <p className="font-display text-lg">{story.caption}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
