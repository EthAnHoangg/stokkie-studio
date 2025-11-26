/**
 * Stokkie Design System
 * Centralized design tokens for consistent UI/UX
 */

export type Theme = 'light' | 'dark';

export const colors = {
  // Primary brand colors (same for both themes)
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

  // Accent colors (same for both themes)
  accent: {
    cyan: 'rgb(34, 211, 238)',
    purple: 'rgb(168, 85, 247)',
    green: 'rgb(34, 197, 94)',
    orange: 'rgb(251, 146, 60)',
    pink: 'rgb(236, 72, 153)',
  },

  // Status colors (same for both themes)
  status: {
    success: 'rgb(34, 197, 94)',
    warning: 'rgb(234, 179, 8)',
    error: 'rgb(239, 68, 68)',
    info: 'rgb(59, 130, 246)',
  },
};

// Theme-specific color palettes
export const themeColors = {
  dark: {
    bg: {
      primary: 'rgb(15, 23, 42)',      // slate-950
      secondary: 'rgb(30, 41, 59)',    // slate-900
      tertiary: 'rgb(51, 65, 85)',     // slate-800
      elevated: 'rgb(71, 85, 105)',    // slate-700
    },
    text: {
      primary: 'rgb(248, 250, 252)',   // slate-50
      secondary: 'rgb(226, 232, 240)', // slate-300
      tertiary: 'rgb(148, 163, 184)',  // slate-500
      disabled: 'rgb(100, 116, 139)',  // slate-600
    },
    border: {
      primary: 'rgb(71, 85, 105)',     // slate-700
      secondary: 'rgb(100, 116, 139)', // slate-600
    },
  },
  light: {
    bg: {
      primary: 'rgb(248, 250, 252)',   // slate-50
      secondary: 'rgb(241, 245, 249)', // slate-100
      tertiary: 'rgb(255, 255, 255)',  // white
      elevated: 'rgb(255, 255, 255)',  // white
    },
    text: {
      primary: 'rgb(15, 23, 42)',      // slate-950
      secondary: 'rgb(51, 65, 85)',    // slate-800
      tertiary: 'rgb(100, 116, 139)',  // slate-600
      disabled: 'rgb(148, 163, 184)',  // slate-500
    },
    border: {
      primary: 'rgb(226, 232, 240)',   // slate-300
      secondary: 'rgb(203, 213, 225)', // slate-400
    },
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
  dark: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
    '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
    glow: '0 0 20px rgba(99, 102, 241, 0.3)',
    'glow-strong': '0 0 30px rgba(99, 102, 241, 0.5)',
  },
  light: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.15)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
    '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.3)',
    glow: '0 0 20px rgba(99, 102, 241, 0.25)',
    'glow-strong': '0 0 30px rgba(99, 102, 241, 0.4)',
  },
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

// Theme-aware helper functions
export const getThemeColors = (theme: Theme) => themeColors[theme];
export const getThemeShadows = (theme: Theme) => shadows[theme];

// Component-specific theme-aware styles
export const getComponentStyles = (theme: Theme) => {
  const isDark = theme === 'dark';

  return {
    card: {
      base: isDark
        ? 'bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-xl'
        : 'bg-white/70 backdrop-blur-sm border border-slate-300/60 rounded-xl',
      hover: isDark
        ? 'hover:border-slate-600/50 hover:shadow-lg transition-all duration-200'
        : 'hover:border-slate-400/60 hover:shadow-xl transition-all duration-200',
    },
    button: {
      primary: 'bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg px-4 py-2 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed',
      secondary: isDark
        ? 'bg-slate-700/50 hover:bg-slate-600/50 text-slate-200 font-medium rounded-lg px-4 py-2 transition-all duration-200 border border-slate-600/50 disabled:opacity-50 disabled:cursor-not-allowed'
        : 'bg-slate-100 hover:bg-slate-200 text-slate-900 font-medium rounded-lg px-4 py-2 transition-all duration-200 border border-slate-300 disabled:opacity-50 disabled:cursor-not-allowed',
      ghost: isDark
        ? 'bg-transparent hover:bg-white/5 text-slate-300 hover:text-white font-medium rounded-lg px-4 py-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed'
        : 'bg-transparent hover:bg-slate-100 text-slate-700 hover:text-slate-900 font-medium rounded-lg px-4 py-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
      danger: 'bg-red-600/80 hover:bg-red-600 text-white font-medium rounded-lg px-4 py-2 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed',
    },
    input: {
      base: isDark
        ? 'bg-slate-900/50 border border-slate-700/50 rounded-lg px-4 py-2 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all'
        : 'bg-white border border-slate-300 rounded-lg px-4 py-2 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all',
    },
    badge: {
      base: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
      success: isDark
        ? 'bg-green-500/10 text-green-400 border border-green-500/20'
        : 'bg-green-50 text-green-700 border border-green-200',
      warning: isDark
        ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
        : 'bg-yellow-50 text-yellow-700 border border-yellow-200',
      error: isDark
        ? 'bg-red-500/10 text-red-400 border border-red-500/20'
        : 'bg-red-50 text-red-700 border border-red-200',
      info: isDark
        ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
        : 'bg-blue-50 text-blue-700 border border-blue-200',
      neutral: isDark
        ? 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
        : 'bg-slate-50 text-slate-700 border border-slate-200',
    },
  };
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

// ============================================================================
// EXTENDED DESIGN TOKENS - Canvas, Gradients, Component Colors
// ============================================================================

// Canvas Render Colors Interface
export interface CanvasRenderColors {
  background: string;
  grid: string;
  connection: string;
  connectionActive: string;
  nodeBackground: string;
  nodeBackgroundHover: string;
  nodeBackgroundSelected: string;
  nodeBorder: string;
  nodeBorderHover: string;
  nodeBorderSelected: string;
  nodeShadowLight: string;
  nodeShadowDark: string;
  nodeHeaderBackground: string;
  nodeHeaderText: string;
  nodePlaceholder: string;
  nodePlaceholderText: string;
  processingOverlay: string;
  processingText: string;
  inputPort: string;
  inputPortBorder: string;
  outputPort: string;
  outputPortBorder: string;
  addButton: string;
  addButtonIcon: string;
  selection: string;
  selectionFill: string;
}

// Canvas color configurations - Modern minimal design
const canvasRenderColorsConfig = {
  dark: {
    background: '#0f172a',
    grid: '#1e293b',
    connection: '#6366f1', // Softer indigo
    connectionActive: '#818cf8',
    // Elevated card design with subtle depth - Premium Glassmorphism
    nodeBackground: 'rgba(15, 23, 42, 0.85)', // Deep slate, high opacity
    nodeBackgroundHover: 'rgba(30, 41, 59, 0.9)',
    nodeBackgroundSelected: 'rgba(30, 41, 59, 0.95)',
    // Refined borders with better contrast
    nodeBorder: 'rgba(99, 102, 241, 0.2)', // Subtle indigo tint
    nodeBorderHover: 'rgba(99, 102, 241, 0.4)',
    nodeBorderSelected: '#6366f1',
    nodeShadowLight: 'rgba(255, 255, 255, 0.03)',
    nodeShadowDark: 'rgba(0, 0, 0, 0.6)', // Deeper shadow
    // Modern header with gradient feel
    nodeHeaderBackground: 'rgba(30, 41, 59, 0.9)', // Darker header
    nodeHeaderText: '#f1f5f9',
    nodePlaceholder: 'rgba(15, 23, 42, 0.5)',
    nodePlaceholderText: '#64748b',
    processingOverlay: 'rgba(15, 23, 42, 0.85)',
    processingText: '#818cf8',
    // Vibrant but professional port colors
    inputPort: '#6366f1',
    inputPortBorder: '#4f46e5',
    outputPort: '#10b981',
    outputPortBorder: '#059669',
    addButton: '#6366f1',
    addButtonIcon: '#ffffff',
    selection: '#6366f1',
    selectionFill: 'rgba(99, 102, 241, 0.12)',
  },
  light: {
    background: '#f1f5f9',
    grid: '#e2e8f0',
    connection: '#6366f1', // Modern indigo
    connectionActive: '#818cf8',
    // Crisp white cards with subtle elevation
    nodeBackground: 'rgba(255, 255, 255, 0.9)',
    nodeBackgroundHover: '#ffffff',
    nodeBackgroundSelected: '#ffffff',
    // Clean borders with good definition
    nodeBorder: 'rgba(226, 232, 240, 0.8)',
    nodeBorderHover: 'rgba(99, 102, 241, 0.4)',
    nodeBorderSelected: '#6366f1',
    nodeShadowLight: 'rgba(255, 255, 255, 1)',
    nodeShadowDark: 'rgba(0, 0, 0, 0.08)',
    // Subtle header separation with modern feel
    nodeHeaderBackground: 'rgba(241, 245, 249, 0.8)',
    nodeHeaderText: '#1e293b',
    nodePlaceholder: '#f8fafc',
    nodePlaceholderText: '#64748b',
    processingOverlay: 'rgba(255, 255, 255, 0.96)',
    processingText: '#6366f1',
    // Consistent modern port colors
    inputPort: '#6366f1',
    inputPortBorder: '#4f46e5',
    outputPort: '#10b981',
    outputPortBorder: '#059669',
    addButton: '#6366f1',
    addButtonIcon: '#ffffff',
    selection: '#6366f1',
    selectionFill: 'rgba(99, 102, 241, 0.1)',
  },
} as const;

// Gradient variants
export type GradientVariant = 'indigo-purple' | 'purple-pink' | 'emerald-teal' | 'orange-red';

const gradientConfig = {
  light: {
    // Softer, more subtle gradients for light theme with reduced intensity
    'indigo-purple': 'from-indigo-400 via-purple-400 to-purple-500',
    'purple-pink': 'from-purple-400 via-fuchsia-400 to-pink-400',
    'emerald-teal': 'from-emerald-400 via-teal-400 to-cyan-500',
    'orange-red': 'from-orange-400 via-red-400 to-rose-500',
  },
  dark: {
    'indigo-purple': 'from-indigo-500 to-purple-500',
    'purple-pink': 'from-purple-500 to-pink-500',
    'emerald-teal': 'from-emerald-500 to-teal-500',
    'orange-red': 'from-orange-500 to-red-500',
  },
} as const;

const gradientHoverConfig = {
  light: {
    // Slightly deeper on hover for better interaction feedback while maintaining subtlety
    'indigo-purple': 'hover:from-indigo-500 hover:via-purple-500 hover:to-purple-600',
    'purple-pink': 'hover:from-purple-500 hover:via-fuchsia-500 hover:to-pink-500',
    'emerald-teal': 'hover:from-emerald-500 hover:via-teal-500 hover:to-cyan-600',
    'orange-red': 'hover:from-orange-500 hover:via-red-500 hover:to-rose-600',
  },
  dark: {
    'indigo-purple': 'hover:from-indigo-600 hover:to-purple-600',
    'purple-pink': 'hover:from-purple-600 hover:to-pink-600',
    'emerald-teal': 'hover:from-emerald-600 hover:to-teal-600',
    'orange-red': 'hover:from-orange-600 hover:to-red-600',
  },
} as const;

// Color variants for components
export type ColorVariant = 'default' | 'indigo' | 'purple' | 'emerald' | 'red' | 'sky' | 'amber' | 'slate';

// Status types
export type StatusType = 'processing' | 'error' | 'ready';

// Mask colors for image processing
export const maskColors = {
  overlay: 'rgba(14, 165, 233, 0.5)',
  strokeColor: 'rgba(14, 165, 233, 0.8)',
} as const;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Get canvas rendering colors based on theme
 */
export function getCanvasRenderColors(isDark: boolean): CanvasRenderColors {
  return isDark ? canvasRenderColorsConfig.dark : canvasRenderColorsConfig.light;
}

/**
 * Get gradient classes for a specific variant and theme
 */
export function getGradientClass(theme: Theme, variant: GradientVariant): string {
  return `${gradientConfig[theme][variant]} ${gradientHoverConfig[theme][variant]}`;
}

/**
 * Get color classes for component text/icons
 */
export function getColorClasses(theme: Theme) {
  const isDark = theme === 'dark';
  return {
    default: isDark ? 'text-slate-100' : 'text-slate-900',
    indigo: 'text-indigo-400',
    purple: 'text-purple-400',
    emerald: 'text-emerald-400',
    red: 'text-red-400',
    sky: 'text-sky-400',
    amber: 'text-amber-400',
    slate: 'text-slate-400',
  };
}

/**
 * Get icon background classes
 */
export function getIconBgClasses(theme: Theme) {
  const isDark = theme === 'dark';
  return {
    default: isDark ? 'bg-slate-700/50' : 'bg-slate-100',
    indigo: isDark ? 'bg-indigo-500/20' : 'bg-indigo-100',
    purple: isDark ? 'bg-purple-500/20' : 'bg-purple-100',
    emerald: isDark ? 'bg-emerald-500/20' : 'bg-emerald-100',
    red: isDark ? 'bg-red-500/20' : 'bg-red-100',
    sky: isDark ? 'bg-sky-500/20' : 'bg-sky-100',
    amber: isDark ? 'bg-amber-500/20' : 'bg-amber-100',
    slate: isDark ? 'bg-slate-500/20' : 'bg-slate-100',
  };
}

/**
 * Get progress bar gradient based on color variant
 */
export function getProgressGradient(theme: Theme, variant: ColorVariant): string {
  if (variant === 'indigo') return 'from-indigo-600 to-purple-600';
  if (variant === 'emerald') return 'from-emerald-600 to-teal-600';
  if (variant === 'purple') return 'from-purple-600 to-pink-600';
  if (variant === 'red') return 'from-red-600 to-rose-600';
  if (variant === 'sky') return 'from-sky-600 to-cyan-600';
  if (variant === 'amber') return 'from-amber-600 to-orange-600';
  if (variant === 'slate') return 'from-slate-600 to-slate-700';
  return 'from-slate-600 to-slate-700';
}

/**
 * Get status color based on status type and theme
 */
export function getStatusColor(theme: Theme, status: StatusType): string {
  const isDark = theme === 'dark';
  if (status === 'processing') return isDark ? '#60a5fa' : '#2563eb';
  if (status === 'error') return isDark ? '#f87171' : '#dc2626';
  return isDark ? '#34d399' : '#059669'; // ready/success
}

/**
 * Get snap guide color for canvas
 */
export function getSnapGuideColor(isDark: boolean): string {
  return isDark ? '#3b82f6' : '#2563eb';
}

/**
 * Get button hover state color
 */
export function getButtonHoverColor(isDark: boolean): string {
  return isDark ? '#6366f1' : '#6366f1';
}

/**
 * Get port stroke colors for canvas nodes
 */
export function getPortStrokeColor(isDark: boolean): string {
  return isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.8)';
}

// ============================================================================
// LANDING PAGE DESIGN TOKENS
// ============================================================================

/**
 * Landing page typography scale
 * Bold & Creative style with Space Grotesk
 */
export const landingTypography = {
  fontFamily: {
    display: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    body: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  fontSize: {
    hero: ['3.5rem', { lineHeight: '1.1' }],      // 56px - Hero headline
    display: ['3rem', { lineHeight: '1.15' }],     // 48px - Section headlines
    h1: ['2.5rem', { lineHeight: '1.2' }],        // 40px
    h2: ['2rem', { lineHeight: '1.25' }],         // 32px
    h3: ['1.5rem', { lineHeight: '1.3' }],        // 24px
    body: ['1.125rem', { lineHeight: '1.75' }],   // 18px - Landing body text
    caption: ['0.875rem', { lineHeight: '1.5' }], // 14px
  },
};

/**
 * Landing page gradients
 */
export const landingGradients = {
  primary: 'linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #ec4899 100%)',
  primaryHover: 'linear-gradient(135deg, #4f46e5 0%, #9333ea 50%, #db2777 100%)',
  background: 'linear-gradient(135deg, #0a0e1a 0%, #1e1b4b 50%, #0a0e1a 100%)',
  text: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
  glow: 'radial-gradient(circle at 50% 50%, rgba(99, 102, 241, 0.15) 0%, transparent 70%)',
};

/**
 * Landing page component styles
 */
export const getLandingComponentStyles = (theme: Theme) => {
  const isDark = theme === 'dark';

  return {
    hero: {
      container: isDark
        ? 'min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950'
        : 'min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50 to-slate-50',
      headline: 'font-display font-bold text-transparent bg-clip-text animate-gradient',
      subheadline: isDark
        ? 'font-body text-slate-300 text-lg md:text-xl'
        : 'font-body text-slate-600 text-lg md:text-xl',
    },
    featureCard: {
      base: isDark
        ? 'bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-8 hover:border-indigo-500/50 transition-all duration-300 group'
        : 'bg-white/80 backdrop-blur-xl border border-slate-200 rounded-2xl p-8 hover:border-indigo-400 hover:shadow-2xl transition-all duration-300 group',
      icon: 'w-14 h-14 rounded-xl flex items-center justify-center mb-6 transition-transform group-hover:scale-110 duration-300',
      title: isDark
        ? 'font-display text-2xl font-bold text-slate-100 mb-3'
        : 'font-display text-2xl font-bold text-slate-900 mb-3',
      description: isDark
        ? 'font-body text-slate-400 leading-relaxed'
        : 'font-body text-slate-600 leading-relaxed',
    },
    cta: {
      primary: isDark
        ? 'inline-flex items-center px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-display font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1'
        : 'inline-flex items-center px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-display font-semibold rounded-xl shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1',
      secondary: isDark
        ? 'inline-flex items-center px-8 py-4 bg-slate-800/50 hover:bg-slate-700/50 text-slate-200 font-display font-semibold rounded-xl border border-slate-700 hover:border-slate-600 transition-all duration-300'
        : 'inline-flex items-center px-8 py-4 bg-white hover:bg-slate-50 text-slate-900 font-display font-semibold rounded-xl border-2 border-slate-200 hover:border-indigo-400 transition-all duration-300',
    },
    nav: {
      container: isDark
        ? 'fixed top-0 left-0 right-0 z-50 bg-slate-950/80 backdrop-blur-lg border-b border-slate-800/50'
        : 'fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-lg border-b border-slate-200',
      link: isDark
        ? 'text-slate-300 hover:text-white font-medium transition-colors duration-200'
        : 'text-slate-600 hover:text-slate-900 font-medium transition-colors duration-200',
      logo: 'font-display font-bold text-2xl bg-gradient-to-r from-indigo-500 to-purple-500 text-transparent bg-clip-text',
    },
  };
};

/**
 * Get feature icon gradient based on index
 */
export function getFeatureGradient(index: number): string {
  const gradients = [
    'from-indigo-500 to-purple-500',
    'from-purple-500 to-pink-500',
    'from-cyan-500 to-blue-500',
    'from-orange-500 to-red-500',
  ];
  return `bg-gradient-to-br ${gradients[index % gradients.length]}`;
}

// ============================================================================
// Z-INDEX SCALE
// ============================================================================

/**
 * Centralized z-index scale for consistent stacking context
 * Use these values across the application to maintain proper layering
 */
export const zIndex = {
  base: 0,              // Default layer
  dropdown: 10,         // Dropdown menus, popovers
  overlay: 20,          // Backdrop overlays
  toolbar: 30,          // Floating toolbars, tooltips
  sidebar: 40,          // Fixed sidebars
  panel: 50,            // Side panels, drawers
  modal: 60,            // Modal dialogs
  toast: 70,            // Toast notifications
  tooltip: 80,          // Tooltips (should be above most UI)
  modalOverlay: 100,    // Top-level modal overlays (confirmation dialogs)
} as const;

export type ZIndex = typeof zIndex[keyof typeof zIndex];

// ============================================================================
// WORKSPACE UI DESIGN TOKENS
// ============================================================================

/**
 * Icon sizing scale for consistent icon usage
 */
export const iconSizes = {
  sm: 'w-4 h-4',    // 16px - button icons, inline icons
  md: 'w-6 h-6',    // 24px - card headers, navigation
  lg: 'w-10 h-10',  // 40px - empty states, placeholders
} as const;

/**
 * Badge sizing scale
 */
export const badgeSizes = {
  score: 'w-8 h-8',   // Commercial score badges
  status: 'w-6 h-6',  // Status icons (complete, error)
} as const;

/**
 * Standardized component padding scale
 * Replaces arbitrary p-8 usage with systematic scale
 */
export const componentPadding = {
  tight: 'p-3',    // 12px - small components
  normal: 'p-4',   // 16px - medium components
  loose: 'p-6',    // 24px - large sections
} as const;

/**
 * Responsive grid patterns for common layouts
 */
export const gridPatterns = {
  gallery: 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6',
  workflow: 'grid md:grid-cols-2 gap-4',
} as const;

/**
 * Modern flat button styles (no gradients)
 * Provides consistent button appearance across the application
 */
export const modernButtons = {
  primary: 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 active:scale-[0.98] text-white font-semibold px-4 py-2.5 rounded-xl transition-all duration-150 disabled:bg-slate-400 disabled:cursor-not-allowed disabled:text-slate-600',
  secondary: (isDark: boolean) => isDark
    ? 'bg-slate-800/50 hover:bg-slate-700 active:bg-slate-600 text-slate-200 font-semibold px-4 py-2.5 rounded-xl border border-slate-700 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed'
    : 'bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 font-semibold px-4 py-2.5 rounded-xl border border-slate-300 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed',
  danger: 'bg-red-600 hover:bg-red-700 active:bg-red-800 active:scale-[0.98] text-white font-semibold px-4 py-2.5 rounded-xl transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed',
} as const;

/**
 * Commercial score color mapping
 * Unified color system for image analysis scores
 */
export const scoreColors = {
  high: 'emerald-500',    // 4-5 stars - high commercial potential
  medium: 'indigo-500',   // 3 stars - moderate potential
  low: 'amber-500',       // 1-2 stars - needs improvement
  error: 'red-500',       // Analysis error
} as const;

/**
 * Get score color class based on numeric value
 */
export function getScoreColor(score: number): string {
  if (score >= 4) return scoreColors.high;
  if (score >= 3) return scoreColors.medium;
  return scoreColors.low;
}
