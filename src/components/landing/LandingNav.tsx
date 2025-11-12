import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { getLandingComponentStyles } from '../../constants/design-system';
import { BrandLogoIcon } from '../common/icons';

interface LandingNavProps {
  onLaunchApp: () => void;
}

export const LandingNav: React.FC<LandingNavProps> = ({ onLaunchApp }) => {
  const { theme, toggleTheme } = useTheme();
  const styles = getLandingComponentStyles(theme);
  const isDark = theme === 'dark';

  return (
    <nav className={styles.nav.container}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center">
              <BrandLogoIcon className={`w-10 h-10 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
            </div>
            <span className={styles.nav.logo}>
              Stokkie
            </span>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className={styles.nav.link}>
              Features
            </a>
            <a href="#how-it-works" className={styles.nav.link}>
              How It Works
            </a>
            <a href="#pricing" className={styles.nav.link}>
              Pricing
            </a>
          </div>

          {/* Right side - Actions */}
          <div className="flex items-center gap-4">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`}
              aria-label="Toggle theme"
            >
              {isDark ? (
                <svg className="w-5 h-5 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              ) : (
                <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              )}
            </button>

            {/* Launch App Button */}
            <button
              onClick={onLaunchApp}
              className="px-6 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold rounded-lg transition-all duration-300 shadow-md hover:shadow-lg"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Launch App
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};
