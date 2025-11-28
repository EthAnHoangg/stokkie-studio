import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';

interface PricingTeaserProps {
  onGetStarted: () => void;
}

const tiers = [
  {
    name: 'Beta Access',
    price: 'Free',
    note: 'while in beta',
    features: [
      'Full canvas workflow',
      'AI-powered image analysis',
      'Metadata generation',
      'Image enhancement & variations',
      'All features unlocked',
    ],
    accentDark: 'from-indigo-500/40 via-purple-500/40 to-pink-500/40',
    accentLight: 'from-indigo-200/40 via-purple-200/40 to-pink-200/40',
  },
];

export const PricingTeaser: React.FC<PricingTeaserProps> = ({ onGetStarted }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <section id="pricing" className={`py-16 sm:py-20 md:py-28 px-4 ${isDark ? 'bg-slate-950' : 'bg-slate-50'}`}>
      <div className="max-w-5xl mx-auto space-y-16">
        <div className="text-center space-y-4">
          <p className={`text-xs uppercase tracking-[0.25em] ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>Beta Access</p>
          <h2
            className={`text-3xl md:text-5xl font-display ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            Free while in beta
          </h2>
          <p
            className={`${isDark ? 'text-slate-400' : 'text-slate-600'} max-w-2xl mx-auto`}
            style={{ fontFamily: 'var(--font-body)' }}
          >
            Try all features at no cost during the beta period. Help us build the best tool for stock photographers.
          </p>
        </div>

        <div className="max-w-lg mx-auto">
          {tiers.map((tier) => {
            const textColor = isDark ? 'text-white' : 'text-slate-900';
            const featureColor = isDark ? 'text-white/80' : 'text-slate-600';
            const accentGradient = isDark ? tier.accentDark : tier.accentLight;

            return (
              <div
                key={tier.name}
                className={`relative rounded-[32px] border p-6 sm:p-7 md:p-8 overflow-hidden ${
                  isDark ? 'bg-slate-900/70 border-slate-800/70' : 'bg-white border-slate-200'
                }`}
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${accentGradient} pointer-events-none`} />
                <div className="relative z-10 space-y-6">
                  <div>
                    <p className={`text-xs uppercase tracking-[0.25em] ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>{tier.name}</p>
                    <div className="flex items-baseline gap-2 mt-4">
                      <span className={`text-3xl sm:text-4xl font-display ${textColor}`}>{tier.price}</span>
                      <span className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-sm`}>{tier.note}</span>
                    </div>
                  </div>

                  <ul className={`space-y-3 text-sm ${featureColor}`}>
                    {tier.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <button
                    onClick={onGetStarted}
                    className="w-full inline-flex items-center justify-center px-6 py-4 min-h-[48px] rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white font-semibold shadow-lg hover:-translate-y-0.5 transition-transform"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Start using Stokkie
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-center text-sm text-slate-500">
          Have questions or feedback?{' '}
          <a href="#contact" className="underline decoration-dotted">
            Get in touch
          </a>
          .
        </p>
      </div>
    </section>
  );
};


