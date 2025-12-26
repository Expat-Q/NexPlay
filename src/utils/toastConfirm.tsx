import toast from 'react-hot-toast';
import React from 'react';

export const toastConfirm = (message: string, onConfirm: () => void) => {
    toast((t) => (
        <div className="flex flex-col gap-3 min-w-[200px]">
            <span className="font-bold text-sm text-gray-900 dark:text-white">{message}</span>
            <div className="flex gap-2 justify-end">
                <button
                    onClick={() => toast.dismiss(t.id)}
                    className="px-3 py-1.5 bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 rounded-lg text-xs font-bold hover:bg-gray-200 dark:hover:bg-white/20 transition-colors"
                >
                    Cancel
                </button>
                <button
                    onClick={() => {
                        toast.dismiss(t.id);
                        onConfirm();
                    }}
                    className="px-3 py-1.5 bg-red-500 text-white rounded-lg text-xs font-bold hover:bg-red-600 transition-colors shadow-lg shadow-red-500/20"
                >
                    Confirm
                </button>
            </div>
        </div>
    ), {
        duration: 8000, // Give them time to decide
        icon: '⚠️',
        style: {
            background: '#13152A',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '16px',
        },
    });
};
