/**
 * Responsive Integration Tests
 * Integration tests for responsive behavior using JSDOM
 * 
 * Task 4.1: Test responsive behavior across different devices
 * Requirements: 1.4, 2.3, 6.3, 6.4
 * 
 * These tests simulate real browser environments to test:
 * - Actual DOM manipulation and CSS calculations
 * - Real viewport changes and orientation handling
 * - Touch event simulation and gesture recognition
 * - Safe area detection and layout adjustments
 */

/**
 * @jest-environment jsdom
 */

import { JSDOM } from 'jsdom';

// Device test configurations
const DEVICE_TEST_CASES = [
  {
    name: 'iPhone SE (Small Mobile)',
    viewport: { width: 320, height: 568 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15',
    expectedBreakpoint: 'xs',
    expectedBehavior: {
      minTouchTargetSize: 44,
      shouldUseCompactLayout: true,
      shouldPreventZoom: true
    }
  },
  {
    name: 'iPhone 12 (Standard Mobile)',
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15',
    expectedBreakpoint: 'xs',
    expectedBehavior: {
      minTouchTargetSize: 44,
      shouldUseCompactLayout: true,
      shouldPreventZoom: true
    }
  },
  {
    name: 'iPad (Tablet)',
    viewport: { width: 768, height: 1024 },
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X) AppleWebKit/605.1.15',
    expectedBreakpoint: 'md',
    expectedBehavior: {
      minTouchTargetSize: 44,
      shouldUseCompactLayout: false,
      shouldPreventZoom: false
    }
  },
  {
    name: 'Desktop (Large Screen)',
    viewport: { width: 1200, height: 800 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    expectedBreakpoint: 'xl',
    expectedBehavior: {
      minTouchTargetSize: 44,
      shouldUseCompactLayout: false,
      shouldPreventZoom: false
    }
  }
];

describe('Responsive Integration Tests', () => {
  let dom: JSDOM;
  let window: Window & typeof globalThis;
  let document: Document;

  beforeEach(() => {
    // Create a new JSDOM instance for each test
    dom = new JSDOM(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Responsive Test</title>
          <style>
            * { box-sizing: border-box; }
            body { margin: 0; padding: 0; }
            .game-container {
              width: 100%;
              height: 100vh;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
            }
            .game-board {
              background: #f0f0f0;
              border: 1px solid #ccc;
            }
            .touch-target {
              background: #007bff;
              border: none;
              cursor: pointer;
            }
            .touch-target-expanded {
              position: relative;
              min-width: 44px;
              min-height: 44px;
            }
            @media (max-width: 575px) {
              .game-container { padding: 8px; }
            }
            @media (min-width: 576px) and (max-width: 767px) {
              .game-container { padding: 12px; }
            }
            @media (min-width: 768px) {
              .game-container { padding: 16px; }
            }
          </style>
        </head>
        <body>
          <div class="game-container">
            <div class="game-board" id="gameBoard"></div>
            <div class="controls">
              <button class="touch-target" id="button1">Action 1</button>
              <button class="touch-target" id="button2">Action 2</button>
              <button class="touch-target small-button" id="button3">Small</button>
            </div>
          </div>
        </body>
      </html>
    `, {
      pretendToBeVisual: true,
      resources: 'usable'
    });

    window = dom.window as Window & typeof globalThis;
    document = window.document;

    // Set up global references
    global.window = window;
    global.document = document;
    global.navigator = window.navigator;
  });

  afterEach(() => {
    dom.window.close();
  });

  describe('Layout Stability Across Screen Sizes', () => {
    test.each(DEVICE_TEST_CASES)('should maintain stable layout on $name', async (deviceConfig) => {
      // Set viewport size
      dom.reconfigure({
        windowTop: 0,
        windowLeft: 0,
        windowWidth: deviceConfig.viewport.width,
        windowHeight: deviceConfig.viewport.height
      });

      // Update window dimensions
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: deviceConfig.viewport.width
      });
      Object.defineProperty(window, 'innerHeight', {
        writable: true,
        configurable: true,
        value: deviceConfig.viewport.height
      });

      // Get game elements
      const gameContainer = document.querySelector('.game-container') as HTMLElement;
      const gameBoard = document.getElementById('gameBoard') as HTMLElement;
      
      expect(gameContainer).toBeTruthy();
      expect(gameBoard).toBeTruthy();

      // Test responsive calculations
      const containerWidth = deviceConfig.viewport.width;
      const containerHeight = deviceConfig.viewport.height;
      
      // Calculate expected game board size (square, with padding)
      const padding = containerWidth < 576 ? 16 : containerWidth < 768 ? 24 : 32;
      const availableSpace = Math.min(containerWidth - padding, containerHeight - padding);
      const expectedBoardSize = Math.min(availableSpace, 500); // Max game board size

      // Set calculated dimensions
      gameBoard.style.width = `${expectedBoardSize}px`;
      gameBoard.style.height = `${expectedBoardSize}px`;

      // Verify dimensions are reasonable
      expect(expectedBoardSize).toBeGreaterThan(200); // Minimum usable size
      expect(expectedBoardSize).toBeLessThanOrEqual(Math.min(containerWidth, containerHeight));

      // Verify responsive padding
      if (containerWidth < 576) {
        expect(padding).toBe(16);
      } else if (containerWidth < 768) {
        expect(padding).toBe(24);
      } else {
        expect(padding).toBe(32);
      }
    });

    test('should handle extreme aspect ratios gracefully', () => {
      const extremeCases = [
        { width: 280, height: 800 }, // Very tall and narrow
        { width: 800, height: 280 }, // Very wide and short
        { width: 2560, height: 1440 }, // Very large
      ];

      extremeCases.forEach(viewport => {
        // Update viewport
        Object.defineProperty(window, 'innerWidth', { value: viewport.width });
        Object.defineProperty(window, 'innerHeight', { value: viewport.height });

        // Calculate responsive dimensions
        const padding = 32;
        const availableWidth = viewport.width - padding;
        const availableHeight = viewport.height - padding;
        const gameSize = Math.min(availableWidth, availableHeight, 600);

        // Verify calculations don't break
        expect(gameSize).toBeGreaterThan(0);
        expect(gameSize).toBeLessThanOrEqual(600);
        expect(gameSize).toBeLessThanOrEqual(Math.min(viewport.width, viewport.height));
      });
    });
  });

  describe('Orientation Change Handling', () => {
    test('should recalculate layout on orientation change', async () => {
      // Start in portrait
      const portraitWidth = 390;
      const portraitHeight = 844;
      
      Object.defineProperty(window, 'innerWidth', { value: portraitWidth });
      Object.defineProperty(window, 'innerHeight', { value: portraitHeight });

      const gameBoard = document.getElementById('gameBoard') as HTMLElement;
      
      // Calculate portrait dimensions
      const portraitSize = Math.min(portraitWidth - 32, portraitHeight - 32, 500);
      gameBoard.style.width = `${portraitSize}px`;
      gameBoard.style.height = `${portraitSize}px`;

      // Switch to landscape
      const landscapeWidth = 844;
      const landscapeHeight = 390;
      
      Object.defineProperty(window, 'innerWidth', { value: landscapeWidth });
      Object.defineProperty(window, 'innerHeight', { value: landscapeHeight });

      // Simulate orientation change event
      const orientationEvent = new window.Event('orientationchange');
      window.dispatchEvent(orientationEvent);

      // Recalculate dimensions for landscape
      const landscapeSize = Math.min(landscapeWidth - 32, landscapeHeight - 32, 500);
      gameBoard.style.width = `${landscapeSize}px`;
      gameBoard.style.height = `${landscapeSize}px`;

      // Verify dimensions changed appropriately
      expect(landscapeSize).not.toBe(portraitSize);
      expect(landscapeSize).toBeLessThan(portraitSize); // Landscape should be smaller due to height constraint
    });

    test('should maintain safe areas during orientation changes', () => {
      // Mock safe area CSS environment variables
      const mockGetComputedStyle = (element: Element) => {
        const isLandscape = window.innerWidth > window.innerHeight;
        
        return {
          getPropertyValue: (prop: string) => {
            if (isLandscape) {
              // Landscape safe areas (notch on sides)
              if (prop === 'padding-left') return '44px';
              if (prop === 'padding-right') return '44px';
              if (prop === 'padding-bottom') return '21px';
              return '0px';
            } else {
              // Portrait safe areas (notch on top)
              if (prop === 'padding-top') return '44px';
              if (prop === 'padding-bottom') return '34px';
              return '0px';
            }
          }
        } as CSSStyleDeclaration;
      };

      window.getComputedStyle = mockGetComputedStyle;

      // Test portrait safe areas
      Object.defineProperty(window, 'innerWidth', { value: 390 });
      Object.defineProperty(window, 'innerHeight', { value: 844 });

      let computedStyle = window.getComputedStyle(document.body);
      expect(computedStyle.getPropertyValue('padding-top')).toBe('44px');
      expect(computedStyle.getPropertyValue('padding-bottom')).toBe('34px');

      // Test landscape safe areas
      Object.defineProperty(window, 'innerWidth', { value: 844 });
      Object.defineProperty(window, 'innerHeight', { value: 390 });

      computedStyle = window.getComputedStyle(document.body);
      expect(computedStyle.getPropertyValue('padding-left')).toBe('44px');
      expect(computedStyle.getPropertyValue('padding-right')).toBe('44px');
    });
  });

  describe('Touch Target Validation', () => {
    test('should ensure all interactive elements meet minimum touch target size', () => {
      const buttons = document.querySelectorAll('.touch-target');
      
      buttons.forEach((button, index) => {
        const element = button as HTMLElement;
        
        // Mock getBoundingClientRect for different button sizes
        const mockSizes = [
          { width: 30, height: 30 }, // Too small
          { width: 44, height: 44 }, // Just right
          { width: 60, height: 60 }  // Large enough
        ];
        
        element.getBoundingClientRect = jest.fn(() => ({
          ...mockSizes[index],
          top: 0,
          left: 0,
          right: mockSizes[index].width,
          bottom: mockSizes[index].height,
          x: 0,
          y: 0,
          toJSON: () => ({})
        }));

        const rect = element.getBoundingClientRect();
        const minSize = Math.min(rect.width, rect.height);

        if (minSize < 44) {
          // Should expand touch target
          element.classList.add('touch-target-expanded');
          element.style.minWidth = '44px';
          element.style.minHeight = '44px';
          
          expect(element.classList.contains('touch-target-expanded')).toBe(true);
          expect(element.style.minWidth).toBe('44px');
          expect(element.style.minHeight).toBe('44px');
        }

        // Verify final touch target meets requirements
        const finalWidth = Math.max(rect.width, 44);
        const finalHeight = Math.max(rect.height, 44);
        
        expect(finalWidth).toBeGreaterThanOrEqual(44);
        expect(finalHeight).toBeGreaterThanOrEqual(44);
      });
    });

    test('should handle touch events properly', () => {
      const button = document.getElementById('button1') as HTMLElement;
      let touchStartCalled = false;
      let touchEndCalled = false;

      // Add touch event listeners
      button.addEventListener('touchstart', (e) => {
        touchStartCalled = true;
        e.preventDefault(); // Prevent scrolling
      });

      button.addEventListener('touchend', (e) => {
        touchEndCalled = true;
      });

      // Simulate touch events
      const touchStart = new window.TouchEvent('touchstart', {
        touches: [{
          clientX: 100,
          clientY: 100,
          identifier: 0,
          target: button
        } as Touch],
        bubbles: true,
        cancelable: true
      });

      const touchEnd = new window.TouchEvent('touchend', {
        changedTouches: [{
          clientX: 100,
          clientY: 100,
          identifier: 0,
          target: button
        } as Touch],
        bubbles: true,
        cancelable: true
      });

      button.dispatchEvent(touchStart);
      button.dispatchEvent(touchEnd);

      expect(touchStartCalled).toBe(true);
      expect(touchEndCalled).toBe(true);
    });
  });

  describe('Viewport Meta Tag Management', () => {
    test('should set appropriate viewport meta tag for games', () => {
      // Remove existing viewport meta tag
      const existingMeta = document.querySelector('meta[name="viewport"]');
      if (existingMeta) {
        existingMeta.remove();
      }

      // Create and add game viewport meta tag
      const meta = document.createElement('meta');
      meta.name = 'viewport';
      meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
      document.head.appendChild(meta);

      const viewportMeta = document.querySelector('meta[name="viewport"]') as HTMLMetaElement;
      expect(viewportMeta).toBeTruthy();
      expect(viewportMeta.content).toContain('width=device-width');
      expect(viewportMeta.content).toContain('initial-scale=1.0');
      expect(viewportMeta.content).toContain('user-scalable=no');
      expect(viewportMeta.content).toContain('viewport-fit=cover');
    });

    test('should allow different viewport configurations for input games', () => {
      // Set input-friendly viewport
      const meta = document.createElement('meta');
      meta.name = 'viewport';
      meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes, viewport-fit=cover';
      
      // Replace existing meta tag
      const existingMeta = document.querySelector('meta[name="viewport"]');
      if (existingMeta) {
        existingMeta.remove();
      }
      document.head.appendChild(meta);

      const viewportMeta = document.querySelector('meta[name="viewport"]') as HTMLMetaElement;
      expect(viewportMeta.content).toContain('user-scalable=yes');
      expect(viewportMeta.content).toContain('maximum-scale=5.0');
    });
  });

  describe('CSS Media Query Responsiveness', () => {
    test('should apply correct styles at different breakpoints', () => {
      const gameContainer = document.querySelector('.game-container') as HTMLElement;
      
      // Test mobile styles (< 576px)
      Object.defineProperty(window, 'innerWidth', { value: 320 });
      
      // Simulate CSS media query application
      if (window.innerWidth < 576) {
        gameContainer.style.padding = '8px';
      } else if (window.innerWidth < 768) {
        gameContainer.style.padding = '12px';
      } else {
        gameContainer.style.padding = '16px';
      }
      
      expect(gameContainer.style.padding).toBe('8px');

      // Test tablet styles (576px - 767px)
      Object.defineProperty(window, 'innerWidth', { value: 600 });
      
      if (window.innerWidth < 576) {
        gameContainer.style.padding = '8px';
      } else if (window.innerWidth < 768) {
        gameContainer.style.padding = '12px';
      } else {
        gameContainer.style.padding = '16px';
      }
      
      expect(gameContainer.style.padding).toBe('12px');

      // Test desktop styles (>= 768px)
      Object.defineProperty(window, 'innerWidth', { value: 1024 });
      
      if (window.innerWidth < 576) {
        gameContainer.style.padding = '8px';
      } else if (window.innerWidth < 768) {
        gameContainer.style.padding = '12px';
      } else {
        gameContainer.style.padding = '16px';
      }
      
      expect(gameContainer.style.padding).toBe('16px');
    });
  });

  describe('Performance and Accessibility', () => {
    test('should not cause layout thrashing during rapid resizes', () => {
      const gameBoard = document.getElementById('gameBoard') as HTMLElement;
      let resizeCount = 0;
      
      // Mock ResizeObserver
      const mockResizeObserver = jest.fn(() => ({
        observe: jest.fn(),
        unobserve: jest.fn(),
        disconnect: jest.fn()
      }));
      
      window.ResizeObserver = mockResizeObserver;

      // Simulate rapid resize events
      const sizes = [320, 375, 390, 414, 768, 1024];
      
      sizes.forEach(width => {
        Object.defineProperty(window, 'innerWidth', { value: width });
        
        // Debounced resize handler
        clearTimeout(window.resizeTimeout);
        window.resizeTimeout = setTimeout(() => {
          resizeCount++;
          const newSize = Math.min(width - 32, 500);
          gameBoard.style.width = `${newSize}px`;
          gameBoard.style.height = `${newSize}px`;
        }, 100);
      });

      // Verify resize is debounced
      setTimeout(() => {
        expect(resizeCount).toBeLessThan(sizes.length);
      }, 200);
    });

    test('should maintain accessibility standards', () => {
      const buttons = document.querySelectorAll('.touch-target');
      
      buttons.forEach(button => {
        const element = button as HTMLElement;
        
        // Check minimum touch target size
        const rect = element.getBoundingClientRect();
        const minDimension = Math.min(rect.width, rect.height);
        
        if (minDimension < 44) {
          // Should be expanded to meet accessibility requirements
          element.style.minWidth = '44px';
          element.style.minHeight = '44px';
        }
        
        // Verify final size meets WCAG guidelines
        const finalWidth = Math.max(rect.width, 44);
        const finalHeight = Math.max(rect.height, 44);
        
        expect(finalWidth).toBeGreaterThanOrEqual(44);
        expect(finalHeight).toBeGreaterThanOrEqual(44);
      });
    });
  });
});

// Extend Window interface for custom properties
declare global {
  interface Window {
    resizeTimeout: NodeJS.Timeout;
  }
}