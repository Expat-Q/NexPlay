/**
 * SafeAreaManager - Handles device safe areas and notches
 * Addresses Requirements: 6.1, 6.2, 6.3, 6.4, 6.5
 */

import React, { useEffect, useState, useCallback } from 'react';
import { SafeAreaInsets } from '@/utils/ViewportManager';

interface SafeAreaManagerProps {
  children: React.ReactNode;
  className?: string;
  enablePadding?: boolean;
  criticalControls?: boolean;
}

export const SafeAreaManager: React.FC<SafeAreaManagerProps> = ({
  children,
  className = '',
  enablePadding = true,
  criticalControls = false
}) => {
  const [safeAreas, setSafeAreas] = useState<SafeAreaInsets>({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0
  });

  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');

  /**
   * Detect safe area insets from CSS environment variables
   */
  const detectSafeAreas = useCallback((): SafeAreaInsets => {
    // Create a temporary element to measure safe area insets
    const testElement = document.createElement('div');
    testElement.style.position = 'fixed';
    testElement.style.top = '0';
    testElement.style.left = '0';
    testElement.style.width = '1px';
    testElement.style.height = '1px';
    testElement.style.visibility = 'hidden';
    testElement.style.paddingTop = 'env(safe-area-inset-top, 0px)';
    testElement.style.paddingRight = 'env(safe-area-inset-right, 0px)';
    testElement.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
    testElement.style.paddingLeft = 'env(safe-area-inset-left, 0px)';
    
    document.body.appendChild(testElement);
    
    const computedStyle = getComputedStyle(testElement);
    const insets = {
      top: parseInt(computedStyle.paddingTop) || 0,
      right: parseInt(computedStyle.paddingRight) || 0,
      bottom: parseInt(computedStyle.paddingBottom) || 0,
      left: parseInt(computedStyle.paddingLeft) || 0
    };
    
    document.body.removeChild(testElement);
    return insets;
  }, []);

  /**
   * Detect device orientation
   */
  const detectOrientation = useCallback((): 'portrait' | 'landscape' => {
    if (typeof window !== 'undefined') {
      return window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
    }
    return 'portrait';
  }, []);

  /**
   * Handle orientation and safe area changes
   */
  const handleOrientationChange = useCallback(() => {
    // Delay to allow orientation animation to complete
    setTimeout(() => {
      setSafeAreas(detectSafeAreas());
      setOrientation(detectOrientation());
    }, 150);
  }, [detectSafeAreas, detectOrientation]);

  /**
   * Initialize safe area detection
   */
  useEffect(() => {
    setSafeAreas(detectSafeAreas());
    setOrientation(detectOrientation());

    // Listen for orientation changes
    window.addEventListener('orientationchange', handleOrientationChange);
    window.addEventListener('resize', handleOrientationChange);

    return () => {
      window.removeEventListener('orientationchange', handleOrientationChange);
      window.removeEventListener('resize', handleOrientationChange);
    };
  }, [detectSafeAreas, detectOrientation, handleOrientationChange]);

  /**
   * Generate safe area styles
   */
  const getSafeAreaStyles = (): React.CSSProperties => {
    if (!enablePadding) return {};

    const styles: React.CSSProperties = {};

    if (criticalControls) {
      // For critical controls, ensure they're always within safe areas
      styles.paddingTop = Math.max(safeAreas.top, 8);
      styles.paddingRight = Math.max(safeAreas.right, 8);
      styles.paddingBottom = Math.max(safeAreas.bottom, 8);
      styles.paddingLeft = Math.max(safeAreas.left, 8);
    } else {
      // For general content, use safe area insets
      styles.paddingTop = safeAreas.top;
      styles.paddingRight = safeAreas.right;
      styles.paddingBottom = safeAreas.bottom;
      styles.paddingLeft = safeAreas.left;
    }

    return styles;
  };

  /**
   * Generate CSS classes for safe area handling
   */
  const getSafeAreaClasses = (): string => {
    const classes = [className];

    // Add orientation class
    classes.push(`safe-area-${orientation}`);

    // Add safe area presence classes
    if (safeAreas.top > 0) classes.push('has-safe-area-top');
    if (safeAreas.right > 0) classes.push('has-safe-area-right');
    if (safeAreas.bottom > 0) classes.push('has-safe-area-bottom');
    if (safeAreas.left > 0) classes.push('has-safe-area-left');

    // Add notch detection (common safe area patterns)
    if (safeAreas.top > 20 && orientation === 'portrait') {
      classes.push('has-notch-portrait');
    }
    if ((safeAreas.left > 20 || safeAreas.right > 20) && orientation === 'landscape') {
      classes.push('has-notch-landscape');
    }

    return classes.filter(Boolean).join(' ');
  };

  return (
    <div
      className={getSafeAreaClasses()}
      style={getSafeAreaStyles()}
      data-safe-areas={JSON.stringify(safeAreas)}
      data-orientation={orientation}
    >
      {children}
    </div>
  );
};

/**
 * Hook to access safe area information
 */
export const useSafeArea = () => {
  const [safeAreas, setSafeAreas] = useState<SafeAreaInsets>({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0
  });

  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');

  useEffect(() => {
    const detectSafeAreas = (): SafeAreaInsets => {
      const testElement = document.createElement('div');
      testElement.style.position = 'fixed';
      testElement.style.top = '0';
      testElement.style.left = '0';
      testElement.style.width = '1px';
      testElement.style.height = '1px';
      testElement.style.visibility = 'hidden';
      testElement.style.paddingTop = 'env(safe-area-inset-top, 0px)';
      testElement.style.paddingRight = 'env(safe-area-inset-right, 0px)';
      testElement.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
      testElement.style.paddingLeft = 'env(safe-area-inset-left, 0px)';
      
      document.body.appendChild(testElement);
      
      const computedStyle = getComputedStyle(testElement);
      const insets = {
        top: parseInt(computedStyle.paddingTop) || 0,
        right: parseInt(computedStyle.paddingRight) || 0,
        bottom: parseInt(computedStyle.paddingBottom) || 0,
        left: parseInt(computedStyle.paddingLeft) || 0
      };
      
      document.body.removeChild(testElement);
      return insets;
    };

    const detectOrientation = (): 'portrait' | 'landscape' => {
      return window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
    };

    const updateSafeAreas = () => {
      setTimeout(() => {
        setSafeAreas(detectSafeAreas());
        setOrientation(detectOrientation());
      }, 150);
    };

    updateSafeAreas();

    window.addEventListener('orientationchange', updateSafeAreas);
    window.addEventListener('resize', updateSafeAreas);

    return () => {
      window.removeEventListener('orientationchange', updateSafeAreas);
      window.removeEventListener('resize', updateSafeAreas);
    };
  }, []);

  return { safeAreas, orientation };
};

export default SafeAreaManager;