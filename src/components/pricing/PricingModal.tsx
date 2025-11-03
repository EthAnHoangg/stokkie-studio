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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div
        className="absolute inset-0"
        onClick={onClose}
      />
      <div className="relative bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-700 rounded-2xl shadow-2xl max-w-5xl w-full mx-4 overflow-hidden">
        {/* Modal Header */}
        <div className="px-8 py-6 border-b border-slate-700/50">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold text-white mb-2">Choose Your Plan</h2>
              <p className="text-slate-400">Select a plan that works best for you</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="p-8 grid md:grid-cols-3 gap-6">
          {/* Starter Plan */}
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 hover:border-indigo-500/50 transition-all">
            <div className="mb-4">
              <h3 className="text-xl font-bold text-white mb-2">Starter</h3>
              <p className="text-slate-400 text-sm">Perfect for trying out</p>
            </div>
            <div className="mb-6">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-white">$9.99</span>
                <span className="text-slate-400">/month</span>
              </div>
              <p className="text-sm text-slate-500 mt-2">or $100 credits</p>
            </div>
            <ul className="space-y-3 mb-6">
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                100 AI generations
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                Basic image analysis
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                Standard support
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                1080p exports
              </li>
            </ul>
            <button
              onClick={() => {
                onPurchase(10);
                onClose();
              }}
              className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-white font-semibold rounded-lg transition-colors"
            >
              Get Started
            </button>
          </div>

          {/* Professional Plan */}
          <div className="bg-gradient-to-br from-indigo-600/20 to-purple-600/20 border-2 border-indigo-500 rounded-xl p-6 relative">
            <div className="absolute top-4 right-4">
              <span className="px-3 py-1 bg-indigo-600 text-white text-xs font-bold rounded-full">POPULAR</span>
            </div>
            <div className="mb-4">
              <h3 className="text-xl font-bold text-white mb-2">Professional</h3>
              <p className="text-slate-400 text-sm">For serious creators</p>
            </div>
            <div className="mb-6">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-white">$29.99</span>
                <span className="text-slate-400">/month</span>
              </div>
              <p className="text-sm text-slate-500 mt-2">or $350 credits</p>
            </div>
            <ul className="space-y-3 mb-6">
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                500 AI generations
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                Advanced AI analysis
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                Priority support
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                4K exports
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                Batch processing
              </li>
            </ul>
            <button
              onClick={() => {
                onPurchase(35);
                onClose();
              }}
              className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold rounded-lg transition-colors shadow-lg"
            >
              Get Professional
            </button>
          </div>

          {/* Enterprise Plan */}
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 hover:border-indigo-500/50 transition-all">
            <div className="mb-4">
              <h3 className="text-xl font-bold text-white mb-2">Enterprise</h3>
              <p className="text-slate-400 text-sm">For teams & businesses</p>
            </div>
            <div className="mb-6">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-white">$99.99</span>
                <span className="text-slate-400">/month</span>
              </div>
              <p className="text-sm text-slate-500 mt-2">or $1200 credits</p>
            </div>
            <ul className="space-y-3 mb-6">
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                Unlimited generations
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                Enterprise AI features
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                24/7 dedicated support
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                8K+ exports
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                API access
              </li>
              <li className="flex items-start gap-2 text-sm text-slate-300">
                <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                Custom workflows
              </li>
            </ul>
            <button
              onClick={() => {
                onPurchase(120);
                onClose();
              }}
              className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-white font-semibold rounded-lg transition-colors"
            >
              Contact Sales
            </button>
          </div>
        </div>

        {/* Footer Note */}
        <div className="px-8 py-4 border-t border-slate-700/50 bg-slate-800/30">
          <p className="text-center text-sm text-slate-400">
            All plans include access to our AI-powered image analysis and generation tools. Cancel anytime.
          </p>
        </div>
      </div>
    </div>
  );
};
