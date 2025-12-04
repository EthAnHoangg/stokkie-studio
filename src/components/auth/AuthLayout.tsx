import React from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../contexts/ThemeContext';
import { BrandLogoIcon } from '../common/icons';

interface AuthLayoutProps {
    children: React.ReactNode;
    title: string;
    subtitle: string;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children, title, subtitle }) => {
    const { theme, toggleTheme } = useTheme();
    const isDark = theme === 'dark';

    return (
        <div className={`h-screen flex overflow-hidden ${isDark ? 'bg-slate-950' : 'bg-slate-50'}`}>
            {/* Left Side - Form */}
            <div className="w-full lg:w-1/2 h-full overflow-y-auto relative z-10">
                <div className="min-h-full flex flex-col justify-center p-6 sm:p-12 lg:p-16">
                    {/* Mobile Background Effects */}
                    <div className="absolute inset-0 lg:hidden pointer-events-none overflow-hidden">
                        <div className={`absolute top-[-20%] left-[-10%] w-[70%] h-[50%] rounded-full blur-[100px] opacity-20 animate-float ${isDark ? 'bg-indigo-600' : 'bg-indigo-400'
                            }`} />
                        <div className={`absolute bottom-[-20%] right-[-10%] w-[70%] h-[50%] rounded-full blur-[100px] opacity-20 animate-float ${isDark ? 'bg-purple-600' : 'bg-purple-400'
                            }`} style={{ animationDelay: '-3s' }} />
                    </div>

                    {/* Back Button */}
                    <div className="absolute top-6 left-6 z-50">
                        <Link
                            to="/"
                            className={`p-2.5 rounded-full transition-all duration-300 flex items-center gap-2 group ${isDark
                                    ? 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                                }`}
                        >
                            <svg className="w-5 h-5 transition-transform group-hover:-translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                            <span className="text-sm font-medium hidden sm:block">Back</span>
                        </Link>
                    </div>

                    {/* Theme Toggle */}
                    <div className="absolute top-6 right-6 z-50">
                        <button
                            onClick={toggleTheme}
                            className={`p-3 rounded-full transition-all duration-300 backdrop-blur-md border ${isDark
                                    ? 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/60'
                                    : 'bg-white/40 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-white/60'
                                }`}
                        >
                            {isDark ? (
                                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="12" cy="12" r="5" />
                                    <line x1="12" y1="1" x2="12" y2="3" />
                                    <line x1="12" y1="21" x2="12" y2="23" />
                                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                                    <line x1="1" y1="12" x2="3" y2="12" />
                                    <line x1="21" y1="12" x2="23" y2="12" />
                                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                                    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                                </svg>
                            ) : (
                                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                                </svg>
                            )}
                        </button>
                    </div>

                    <div className="w-full max-w-md mx-auto space-y-8 relative z-10">
                        {/* Header */}
                        <div className="text-center lg:text-left">
                            <Link to="/" className="inline-block group mb-8">
                                <div className="flex items-center gap-3">
                                    <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/20 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
                                        <BrandLogoIcon className="w-5 h-5 text-white" />
                                    </div>
                                    <span className={`text-xl font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                        Stokkie
                                    </span>
                                </div>
                            </Link>
                            <h1 className={`font-display text-3xl font-bold mb-3 tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                {title}
                            </h1>
                            <p className={`text-base ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                {subtitle}
                            </p>
                        </div>

                        {children}

                        {/* Footer Links */}
                        <div className={`pt-6 text-center lg:text-left text-xs ${isDark ? 'text-slate-600' : 'text-slate-400'}`}>
                            <a href="#" className="hover:underline mr-4">Privacy Policy</a>
                            <a href="#" className="hover:underline">Terms of Service</a>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Side - Visual */}
            <div className={`hidden lg:flex w-1/2 relative overflow-hidden items-center justify-center ${isDark ? 'bg-slate-950' : 'bg-indigo-50/50'
                }`}>
                {/* Abstract Background */}
                <div className={`absolute inset-0 bg-gradient-to-br ${isDark
                    ? 'from-slate-900 via-slate-950 to-black'
                    : 'from-white via-indigo-50/30 to-purple-50/30'
                    }`} />

                {/* Animated Gradient Mesh */}
                <div className="absolute inset-0 opacity-40">
                    <div className={`absolute top-0 left-0 w-full h-full animate-pulse ${isDark
                        ? 'bg-[radial-gradient(circle_at_50%_50%,rgba(79,70,229,0.15),transparent_50%)]'
                        : 'bg-[radial-gradient(circle_at_50%_50%,rgba(99,102,241,0.1),transparent_50%)]'
                        }`} style={{ animationDuration: '8s' }} />
                    <div className={`absolute top-1/2 left-1/2 w-[800px] h-[800px] -translate-x-1/2 -translate-y-1/2 animate-pulse ${isDark
                        ? 'bg-[radial-gradient(circle_at_50%_50%,rgba(147,51,234,0.15),transparent_50%)]'
                        : 'bg-[radial-gradient(circle_at_50%_50%,rgba(168,85,247,0.1),transparent_50%)]'
                        }`} style={{ animationDuration: '12s', animationDelay: '2s' }} />
                </div>

                {/* Glassmorphic Abstract Shape */}
                <div className="relative z-10 w-[500px] h-[500px]">
                    <div className={`absolute inset-0 backdrop-blur-3xl rounded-full border shadow-2xl animate-float ${isDark
                        ? 'bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border-white/5 shadow-indigo-500/10'
                        : 'bg-gradient-to-br from-indigo-500/5 to-purple-500/5 border-indigo-200/20 shadow-indigo-500/5'
                        }`} />
                    <div className={`absolute inset-10 backdrop-blur-2xl rounded-full border animate-float ${isDark
                        ? 'bg-gradient-to-tl from-indigo-500/5 to-purple-500/5 border-white/5'
                        : 'bg-gradient-to-tl from-indigo-500/5 to-purple-500/5 border-indigo-200/20'
                        }`} style={{ animationDelay: '-2s' }} />
                    <div className={`absolute inset-24 backdrop-blur-xl rounded-full border animate-float ${isDark
                        ? 'bg-gradient-to-br from-indigo-500/5 to-purple-500/5 border-white/5'
                        : 'bg-gradient-to-br from-indigo-500/5 to-purple-500/5 border-indigo-200/20'
                        }`} style={{ animationDelay: '-4s' }} />
                </div>

                {/* Content Overlay */}
                <div className="absolute bottom-24 left-12 right-12 z-20">
                    <h2 className={`text-4xl font-display font-bold mb-4 leading-tight ${isDark ? 'text-white' : 'text-slate-900'
                        }`}>
                        Organize. Analyze. <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-purple-500">
                            Monetize.
                        </span>
                    </h2>
                    <p className={`text-lg max-w-md ${isDark ? 'text-slate-400' : 'text-slate-600'
                        }`}>
                        The AI-powered toolkit designed for modern stock photographers.
                    </p>
                </div>
            </div>
        </div>
    );
};
