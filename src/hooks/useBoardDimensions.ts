
import { useState, useEffect } from 'react';

interface BoardDimensions {
    width: number;
    height: number;
    size: number; // The size of the square board
}

/**
 * Calculates the maximum safe square size for a game board
 * considering the viewport size and reserved vertical space (headers/footers).
 */
export const useBoardDimensions = (reservedHeight: number = 200, padding: number = 32) => {
    const [dimensions, setDimensions] = useState<BoardDimensions>({ width: 0, height: 0, size: 0 });

    useEffect(() => {
        const calculateSize = () => {
            // Use visualViewport if available (better for mobile keyboards/bars)
            const vw = window.visualViewport?.width || window.innerWidth;
            const vh = window.visualViewport?.height || window.innerHeight;

            // Maximum width available (minus padding)
            const maxWidth = vw - padding;

            // Maximum height available (minus reserved space for header/footer)
            const maxHeight = vh - reservedHeight - padding;

            // The board is a square, so we take the smaller of the two limiters
            const size = Math.floor(Math.min(maxWidth, maxHeight));

            setDimensions({
                width: vw,
                height: vh,
                size: Math.max(0, size)
            });
        };

        // Initial calculate
        calculateSize();

        // Listeners
        window.addEventListener('resize', calculateSize);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', calculateSize);
        }

        return () => {
            window.removeEventListener('resize', calculateSize);
            if (window.visualViewport) {
                window.visualViewport.removeEventListener('resize', calculateSize);
            }
        };
    }, [reservedHeight, padding]);

    return dimensions;
};
