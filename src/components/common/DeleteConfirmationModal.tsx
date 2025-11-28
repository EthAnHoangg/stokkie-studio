import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { WarningIcon } from './icons';

interface DeleteConfirmationModalProps {
    isOpen: boolean;
    projectName: string;
    onClose: () => void;
    onConfirm: () => void;
    isDark: boolean;
}

export const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
    isOpen,
    projectName,
    onClose,
    onConfirm,
    isDark
}) => {
    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className={`absolute inset-0 backdrop-blur-sm transition-opacity duration-300 ${isDark ? 'bg-slate-950/60' : 'bg-slate-900/20'
                    }`}
                onClick={onClose}
            />

            {/* Modal */}
            <div className={`relative w-full max-w-md transform overflow-hidden rounded-2xl border shadow-2xl transition-all duration-300 scale-100 ${isDark
                ? 'bg-slate-900/95 border-white/10 shadow-black/50'
                : 'bg-white/95 border-white/40 shadow-slate-200/50'
                }`}>
                <div className="p-6">
                    <div className="flex items-center gap-4 mb-6">
                        <div className={`p-3 rounded-full ${isDark ? 'bg-red-500/10 text-red-400' : 'bg-red-50 text-red-600'
                            }`}>
                            <WarningIcon className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                Delete Project?
                            </h3>
                            <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                Are you sure you want to delete <span className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>{projectName}</span>? This action cannot be undone.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={onClose}
                            className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${isDark
                                ? 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                                }`}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={onConfirm}
                            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold transition-all bg-red-500 text-white shadow-lg shadow-red-500/25 hover:bg-red-600 hover:shadow-red-500/40"
                        >
                            Delete Project
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};
