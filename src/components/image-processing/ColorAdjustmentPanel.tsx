import React from 'react';
import type { ColorAdjustments } from '../../types';
import { SunIcon, ContrastIcon, DropletIcon, PaletteIcon } from '../common/icons';

interface ColorAdjustmentPanelProps {
    adjustments: ColorAdjustments;
    onAdjustmentChange: (field: keyof ColorAdjustments, value: number) => void;
    disabled: boolean;
    isDark: boolean;
}

export const ColorAdjustmentPanel: React.FC<ColorAdjustmentPanelProps> = ({
    adjustments,
    onAdjustmentChange,
    disabled,
    isDark
}) => {
    const sliders = [
        { name: 'Brightness', field: 'brightness', icon: SunIcon, min: 0, max: 200, value: adjustments.brightness },
        { name: 'Contrast', field: 'contrast', icon: ContrastIcon, min: 0, max: 200, value: adjustments.contrast },
        { name: 'Saturation', field: 'saturation', icon: DropletIcon, min: 0, max: 200, value: adjustments.saturation },
        { name: 'Hue', field: 'hue', icon: PaletteIcon, min: -180, max: 180, value: adjustments.hue },
    ] as const;

    return (
        <div className="w-full space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12 gap-y-5">
                {sliders.map(slider => (
                    <div key={slider.field} className="space-y-3">
                        <div className="flex items-center gap-3">
                            <slider.icon className={`w-5 h-5 flex-shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
                            <label htmlFor={slider.field} className={`text-sm font-medium flex-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{slider.name}</label>
                            <span className={`text-sm font-mono w-16 text-center px-3 py-1 rounded-md border ${isDark ? 'text-slate-300 bg-black/30 border-slate-600' : 'text-slate-700 bg-slate-100 border-slate-300'}`}>{slider.value}</span>
                        </div>
                        <input
                            id={slider.field}
                            type="range"
                            min={slider.min}
                            max={slider.max}
                            value={slider.value}
                            disabled={disabled}
                            onChange={(e) => onAdjustmentChange(slider.field, e.target.valueAsNumber)}
                            className={`w-full h-2 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:-mt-[6px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sky-400 [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:hover:bg-sky-300 [&::-webkit-slider-thumb]:transition-colors [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-sky-400 [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:shadow-lg [&::-moz-range-thumb]:hover:bg-sky-300 [&::-moz-range-thumb]:transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${isDark ? 'bg-white/10 [&::-webkit-slider-thumb]:ring-2 [&::-webkit-slider-thumb]:ring-slate-900/50' : 'bg-slate-200 [&::-webkit-slider-thumb]:ring-2 [&::-webkit-slider-thumb]:ring-slate-300'}`}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
};
