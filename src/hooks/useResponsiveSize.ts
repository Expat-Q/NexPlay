import { useState, useEffect, useMemo } from 'react';

export interface ResponsiveSize {
    width: number;
    height: number;
}

export interface GameDimensions {
    width: number;
    height: number;
    scale: number;
    cellSize?: number;
}

export interface TouchTargetInfo {
    minimumSize: number;
    recommendedSize: number;
    currentScale: number;
}

export enum BreakpointSize {
    XS = 'xs',    // < 576px
    SM = 'sm',    // 576px - 768px
    MD = 'md',    // 768px - 992px
    LG = 'lg',    // 992px - 1200px
    XL = 'xl'     // > 1200px
}

const BREAKPOINTS = {
    [BreakpointSize.XS]: { min: 0, max: 575 },
    [BreakpointSize.SM]: { min: 576, max: 767 },
    [BreakpointSize.MD]: { min: 768, max: 991 },
    [BreakpointSize.LG]: { min: 992, max: 1199 },
    [BreakpointSize.XL]: { min: 1200, max: Infinity }
};

export const useResponsiveSize = () => {
    const [size, setSize] = useState<ResponsiveSize>({ width: 0, height: 0 });

    useEffect(() => {
        const updateSize = () => {
            // Use visualViewport if available for more accurate mobile sizing (handles keyboards etc)
            const width = window.visualViewport?.width || window.innerWidth;
            const height = window.visualViewport?.height || window.innerHeight;
            setSize({ width, height });
        };

        updateSize();

        // Debounced resize handler for better performance
        let resizeTimeout: ReturnType<typeof setTimeout>;
        const handleResize = () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(() => {
                requestAnimationFrame(updateSize);
            }, 16); // ~60fps
        };

        const handleOrientationChange = () => {
            // Delay slightly for iOS rotation animation to finish
            setTimeout(() => {
                requestAnimationFrame(updateSize);
            }, 100);
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('orientationchange', handleOrientationChange);

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', handleResize);
        }

        return () => {
            clearTimeout(resizeTimeout);
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('orientationchange', handleOrientationChange);
            if (window.visualViewport) {
                window.visualViewport.removeEventListener('resize', handleResize);
            }
        };
    }, []);

    // Calculate breakpoint
    const breakpoint = useMemo((): BreakpointSize => {
        const width = size.width;
        for (const [bp, range] of Object.entries(BREAKPOINTS)) {
            if (width >= range.min && width <= range.max) {
                return bp as BreakpointSize;
            }
        }
        return BreakpointSize.XS;
    }, [size.width]);

    // Check if mobile
    const isMobile = useMemo(() => {
        return breakpoint === BreakpointSize.XS || breakpoint === BreakpointSize.SM;
    }, [breakpoint]);

    // Check if small mobile (extra small screens)
    const isSmallMobile = useMemo(() => {
        return size.width < 380;
    }, [size.width]);

    // Check if tablet
    const isTablet = useMemo(() => {
        return breakpoint === BreakpointSize.MD;
    }, [breakpoint]);

    // Check if desktop
    const isDesktop = useMemo(() => {
        return breakpoint === BreakpointSize.LG || breakpoint === BreakpointSize.XL;
    }, [breakpoint]);

    // Check orientation
    const isPortrait = useMemo(() => {
        return size.height > size.width;
    }, [size.height, size.width]);

    const isLandscape = useMemo(() => {
        return size.width > size.height;
    }, [size.width, size.height]);

    // Calculate canvas dimensions for games
    const calculateCanvasDimensions = useMemo(() => {
        return (
            containerSize: ResponsiveSize,
            aspectRatio: number = 1,
            maxSize: number = 600,
            padding: number = 16
        ): GameDimensions => {
            const availableWidth = containerSize.width - (padding * 2);
            const availableHeight = containerSize.height - (padding * 2);

            let width: number;
            let height: number;

            if (aspectRatio === 1) {
                // Square aspect ratio
                const maxDimension = Math.min(availableWidth, availableHeight, maxSize);
                width = height = maxDimension;
            } else {
                // Custom aspect ratio
                if (availableWidth / aspectRatio <= availableHeight) {
                    width = Math.min(availableWidth, maxSize);
                    height = width / aspectRatio;
                } else {
                    height = Math.min(availableHeight, maxSize / aspectRatio);
                    width = height * aspectRatio;
                }
            }

            const scale = Math.min(width / maxSize, height / (maxSize / aspectRatio));

            return { width, height, scale };
        };
    }, []);

    // Calculate grid dimensions for board games - IMPROVED VERSION
    const calculateGridDimensions = useMemo(() => {
        return (
            containerSize: ResponsiveSize,
            gridSize: { rows: number; cols: number },
            minCellSize: number = 40, // Increased default for better touch targets
            maxCellSize: number = 80,
            padding: number = 16,
            options: {
                reservedVerticalSpace?: number; // Space for headers/footers
                squareOnly?: boolean; // Force square grid
                adaptivePadding?: boolean; // Auto-adjust padding based on screen size
            } = {}
        ): GameDimensions => {
            // Adaptive padding based on screen size
            const effectivePadding = options.adaptivePadding
                ? (isMobile ? Math.max(8, padding * 0.5) : padding)
                : padding;

            const availableWidth = containerSize.width - (effectivePadding * 2);
            const availableHeight = options.reservedVerticalSpace
                ? containerSize.height - options.reservedVerticalSpace
                : containerSize.height - (effectivePadding * 2);

            const maxCellWidth = availableWidth / gridSize.cols;
            const maxCellHeight = availableHeight / gridSize.rows;

            let cellSize: number;

            if (options.squareOnly) {
                // For square grids, use the smaller dimension
                const maxDimension = Math.min(availableWidth, availableHeight);
                cellSize = maxDimension / Math.max(gridSize.rows, gridSize.cols);
            } else {
                cellSize = Math.min(maxCellWidth, maxCellHeight);
            }

            // Apply min/max constraints
            cellSize = Math.max(minCellSize, Math.min(maxCellSize, Math.floor(cellSize)));

            const width = cellSize * gridSize.cols;
            const height = cellSize * gridSize.rows;
            const scale = cellSize / maxCellSize;

            return { width, height, scale, cellSize };
        };
    }, [isMobile]);

    // Calculate touch target information
    const getTouchTargetInfo = useMemo(() => {
        return (): TouchTargetInfo => {
            const minimumSize = 44; // iOS/Android accessibility guidelines
            const recommendedSize = isMobile ? 48 : 44;

            // Scale down slightly on very small screens, but maintain minimum
            let currentScale = 1.0;
            if (size.width < 360) {
                currentScale = 0.9;
            } else if (size.width < 400) {
                currentScale = 0.95;
            }

            return {
                minimumSize,
                recommendedSize,
                currentScale
            };
        };
    }, [isMobile, size.width]);

    // Get responsive spacing - IMPROVED with call signature
    const getResponsiveSpacing = useMemo(() => {
        return (baseSpacing: number = 16) => {
            const multiplier = isSmallMobile ? 0.5 : isMobile ? 0.75 : isTablet ? 0.9 : 1.0;

            return {
                small: Math.max(4, Math.round(baseSpacing * 0.5 * multiplier)),
                medium: Math.max(8, Math.round(baseSpacing * multiplier)),
                large: Math.max(12, Math.round(baseSpacing * 1.5 * multiplier)),
                xlarge: Math.max(16, Math.round(baseSpacing * 2 * multiplier))
            };
        };
    }, [isMobile, isSmallMobile, isTablet]);

    // Get responsive font sizes - IMPROVED
    const getResponsiveFontSizes = useMemo(() => {
        return () => {
            if (isSmallMobile) {
                return {
                    xsmall: 10,
                    small: 12,
                    medium: 14,
                    large: 16,
                    xlarge: 20,
                    xxlarge: 24
                };
            } else if (isMobile) {
                return {
                    xsmall: 11,
                    small: 13,
                    medium: 15,
                    large: 18,
                    xlarge: 24,
                    xxlarge: 28
                };
            } else if (isTablet) {
                return {
                    xsmall: 12,
                    small: 14,
                    medium: 16,
                    large: 20,
                    xlarge: 28,
                    xxlarge: 32
                };
            } else {
                return {
                    xsmall: 12,
                    small: 14,
                    medium: 16,
                    large: 22,
                    xlarge: 32,
                    xxlarge: 40
                };
            }
        };
    }, [isMobile, isSmallMobile, isTablet]);

    // Calculate optimal container width
    const getOptimalContainerWidth = useMemo(() => {
        return (maxWidth: number = 500): number => {
            const padding = isSmallMobile ? 8 : isMobile ? 16 : 24;
            return Math.min(size.width - (padding * 2), maxWidth);
        };
    }, [size.width, isMobile, isSmallMobile]);

    // Get responsive icon size
    const getResponsiveIconSize = useMemo(() => {
        return (iconSize: 'sm' | 'md' | 'lg' | 'xl' = 'md'): number => {
            const baseSize = isSmallMobile ? 20 : isMobile ? 24 : isTablet ? 28 : 32;
            switch (iconSize) {
                case 'sm': return Math.round(baseSize * 0.75);
                case 'md': return baseSize;
                case 'lg': return Math.round(baseSize * 1.25);
                case 'xl': return Math.round(baseSize * 1.5);
                default: return baseSize;
            }
        };
    }, [isMobile, isSmallMobile, isTablet]);

    // NEW: Get responsive border width
    const getResponsiveBorderWidth = useMemo(() => {
        return (baseBorder: number = 4): number => {
            if (isSmallMobile) return Math.max(2, Math.round(baseBorder * 0.75));
            if (isMobile) return Math.max(3, Math.round(baseBorder * 0.85));
            return baseBorder;
        };
    }, [isMobile, isSmallMobile]);

    // NEW: Get responsive radius
    const getResponsiveBorderRadius = useMemo(() => {
        return (baseRadius: number = 8): number => {
            if (isSmallMobile) return Math.max(4, Math.round(baseRadius * 0.75));
            if (isMobile) return Math.max(6, Math.round(baseRadius * 0.85));
            return baseRadius;
        };
    }, [isMobile, isSmallMobile]);

    // NEW: Calculate safe area insets (for notch/home indicator)
    const getSafeAreaInsets = useMemo(() => {
        return () => {
            if (typeof window === 'undefined' || typeof document === 'undefined') {
                return { top: 0, right: 0, bottom: 0, left: 0 };
            }
            // Try to get CSS env variables
            const computedStyle = getComputedStyle(document.documentElement);

            return {
                top: parseInt(computedStyle.getPropertyValue('--sat') || '0') || 0,
                right: parseInt(computedStyle.getPropertyValue('--sar') || '0') || 0,
                bottom: parseInt(computedStyle.getPropertyValue('--sab') || '0') || 0,
                left: parseInt(computedStyle.getPropertyValue('--sal') || '0') || 0,
            };
        };
    }, []);

    // NEW: Helper to check if running in standalone mode (PWA)
    const isStandalone = useMemo(() => {
        if (typeof window === 'undefined' || typeof document === 'undefined') return false;
        return window.matchMedia?.('(display-mode: standalone)')?.matches ||
            (window.navigator as any)?.standalone ||
            (document.referrer && document.referrer.includes('android-app://')) || false;
    }, []);

    return {
        // Basic size information
        ...size,

        // Breakpoint information
        breakpoint,
        isMobile,
        isSmallMobile,
        isTablet,
        isDesktop,
        isPortrait,
        isLandscape,
        isStandalone,

        // Game-specific calculations
        calculateCanvasDimensions,
        calculateGridDimensions,
        getTouchTargetInfo,

        // Responsive utilities
        getResponsiveSpacing,
        getResponsiveFontSizes,
        getResponsiveIconSize,
        getOptimalContainerWidth,
        getResponsiveBorderWidth,
        getResponsiveBorderRadius,
        getSafeAreaInsets
    };
};