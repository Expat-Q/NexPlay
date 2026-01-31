/**
 * ViewportManager - Handles consistent viewport configuration across all game pages
 * Addresses Requirements: 1.1, 1.2, 1.3, 1.4
 */

export interface ViewportConfig {
  width: 'device-width';
  initialScale: number;
  maximumScale?: number;
  userScalable?: boolean;
  viewportFit?: 'cover' | 'contain' | 'auto';
}

export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

class ViewportManagerClass {
  private currentConfig: ViewportConfig | null = null;
  private orientationChangeCallbacks: (() => void)[] = [];

  /**
   * Set viewport meta tag with consistent configuration
   */
  setViewportMeta(config: ViewportConfig): void {
    this.currentConfig = config;
    
    // Remove existing viewport meta tag
    const existingMeta = document.querySelector('meta[name="viewport"]');
    if (existingMeta) {
      existingMeta.remove();
    }

    // Create new viewport meta tag
    const meta = document.createElement('meta');
    meta.name = 'viewport';
    
    let content = `width=${config.width}, initial-scale=${config.initialScale}`;
    
    if (config.maximumScale !== undefined) {
      content += `, maximum-scale=${config.maximumScale}`;
    }
    
    if (config.userScalable !== undefined) {
      content += `, user-scalable=${config.userScalable ? 'yes' : 'no'}`;
    }
    
    if (config.viewportFit) {
      content += `, viewport-fit=${config.viewportFit}`;
    }
    
    meta.content = content;
    document.head.appendChild(meta);
  }

  /**
   * Get standard game viewport configuration
   */
  getGameViewportConfig(): ViewportConfig {
    return {
      width: 'device-width',
      initialScale: 1.0,
      maximumScale: 1.0,
      userScalable: false,
      viewportFit: 'cover'
    };
  }

  /**
   * Get input-friendly viewport configuration (allows zoom for accessibility)
   */
  getInputViewportConfig(): ViewportConfig {
    return {
      width: 'device-width',
      initialScale: 1.0,
      maximumScale: 5.0,
      userScalable: true,
      viewportFit: 'cover'
    };
  }

  /**
   * Handle orientation changes gracefully
   */
  handleOrientationChange(): void {
    // Delay to allow orientation animation to complete
    setTimeout(() => {
      // Re-apply current viewport config if exists
      if (this.currentConfig) {
        this.setViewportMeta(this.currentConfig);
      }
      
      // Trigger callbacks
      this.orientationChangeCallbacks.forEach(callback => callback());
    }, 100);
  }

  /**
   * Add orientation change listener
   */
  addOrientationChangeListener(callback: () => void): void {
    this.orientationChangeCallbacks.push(callback);
  }

  /**
   * Remove orientation change listener
   */
  removeOrientationChangeListener(callback: () => void): void {
    const index = this.orientationChangeCallbacks.indexOf(callback);
    if (index > -1) {
      this.orientationChangeCallbacks.splice(index, 1);
    }
  }

  /**
   * Prevent zoom (for games that need precise touch control)
   */
  preventZoom(): void {
    if (this.currentConfig) {
      this.setViewportMeta({
        ...this.currentConfig,
        maximumScale: 1.0,
        userScalable: false
      });
    }
  }

  /**
   * Allow zoom (for accessibility)
   */
  allowZoom(): void {
    if (this.currentConfig) {
      this.setViewportMeta({
        ...this.currentConfig,
        maximumScale: 5.0,
        userScalable: true
      });
    }
  }

  /**
   * Detect safe area insets
   */
  detectSafeAreas(): SafeAreaInsets {
    const computedStyle = getComputedStyle(document.documentElement);
    
    return {
      top: parseInt(computedStyle.getPropertyValue('--safe-area-inset-top') || '0'),
      right: parseInt(computedStyle.getPropertyValue('--safe-area-inset-right') || '0'),
      bottom: parseInt(computedStyle.getPropertyValue('--safe-area-inset-bottom') || '0'),
      left: parseInt(computedStyle.getPropertyValue('--safe-area-inset-left') || '0')
    };
  }

  /**
   * Initialize viewport manager with event listeners
   */
  initialize(): void {
    // Listen for orientation changes
    window.addEventListener('orientationchange', () => this.handleOrientationChange());
    
    // Listen for resize events (covers orientation changes on some devices)
    window.addEventListener('resize', () => this.handleOrientationChange());

    // Set CSS custom properties for safe areas
    this.updateSafeAreaProperties();
  }

  /**
   * Update CSS custom properties for safe areas
   */
  private updateSafeAreaProperties(): void {
    const root = document.documentElement;
    
    // Set safe area inset properties if not already set by browser
    if (!getComputedStyle(root).getPropertyValue('--safe-area-inset-top')) {
      root.style.setProperty('--safe-area-inset-top', 'env(safe-area-inset-top, 0px)');
      root.style.setProperty('--safe-area-inset-right', 'env(safe-area-inset-right, 0px)');
      root.style.setProperty('--safe-area-inset-bottom', 'env(safe-area-inset-bottom, 0px)');
      root.style.setProperty('--safe-area-inset-left', 'env(safe-area-inset-left, 0px)');
    }
  }

  /**
   * Cleanup event listeners
   */
  cleanup(): void {
    window.removeEventListener('orientationchange', () => this.handleOrientationChange());
    window.removeEventListener('resize', () => this.handleOrientationChange());
    this.orientationChangeCallbacks = [];
  }
}

// Export singleton instance
export const ViewportManager = new ViewportManagerClass();

// Initialize on import
if (typeof window !== 'undefined') {
  ViewportManager.initialize();
}