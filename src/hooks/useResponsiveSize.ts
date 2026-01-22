import { useState, useEffect } from 'react';

export const useResponsiveSize = () => {
    const [size, setSize] = useState({ width: 0, height: 0 });

    useEffect(() => {
        const updateSize = () => {
            // Use visualViewport if available for more accurate mobile sizing (handles keyboards etc)
            const width = window.visualViewport?.width || window.innerWidth;
            const height = window.visualViewport?.height || window.innerHeight;
            setSize({ width, height });
        };

        updateSize();

        window.addEventListener('resize', updateSize);
        window.addEventListener('orientationchange', () => {
            // Delay slightly for iOS rotation animation to finish
            setTimeout(updateSize, 100);
        });

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', updateSize);
        }

        return () => {
            window.removeEventListener('resize', updateSize);
            window.removeEventListener('orientationchange', updateSize);
            if (window.visualViewport) {
                window.visualViewport.removeEventListener('resize', updateSize);
            }
        };
    }, []);

    return size;
};
