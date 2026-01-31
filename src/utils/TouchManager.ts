/**
 * TouchManager - Handles touch interactions and gesture recognition
 * Addresses Requirements: 4.1, 4.2, 4.3, 4.4, 4.5
 */

export interface TouchConfig {
  minimumTargetSize: number;
  preventScrolling: boolean;
  enableHapticFeedback: boolean;
  gestureThreshold: number;
}

export interface TouchTarget {
  element: HTMLElement;
  minimumSize: number;
  currentSize: number;
  isAccessible: boolean;
}

export interface TouchEventInfo {
  type: 'tap' | 'hold' | 'swipe' | 'pinch';
  coordinates: { x: number; y: number };
  duration?: number;
  direction?: 'up' | 'down' | 'left' | 'right';
  distance?: number;
}

export interface SwipeGesture {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  duration: number;
  direction: 'up' | 'down' | 'left' | 'right';
  distance: number;
}

class TouchManagerClass {
  private config: TouchConfig = {
    minimumTargetSize: 44,
    preventScrolling: true,
    enableHapticFeedback: true,
    gestureThreshold: 10
  };

  public readonly MIN_TOUCH_TARGET = 44;

  private touchTargets: Map<HTMLElement, TouchTarget> = new Map();
  private activeTouch: Touch | null = null;
  private touchStartTime: number = 0;
  private touchStartPos: { x: number; y: number } = { x: 0, y: 0 };
  private holdTimer: NodeJS.Timeout | null = null;

  /**
   * Configure touch manager settings
   */
  configure(config: Partial<TouchConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Setup touch targets with proper sizing
   */
  setupTouchTargets(elements: HTMLElement[]): void {
    elements.forEach(element => {
      const rect = element.getBoundingClientRect();
      const currentSize = Math.min(rect.width, rect.height);

      const touchTarget: TouchTarget = {
        element,
        minimumSize: this.config.minimumTargetSize,
        currentSize,
        isAccessible: currentSize >= this.config.minimumTargetSize
      };

      this.touchTargets.set(element, touchTarget);

      // Apply minimum touch target size if needed
      if (!touchTarget.isAccessible) {
        this.expandTouchTarget(element);
      }

      // Prevent scrolling if configured
      if (this.config.preventScrolling) {
        this.preventAccidentalScrolling(element);
      }
    });
  }

  /**
   * Expand touch target to meet minimum size requirements
   */
  private expandTouchTarget(element: HTMLElement): void {
    const rect = element.getBoundingClientRect();
    const minSize = this.config.minimumTargetSize;

    // Calculate needed expansion
    const widthExpansion = Math.max(0, minSize - rect.width);
    const heightExpansion = Math.max(0, minSize - rect.height);

    // Apply expansion using pseudo-elements or padding
    const style = element.style;

    // Use CSS to expand the clickable area
    element.setAttribute('data-touch-expanded', 'true');

    // Add CSS class for expanded touch targets
    element.classList.add('touch-target-expanded');

    // Set minimum dimensions
    if (widthExpansion > 0) {
      style.minWidth = `${minSize}px`;
    }
    if (heightExpansion > 0) {
      style.minHeight = `${minSize}px`;
    }
  }

  /**
   * Prevent accidental scrolling during game interactions
   */
  preventAccidentalScrolling(element: HTMLElement): void {
    element.style.touchAction = 'manipulation';
    element.style.userSelect = 'none';
    element.style.webkitUserSelect = 'none';
    (element.style as any).webkitTouchCallout = 'none';
  }

  /**
   * Handle multi-touch scenarios
   */
  handleMultiTouch(element: HTMLElement, callback: (touches: TouchList) => void): void {
    element.addEventListener('touchstart', (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
        callback(e.touches);
      }
    }, { passive: false });

    element.addEventListener('touchmove', (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
        callback(e.touches);
      }
    }, { passive: false });
  }

  /**
   * Provide haptic feedback
   */
  provideFeedback(type: 'tap' | 'hold' | 'swipe' | 'error' | 'selection' = 'tap'): void {
    if (!this.config.enableHapticFeedback) return;

    if (navigator.vibrate) {
      switch (type) {
        case 'tap':
          navigator.vibrate(10);
          break;
        case 'hold':
          navigator.vibrate([50, 50, 50]);
          break;
        case 'swipe':
          navigator.vibrate(20);
          break;
        case 'selection':
          navigator.vibrate(5);
          break;
        case 'error':
          navigator.vibrate([100, 50, 100]);
          break;
      }
    }
  }

  /**
   * Add gesture recognition to an element
   */
  addGestureRecognition(
    element: HTMLElement,
    callbacks: {
      onTap?: (e: TouchEventInfo) => void;
      onHold?: (e: TouchEventInfo) => void;
      onSwipe?: (e: TouchEventInfo & SwipeGesture) => void;
      onPinch?: (e: TouchEventInfo) => void;
    }
  ): void {
    let touchStartTime: number;
    let touchStartPos: { x: number; y: number };
    let holdTimer: NodeJS.Timeout | null = null;

    // Touch start
    element.addEventListener('touchstart', (e: TouchEvent) => {
      const touch = e.touches[0];
      touchStartTime = Date.now();
      touchStartPos = { x: touch.clientX, y: touch.clientY };

      // Start hold timer
      if (callbacks.onHold) {
        holdTimer = setTimeout(() => {
          this.provideFeedback('hold');
          callbacks.onHold!({
            type: 'hold',
            coordinates: touchStartPos,
            duration: Date.now() - touchStartTime
          });
        }, 500);
      }
    }, { passive: true });

    // Touch move
    element.addEventListener('touchmove', (e: TouchEvent) => {
      const touch = e.touches[0];
      const currentPos = { x: touch.clientX, y: touch.clientY };
      const distance = Math.sqrt(
        Math.pow(currentPos.x - touchStartPos.x, 2) +
        Math.pow(currentPos.y - touchStartPos.y, 2)
      );

      // Cancel hold if moved too much
      if (distance > this.config.gestureThreshold && holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    }, { passive: true });

    // Touch end
    element.addEventListener('touchend', (e: TouchEvent) => {
      const touchEndTime = Date.now();
      const duration = touchEndTime - touchStartTime;
      const touch = e.changedTouches[0];
      const endPos = { x: touch.clientX, y: touch.clientY };

      // Clear hold timer
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }

      // Calculate swipe distance and direction
      const deltaX = endPos.x - touchStartPos.x;
      const deltaY = endPos.y - touchStartPos.y;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

      // Determine if it's a swipe
      if (distance > this.config.gestureThreshold && duration < 500) {
        const direction = this.getSwipeDirection(deltaX, deltaY);

        if (callbacks.onSwipe) {
          this.provideFeedback('swipe');
          callbacks.onSwipe({
            type: 'swipe',
            coordinates: endPos,
            duration,
            direction,
            distance,
            startX: touchStartPos.x,
            startY: touchStartPos.y,
            endX: endPos.x,
            endY: endPos.y
          });
        }
      } else if (distance <= this.config.gestureThreshold && duration < 500) {
        // It's a tap
        if (callbacks.onTap) {
          this.provideFeedback('tap');
          callbacks.onTap({
            type: 'tap',
            coordinates: endPos,
            duration
          });
        }
      }
    }, { passive: true });

    // Handle pinch gestures
    if (callbacks.onPinch) {
      this.handleMultiTouch(element, (touches) => {
        if (touches.length === 2) {
          callbacks.onPinch!({
            type: 'pinch',
            coordinates: {
              x: (touches[0].clientX + touches[1].clientX) / 2,
              y: (touches[0].clientY + touches[1].clientY) / 2
            }
          });
        }
      });
    }
  }

  /**
   * Determine swipe direction
   */
  private getSwipeDirection(deltaX: number, deltaY: number): 'up' | 'down' | 'left' | 'right' {
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      return deltaX > 0 ? 'right' : 'left';
    } else {
      return deltaY > 0 ? 'down' : 'up';
    }
  }

  /**
   * Validate touch target accessibility
   */
  validateTouchTargets(): TouchTarget[] {
    const invalidTargets: TouchTarget[] = [];

    this.touchTargets.forEach((target) => {
      if (!target.isAccessible) {
        invalidTargets.push(target);
      }
    });

    return invalidTargets;
  }

  /**
   * Get touch target information
   */
  getTouchTargetInfo(element: HTMLElement): TouchTarget | null {
    return this.touchTargets.get(element) || null;
  }

  /**
   * Remove touch target
   */
  removeTouchTarget(element: HTMLElement): void {
    this.touchTargets.delete(element);
    element.classList.remove('touch-target-expanded');
    element.removeAttribute('data-touch-expanded');
  }

  /**
   * Clear all touch targets
   */
  clearTouchTargets(): void {
    this.touchTargets.forEach((_, element) => {
      this.removeTouchTarget(element);
    });
    this.touchTargets.clear();
  }

  /**
   * Get configuration
   */
  getConfig(): TouchConfig {
    return { ...this.config };
  }
}

// Export singleton instance
export const TouchManager = new TouchManagerClass();

// Add CSS for expanded touch targets
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = `
    .touch-target-expanded {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    
    .touch-target-expanded::before {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      min-width: 44px;
      min-height: 44px;
      z-index: -1;
    }
  `;
  document.head.appendChild(style);
}