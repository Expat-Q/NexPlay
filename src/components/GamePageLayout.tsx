
import React, { ReactNode } from 'react';
import Head from 'next/head';
import { Toaster } from 'react-hot-toast';
import SafeAreaManager from './SafeAreaManager';

interface GamePageLayoutProps {
    children: ReactNode;
    header?: ReactNode;
    footer?: ReactNode;
    title?: string;
    className?: string;
    style?: React.CSSProperties;
}

/**
 * Standardized Layout for Games.
 * Enforces "Fit to Screen" (100dvh) with no scroll.
 * Uses Flexbox to space Header / Content / Footer.
 */
export const GamePageLayout: React.FC<GamePageLayoutProps> = ({
    children,
    header,
    footer,
    title = "Game",
    className = "",
    style = {}
}) => {
    return (
        <SafeAreaManager enablePadding={true} criticalControls={true}>
            <div
                className={`flex flex-col w-full bg-[#0a0b1e] text-white overflow-hidden fixed inset-0 touch-none select-none h-[100dvh] z-[200] ${className}`}
                style={style}
            >
                <Head>
                    <title>{title}</title>
                    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0, viewport-fit=cover" />
                </Head>
                <Toaster position="top-center" />

                {/* --- Header Slot --- */}
                {header && (
                    <div className="shrink-0 z-50 w-full bg-[#0a0b1e] shadow-md border-b border-white/5 relative">
                        {/* Safe Area Top Padding handled by SafeAreaManager wrapper or internal padding if needed */}
                        {/* Since SafeAreaManager is wrapping everything, the div itself will be padded. 
                             Actually, SafeAreaManager adds padding to the CONTAINER. 
                             So we don't need padding here. 
                             BUT we want the header background to stretch to top edge.
                             
                             Correction: SafeAreaManager applies padding to its CHILD div.
                             So everything is pushed down.
                             If we want bg to full bleed, we might need to rethink.
                             
                             For now, let's assume the 'bg-[#0a0b1e]' on the container covers it.
                             But SafeAreaManager creates specific padding.
                          */}
                        <div className="px-4 py-3 flex items-center justify-between mx-auto max-w-lg w-full">
                            {header}
                        </div>
                    </div>
                )}

                {/* --- Main Game Area (No Scroll) --- */}
                <div className="flex-1 relative flex items-center justify-center overflow-hidden w-full">
                    {children}
                </div>

                {/* --- Footer Slot --- */}
                {footer && (
                    <div className="shrink-0 z-50 w-full bg-[#131426] border-t border-white/5 shadow-lg pb-safe">
                        <div className="px-4 py-4 mx-auto max-w-lg w-full">
                            {footer}
                        </div>
                    </div>
                )}
            </div>
        </SafeAreaManager>
    );
};
