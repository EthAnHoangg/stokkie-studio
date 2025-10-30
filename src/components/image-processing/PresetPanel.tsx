import React from 'react';
import type { ColorAdjustments, Preset } from '../../types';
import { MountainIcon, UserIcon, CircleHalfIcon, FilmIcon, ResetIcon } from '../common/icons';
import { DEFAULT_ADJUSTMENTS } from '../../constants';

const PRESETS: (Preset & { icon: React.FC<{className?: string}> })[] = [
    { name: 'Vibrant Landscape', icon: MountainIcon, adjustments: { brightness: 105, contrast: 120, saturation: 130, hue: 0 } },
    { name: 'Soft Portrait', icon: UserIcon, adjustments: { brightness: 102, contrast: 90, saturation: 95, hue: 0 } },
    { name: 'High Contrast B&W', icon: CircleHalfIcon, adjustments: { brightness: 100, contrast: 150, saturation: 0, hue: 0 } },
    { name: 'Vintage Film', icon: FilmIcon, adjustments: { brightness: 110, contrast: 90, saturation: 80, hue: -25 } },
];

interface PresetPanelProps {
    onApply: (adjustments: ColorAdjustments) => void;
    disabled: boolean;
    isDark: boolean;
}

export const PresetPanel: React.FC<PresetPanelProps> = ({ onApply, disabled, isDark }) => (
    <div className="w-full space-y-3">
        <h4 className={`text-sm font-medium mb-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Quick Presets</h4>
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {PRESETS.map(preset => (
                <button
                    key={preset.name}
                    onClick={() => onApply(preset.adjustments)}
                    disabled={disabled}
                    className={`flex flex-col items-center gap-2 p-4 rounded-lg transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed border group ${isDark ? 'bg-white/5 text-slate-300 border-slate-700/80 hover:bg-white/10 hover:border-slate-600' : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100 hover:border-slate-400'}`}
                >
                    <preset.icon className="w-6 h-6 group-hover:text-sky-400 transition-colors" />
                    <span className="text-xs text-center leading-tight">{preset.name}</span>
                </button>
            ))}
            <button
                onClick={() => onApply(DEFAULT_ADJUSTMENTS)}
                disabled={disabled}
                className={`flex flex-col items-center gap-2 p-4 rounded-lg transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed border group ${isDark ? 'bg-red-500/10 text-red-300 border-red-700/50 hover:bg-red-500/20 hover:border-red-600' : 'bg-red-50 text-red-600 border-red-300 hover:bg-red-100 hover:border-red-400'}`}
            >
                <ResetIcon className="w-6 h-6 group-hover:text-red-400 transition-colors" />
                <span className="text-xs text-center leading-tight">Reset</span>
            </button>
        </div>
    </div>
);
