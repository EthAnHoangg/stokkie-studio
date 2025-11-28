import React from 'react';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPurchase: (credits: number) => void;
  isDark?: boolean;
}

export const PricingModal: React.FC<PricingModalProps> = ({
  isOpen,
  onClose,
  onPurchase,
  isDark = false
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        className={`absolute inset-0 backdrop-blur-sm transition-all duration-300 ${isDark ? 'bg-slate-950/60' : 'bg-slate-900/20'
          }`}
        onClick={onClose}
      />

      <div className={`relative w-full max-w-5xl max-h-[90vh] flex flex-col transform overflow-hidden rounded-3xl border backdrop-blur-2xl shadow-2xl transition-all duration-300 ${isDark
        ? 'border-white/10 bg-slate-900/80'
        : 'border-white/40 bg-white/80'
        }`}>
        {/* Decorative background elements */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
          <div className={`absolute top-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full blur-[100px] transition-opacity duration-300 ${isDark ? 'bg-indigo-500/10' : 'bg-indigo-500/5'
            }`} />
          <div className={`absolute bottom-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full blur-[100px] transition-opacity duration-300 ${isDark ? 'bg-purple-500/10' : 'bg-purple-500/5'
            }`} />
        </div>

        {/* Scrollable Content Container */}
        <div className="overflow-y-auto custom-scrollbar flex-1">
          {/* Modal Header */}
          <div className={`relative z-20 px-6 py-6 sm:px-8 sm:py-8 border-b text-center shrink-0 transition-colors duration-300 ${isDark ? 'border-white/5' : 'border-slate-200/60'
            }`}>
            <button
              onClick={onClose}
              className={`absolute right-4 top-4 p-2 rounded-full transition-all z-10 ${isDark
                ? 'text-slate-400 hover:text-white hover:bg-white/5'
                : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100'
                }`}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <h2 className={`text-2xl sm:text-3xl font-bold mb-2 tracking-tight transition-colors duration-300 ${isDark ? 'text-white' : 'text-slate-900'
              }`}>
              Choose Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-purple-600">Creative Power</span>
            </h2>
            <p className={`text-base max-w-xl mx-auto transition-colors duration-300 ${isDark ? 'text-slate-400' : 'text-slate-500'
              }`}>
              Unlock the full potential of your stock photography workflow with our AI-powered tools.
            </p>
          </div>

          {/* Pricing Cards */}
          <div className="relative p-6 sm:p-8 grid md:grid-cols-3 gap-4 lg:gap-6">
            {/* Starter Plan */}
            <div className={`group relative border rounded-2xl p-5 sm:p-6 transition-all duration-300 flex flex-col ${isDark
              ? 'bg-slate-800/40 border-white/5 hover:bg-slate-800/60 hover:border-white/10'
              : 'bg-white/50 border-slate-200 hover:bg-white/80 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5'
              }`}>
              <div className="mb-4">
                <h3 className={`text-lg font-bold mb-1 transition-colors duration-300 ${isDark ? 'text-white' : 'text-slate-900'
                  }`}>Starter</h3>
                <p className={`text-xs transition-colors duration-300 ${isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}>Essential tools for hobbyists</p>
              </div>
              <div className="mb-6">
                <div className="flex items-baseline gap-1">
                  <span className={`text-3xl font-bold tracking-tight transition-colors duration-300 ${isDark ? 'text-white' : 'text-slate-900'
                    }`}>$9.99</span>
                  <span className={`font-medium text-sm transition-colors duration-300 ${isDark ? 'text-slate-500' : 'text-slate-400'
                    }`}>/mo</span>
                </div>
                <p className={`text-[10px] font-medium mt-1.5 inline-block px-2 py-0.5 rounded-md ${isDark
                  ? 'text-indigo-400 bg-indigo-500/10'
                  : 'text-indigo-600 bg-indigo-50'
                  }`}>100 credits included</p>
              </div>
              <ul className="space-y-3 mb-6 flex-1">
                {[
                  '100 AI generations',
                  'Basic image analysis',
                  'Standard support',
                  '1080p exports'
                ].map((feature, i) => (
                  <li key={i} className={`flex items-start gap-2.5 text-xs transition-colors duration-300 ${isDark ? 'text-slate-300' : 'text-slate-600'
                    }`}>
                    <div className={`mt-0.5 p-0.5 rounded-full transition-colors ${isDark
                      ? 'bg-slate-700/50 text-slate-400 group-hover:text-white'
                      : 'bg-slate-100 text-slate-400 group-hover:text-indigo-600'
                      }`}>
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    {feature}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => {
                  onPurchase(10);
                  onClose();
                }}
                className={`w-full py-3 font-semibold text-sm rounded-xl transition-all duration-300 border ${isDark
                  ? 'bg-slate-700/50 hover:bg-white text-white hover:text-slate-900 border-white/5 hover:border-white/20'
                  : 'bg-slate-50 hover:bg-slate-900 text-slate-900 hover:text-white border-slate-200 hover:border-slate-900'
                  }`}
              >
                Get Started
              </button>
            </div>

            {/* Professional Plan */}
            <div className={`group relative border rounded-2xl p-5 sm:p-6 shadow-2xl transition-all duration-300 scale-[1.02] z-10 flex flex-col ${isDark
              ? 'bg-slate-800/80 border-indigo-500/30 shadow-indigo-500/10 hover:shadow-indigo-500/20 hover:border-indigo-500/50'
              : 'bg-white border-indigo-100 shadow-indigo-500/10 hover:shadow-indigo-500/20 hover:border-indigo-200'
              }`}>
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20">
                <span className="px-3 py-0.5 bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-[10px] font-bold uppercase tracking-wider rounded-full shadow-lg shadow-indigo-500/25">
                  Most Popular
                </span>
              </div>
              <div className={`absolute inset-0 bg-gradient-to-b to-transparent rounded-2xl pointer-events-none ${isDark ? 'from-indigo-500/5' : 'from-indigo-50/50'
                }`} />

              <div className="mb-4 relative">
                <h3 className={`text-lg font-bold mb-1 transition-colors duration-300 ${isDark ? 'text-white' : 'text-slate-900'
                  }`}>Professional</h3>
                <p className={`text-xs transition-colors duration-300 ${isDark ? 'text-indigo-200/70' : 'text-indigo-600/70'
                  }`}>For serious content creators</p>
              </div>
              <div className="mb-6 relative">
                <div className="flex items-baseline gap-1">
                  <span className={`text-4xl font-bold tracking-tight transition-colors duration-300 ${isDark ? 'text-white' : 'text-slate-900'
                    }`}>$29.99</span>
                  <span className={`font-medium text-sm transition-colors duration-300 ${isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}>/mo</span>
                </div>
                <p className={`text-[10px] font-medium mt-1.5 inline-block px-2 py-0.5 rounded-md border ${isDark
                  ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                  : 'text-emerald-600 bg-emerald-50 border-emerald-200'
                  }`}>350 credits included</p>
              </div>
              <ul className="space-y-3 mb-6 flex-1 relative">
                {[
                  '500 AI generations',
                  'Advanced AI analysis',
                  'Priority support',
                  '4K exports',
                  'Batch processing'
                ].map((feature, i) => (
                  <li key={i} className={`flex items-start gap-2.5 text-xs font-medium transition-colors duration-300 ${isDark ? 'text-white' : 'text-slate-700'
                    }`}>
                    <div className="mt-0.5 p-0.5 rounded-full bg-indigo-500 text-white shadow-sm shadow-indigo-500/50">
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    {feature}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => {
                  onPurchase(35);
                  onClose();
                }}
                className="relative w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm rounded-xl transition-all duration-300 shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5"
              >
                Get Professional
              </button>
            </div>

            {/* Enterprise Plan */}
            <div className={`group relative border rounded-2xl p-5 sm:p-6 transition-all duration-300 flex flex-col ${isDark
              ? 'bg-slate-800/40 border-white/5 hover:bg-slate-800/60 hover:border-white/10'
              : 'bg-white/50 border-slate-200 hover:bg-white/80 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5'
              }`}>
              <div className="mb-4">
                <h3 className={`text-lg font-bold mb-1 transition-colors duration-300 ${isDark ? 'text-white' : 'text-slate-900'
                  }`}>Enterprise</h3>
                <p className={`text-xs transition-colors duration-300 ${isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}>For teams & agencies</p>
              </div>
              <div className="mb-6">
                <div className="flex items-baseline gap-1">
                  <span className={`text-3xl font-bold tracking-tight transition-colors duration-300 ${isDark ? 'text-white' : 'text-slate-900'
                    }`}>$99.99</span>
                  <span className={`font-medium text-sm transition-colors duration-300 ${isDark ? 'text-slate-500' : 'text-slate-400'
                    }`}>/mo</span>
                </div>
                <p className={`text-[10px] font-medium mt-1.5 inline-block px-2 py-0.5 rounded-md ${isDark
                  ? 'text-indigo-400 bg-indigo-500/10'
                  : 'text-indigo-600 bg-indigo-50'
                  }`}>1200 credits included</p>
              </div>
              <ul className="space-y-3 mb-6 flex-1">
                {[
                  'Unlimited generations',
                  'Enterprise AI features',
                  '24/7 dedicated support',
                  '8K+ exports',
                  'API access',
                  'Custom workflows'
                ].map((feature, i) => (
                  <li key={i} className={`flex items-start gap-2.5 text-xs transition-colors duration-300 ${isDark ? 'text-slate-300' : 'text-slate-600'
                    }`}>
                    <div className={`mt-0.5 p-0.5 rounded-full transition-colors ${isDark
                      ? 'bg-slate-700/50 text-slate-400 group-hover:text-white'
                      : 'bg-slate-100 text-slate-400 group-hover:text-indigo-600'
                      }`}>
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    {feature}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => {
                  onPurchase(120);
                  onClose();
                }}
                className={`w-full py-3 font-semibold text-sm rounded-xl transition-all duration-300 border ${isDark
                  ? 'bg-slate-700/50 hover:bg-white text-white hover:text-slate-900 border-white/5 hover:border-white/20'
                  : 'bg-slate-50 hover:bg-slate-900 text-slate-900 hover:text-white border-slate-200 hover:border-slate-900'
                  }`}
              >
                Contact Sales
              </button>
            </div>
          </div>

          {/* Footer Note */}
          <div className={`relative px-6 py-4 border-t text-center shrink-0 transition-colors duration-300 ${isDark
            ? 'border-white/5 bg-slate-900/50'
            : 'border-slate-200/60 bg-slate-50/50'
            }`}>
            <p className={`text-xs transition-colors duration-300 ${isDark ? 'text-slate-500' : 'text-slate-400'
              }`}>
              All plans include access to our AI-powered image analysis and generation tools.
              <span className={`mx-2 ${isDark ? 'text-slate-700' : 'text-slate-300'}`}>•</span>
              Cancel anytime.
              <span className={`mx-2 ${isDark ? 'text-slate-700' : 'text-slate-300'}`}>•</span>
              Secure payment processing.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
