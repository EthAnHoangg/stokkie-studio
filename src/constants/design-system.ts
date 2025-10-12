/**
 * VisionCraft AI Design System
 * Centralized design tokens for consistent UI/UX
 */

export const colors = {
  // Primary brand colors
  primary: {
    50: 'rgb(238, 242, 255)',
    100: 'rgb(224, 231, 255)',
    200: 'rgb(199, 210, 254)',
    300: 'rgb(165, 180, 252)',
    400: 'rgb(129, 140, 248)',
    500: 'rgb(99, 102, 241)',  // Main brand color
    600: 'rgb(79, 70, 229)',
    700: 'rgb(67, 56, 202)',
    800: 'rgb(55, 48, 163)',
    900: 'rgb(49, 46, 129)',
  },
  
  // Accent colors
  accent: {
    cyan: 'rgb(34, 211, 238)',
    purple: 'rgb(168, 85, 247)',
    green: 'rgb(34, 197, 94)',
    orange: 'rgb(251, 146, 60)',
    pink: 'rgb(236, 72, 153)',
  },
  
  // Status colors
  status: {
    success: 'rgb(34, 197, 94)',
    warning: 'rgb(234, 179, 8)',
    error: 'rgb(239, 68, 68)',
    info: 'rgb(59, 130, 246)',
  },
  
  // Neutral colors
  neutral: {
    950: 'rgb(15, 23, 42)',    // Darkest background
    900: 'rgb(30, 41, 59)',    // Dark background
    800: 'rgb(51, 65, 85)',    // Card background
    700: 'rgb(71, 85, 105)',   // Border
    600: 'rgb(100, 116, 139)',  // Disabled text
    500: 'rgb(148, 163, 184)',  // Secondary text
    400: 'rgb(203, 213, 225)',  // Primary text
    300: 'rgb(226, 232, 240)',  // Bright text
    200: 'rgb(241, 245, 249)',  // Brightest
  },
};

export const spacing = {
  xs: '0.5rem',   // 8px
  sm: '0.75rem',  // 12px
  md: '1rem',     // 16px
  lg: '1.5rem',   // 24px
  xl: '2rem',     // 32px
  '2xl': '3rem',  // 48px
  '3xl': '4rem',  // 64px
};

export const borderRadius = {
  sm: '0.375rem',  // 6px
  md: '0.5rem',    // 8px
  lg: '0.75rem',   // 12px
  xl: '1rem',      // 16px
  '2xl': '1.5rem', // 24px
  full: '9999px',
};

export const shadows = {
  sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
  md: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
  lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
  xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
  '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
  glow: '0 0 20px rgba(99, 102, 241, 0.3)',
  'glow-strong': '0 0 30px rgba(99, 102, 241, 0.5)',
};

export const typography = {
  fontFamily: {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    mono: '"SF Mono", "Monaco", "Inconsolata", "Fira Code", "Droid Sans Mono", monospace',
  },
  fontSize: {
    xs: ['0.75rem', { lineHeight: '1rem' }],      // 12px
    sm: ['0.875rem', { lineHeight: '1.25rem' }],  // 14px
    base: ['1rem', { lineHeight: '1.5rem' }],     // 16px
    lg: ['1.125rem', { lineHeight: '1.75rem' }],  // 18px
    xl: ['1.25rem', { lineHeight: '1.75rem' }],   // 20px
    '2xl': ['1.5rem', { lineHeight: '2rem' }],    // 24px
    '3xl': ['1.875rem', { lineHeight: '2.25rem' }], // 30px
    '4xl': ['2.25rem', { lineHeight: '2.5rem' }], // 36px
  },
  fontWeight: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
};

export const animation = {
  transition: {
    fast: '150ms cubic-bezier(0.4, 0, 0.2, 1)',
    base: '250ms cubic-bezier(0.4, 0, 0.2, 1)',
    slow: '350ms cubic-bezier(0.4, 0, 0.2, 1)',
  },
};

// Component-specific styles
export const components = {
  card: {
    base: `bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-xl`,
    hover: `hover:border-slate-600/50 hover:shadow-lg transition-all duration-200`,
  },
  button: {
    primary: `bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg px-4 py-2 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed`,
    secondary: `bg-slate-700/50 hover:bg-slate-600/50 text-slate-200 font-medium rounded-lg px-4 py-2 transition-all duration-200 border border-slate-600/50 disabled:opacity-50 disabled:cursor-not-allowed`,
    ghost: `bg-transparent hover:bg-white/5 text-slate-300 hover:text-white font-medium rounded-lg px-4 py-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed`,
    danger: `bg-red-600/80 hover:bg-red-600 text-white font-medium rounded-lg px-4 py-2 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed`,
  },
  input: {
    base: `bg-slate-900/50 border border-slate-700/50 rounded-lg px-4 py-2 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all`,
  },
  badge: {
    base: `inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium`,
    success: `bg-green-500/10 text-green-400 border border-green-500/20`,
    warning: `bg-yellow-500/10 text-yellow-400 border border-yellow-500/20`,
    error: `bg-red-500/10 text-red-400 border border-red-500/20`,
    info: `bg-blue-500/10 text-blue-400 border border-blue-500/20`,
    neutral: `bg-slate-500/10 text-slate-400 border border-slate-500/20`,
  },
};

export const layout = {
  maxWidth: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1536px',
    full: '100%',
  },
  container: `w-full mx-auto px-4 sm:px-6 lg:px-8`,
};
