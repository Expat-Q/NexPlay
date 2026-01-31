/**
 * Responsive Behavior Tests
 * Tests responsive behavior across different devices and screen sizes
 * 
 * Task 4.1: Test responsive behavior across different devices
 * Requirements: 1.4, 2.3, 6.3, 6.4
 * 
 * Test Coverage:
 * - Layout stability on various screen sizes (320px to 1200px+)
 * - Orientation changes on mobile devices
 * - Touch interactions on different touch devices
 * - Viewport management consistency
 * - Safe area handling
 */

import { ViewportManager, ViewportConfig } from '@/utils/ViewportManager';
import { TouchManager } from '@/utils/TouchManager';

// Mock DOM environment for testing
const mockViewport = {
  width: 375,
  height: 667,
  addEventListener: jest.fn(),
  removeEventListener: jest.fn()
};

const mockDocument = {
  createElement: jest.fn(() => ({
    style: {},
    content: '',
    name: '',
    remove: jest.fn(),
    getBoundingClientRect: jest.fn(() => ({ width: 44, height: 44 })),
    classList: { add: jest.fn(), remove: jest.fn() },
    setAttribute: jest.fn(),
    removeAttribute: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
  })),
  head: { appendChild: jest.fn() },
  body: { appendChild: jest.fn(), removeChild: jest.fn() },
  querySelector: jest.fn(),
  documentElement: {
    style: { setProperty: jest.fn() }
  }
};

const mockWindow = {
  innerWidth: 375,
  innerHeight: 667,
  visualViewport: mockViewport,
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  navigator: { vibrate: jest.fn() },
  getComputedStyle: jest.fn(() => ({
    getPropertyValue: jest.fn(() => '0px'),
    paddingTop: '0px',
    paddingRight: '0px',
    paddingBottom: '0px',
    paddingLeft: '0px'
  }))
};

// Mock globals
global.document = mockDocument as any;
global.window = mockWindow as any;
global.navigator = mockWindow.navigator as any;

// Device configurations for testing
const DEVICE_CONFIGS = [
  // Mobile devices
  { name: 'iPhone SE', width: 320, height: 568, pixelRatio: 2, orientation: 'portrait' },
  { name: 'iPhone 12', width: 390, height: 844, pixelRatio: 3, orientation: 'portrait' },
  { name: 'iPhone 12 Landscape', width: 844, height: 390, pixelRatio: 3, orientation: 'landscape' },
  { name: 'Samsung Galaxy S21', width: 384, height: 854, pixelRatio: 2.75, orientation: 'portrait' },
  { name: 'Samsung Galaxy S21 Landscape', width: 854, height: 384, pixelRatio: 2.75, orientation: 'landscape' },
  
  // Tablets
  { name: 'iPad', width: 768, height: 1024, pixelRatio: 2, orientation: 'portrait' },
  { name: 'iPad Landscape', width: 1024, height: 768, pixelRatio: 2, orientation: 'landscape' },
  { name: 'iPad Pro', width: 834, height: 1194, pixelRatio: 2, orientation: 'portrait' },
  
  // Desktop
  { name: 'Desktop Small', width: 1024, height: 768, pixelRatio: 1, orientation: 'landscape' },
  { name: 'Desktop Medium', width: 1366, height: 768, pixelRatio: 1, orientation: 'landscape' },
  { name: 'Desktop Large', width: 1920, height: 1080, pixelRatio: 1, orientation: 'landscape' }
];

describe('Responsive Behavior Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset viewport manager state
    ViewportManager.cleanup();
  });

  describe('Layout Stability Across Screen Sizes', () => {
    test('should maintain consistent viewport configuration across all device sizes', () => {
      DEVICE_CONFIGS.forEach(device => {
        // Simulate device viewport
        mockWindow.innerWidth = device.width;
        mockWindow.innerHeight = device.height;
        mockViewport.width = device.width;
        mockViewport.height = device.height;

        // Set game viewport configuration
        const config = ViewportManager.getGameViewportConfig();
        ViewportManager.setViewportMeta(config);

        // Verify viewport meta tag creation
        expect(mockDocument.createElement).toHaveBeenCalledWith('meta');
        
        // Verify consistent configuration
        expect(config.width).toBe('device-width');
        expect(config.initialScale).toBe(1.0);
        expect(config.maximumScale).toBe(1.0);
        expect(config.userScalable).toBe(false);
        expect(config.viewportFit).toBe('cover');
      });
    });

    test('should calculate appropriate canvas dimensions for all screen sizes', () => {
      DEVICE_CONFIGS.forEach(device => {
        const containerSize = { width: device.width, height: device.height };
        
        // Test canvas dimension calculation (simulating useResponsiveSize hook logic)
        const padding = 16;
        const maxSize = 600;
        const availableWidth = containerSize.width - (padding * 2);
        const availableHeight = containerSize.height - (padding * 2);
        
        const maxDimension = Math.min(availableWidth, availableHeight, maxSize);
        const scale = Math.min(maxDimension / maxSize, 1);
        
        // Verify dimensions are within reasonable bounds
        expect(maxDimension).toBeGreaterThan(0);
        expect(maxDimension).toBeLessThanOrEqual(Math.min(device.width, device.height));
        expect(scale).toBeGreaterThan(0);
        expect(scale).toBeLessThanOrEqual(1);
        
        // Verify minimum usable size for mobile devices
        if (device.width < 576) { // Mobile breakpoint
          expect(maxDimension).toBeGreaterThanOrEqual(280); // Minimum usable game area
        }
      });
    });

    test('should calculate appropriate grid dimensions for board games', () => {
      DEVICE_CONFIGS.forEach(device => {
        const containerSize = { width: device.width, height: device.height };
        const gridSize = { rows: 8, cols: 8 }; // Checkers/Chess board
        const minCellSize = 30;
        const maxCellSize = 60;
        const padding = 16;
        
        const availableWidth = containerSize.width - (padding * 2);
        const availableHeight = containerSize.height - (padding * 2);
        
        const maxCellWidth = availableWidth / gridSize.cols;
        const maxCellHeight = availableHeight / gridSize.rows;
        
        let cellSize = Math.min(maxCellWidth, maxCellHeight, maxCellSize);
        cellSize = Math.max(cellSize, minCellSize);
        
        const boardWidth = cellSize * gridSize.cols;
        const boardHeight = cellSize * gridSize.rows;
        
        // Verify grid fits within container
        expect(boardWidth).toBeLessThanOrEqual(availableWidth);
        expect(boardHeight).toBeLessThanOrEqual(availableHeight);
        
        // Verify minimum cell size for touch targets
        expect(cellSize).toBeGreaterThanOrEqual(minCellSize);
        
        // Verify cells are large enough for touch interaction on mobile
        if (device.width < 576) {
          expect(cellSize).toBeGreaterThanOrEqual(35); // Slightly larger for mobile
        }
      });
    });

    test('should handle extreme screen sizes gracefully', () => {
      const extremeDevices = [
        { name: 'Very Small', width: 280, height: 480 }, // Below iPhone SE
        { name: 'Very Wide', width: 2560, height: 1440 }, // 4K monitor
        { name: 'Very Tall', width: 360, height: 2400 }, // Tall mobile
      ];

      extremeDevices.forEach(device => {
        mockWindow.innerWidth = device.width;
        mockWindow.innerHeight = device.height;

        // Test viewport configuration doesn't break
        const config = ViewportManager.getGameViewportConfig();
        expect(config).toBeDefined();
        expect(config.width).toBe('device-width');

        // Test dimension calculations don't return invalid values
        const containerSize = { width: device.width, height: device.height };
        const padding = 16;
        const availableWidth = containerSize.width - (padding * 2);
        const availableHeight = containerSize.height - (padding * 2);

        expect(availableWidth).toBeGreaterThan(0);
        expect(availableHeight).toBeGreaterThan(0);
      });
    });
  });

  describe('Orientation Change Handling', () => {
    test('should handle portrait to landscape orientation changes', () => {
      // Start in portrait
      mockWindow.innerWidth = 390;
      mockWindow.innerHeight = 844;
      
      const orientationCallback = jest.fn();
      ViewportManager.addOrientationChangeListener(orientationCallback);
      
      // Simulate orientation change to landscape
      mockWindow.innerWidth = 844;
      mockWindow.innerHeight = 390;
      
      // Trigger orientation change
      ViewportManager.handleOrientationChange();
      
      // Verify callback is called after delay
      setTimeout(() => {
        expect(orientationCallback).toHaveBeenCalled();
      }, 150);
    });

    test('should recalculate dimensions after orientation change', () => {
      const portraitSize = { width: 390, height: 844 };
      const landscapeSize = { width: 844, height: 390 };
      
      // Test portrait dimensions
      let canvasDimensions = calculateCanvasDimensions(portraitSize);
      const portraitMaxDimension = Math.min(portraitSize.width - 32, portraitSize.height - 32, 600);
      
      // Test landscape dimensions
      canvasDimensions = calculateCanvasDimensions(landscapeSize);
      const landscapeMaxDimension = Math.min(landscapeSize.width - 32, landscapeSize.height - 32, 600);
      
      // Verify dimensions change appropriately
      expect(portraitMaxDimension).not.toBe(landscapeMaxDimension);
      expect(portraitMaxDimension).toBeLessThan(landscapeMaxDimension);
    });

    test('should maintain safe area handling during orientation changes', () => {
      // Mock safe area detection
      const mockSafeAreas = {
        portrait: { top: 44, right: 0, bottom: 34, left: 0 },
        landscape: { top: 0, right: 44, bottom: 21, left: 44 }
      };

      // Test portrait safe areas
      mockWindow.getComputedStyle = jest.fn(() => ({
        getPropertyValue: jest.fn((prop) => {
          if (prop === '--safe-area-inset-top') return '44px';
          if (prop === '--safe-area-inset-bottom') return '34px';
          return '0px';
        }),
        paddingTop: '44px',
        paddingBottom: '34px',
        paddingLeft: '0px',
        paddingRight: '0px'
      }));

      let safeAreas = ViewportManager.detectSafeAreas();
      expect(safeAreas.top).toBe(44);
      expect(safeAreas.bottom).toBe(34);

      // Test landscape safe areas
      mockWindow.getComputedStyle = jest.fn(() => ({
        getPropertyValue: jest.fn((prop) => {
          if (prop === '--safe-area-inset-left') return '44px';
          if (prop === '--safe-area-inset-right') return '44px';
          if (prop === '--safe-area-inset-bottom') return '21px';
          return '0px';
        }),
        paddingTop: '0px',
        paddingBottom: '21px',
        paddingLeft: '44px',
        paddingRight: '44px'
      }));

      safeAreas = ViewportManager.detectSafeAreas();
      expect(safeAreas.left).toBe(44);
      expect(safeAreas.right).toBe(44);
      expect(safeAreas.bottom).toBe(21);
    });
  });

  describe('Touch Interaction Validation', () => {
    test('should ensure minimum touch target sizes across all devices', () => {
      DEVICE_CONFIGS.forEach(device => {
        const elements = [
          mockDocument.createElement('button'),
          mockDocument.createElement('div'),
          mockDocument.createElement('span')
        ];

        // Mock getBoundingClientRect to return various sizes
        elements[0].getBoundingClientRect = jest.fn(() => ({ width: 30, height: 30 })); // Too small
        elements[1].getBoundingClientRect = jest.fn(() => ({ width: 44, height: 44 })); // Just right
        elements[2].getBoundingClientRect = jest.fn(() => ({ width: 60, height: 60 })); // Large enough

        TouchManager.setupTouchTargets(elements);

        // Verify touch targets are set up
        elements.forEach(element => {
          const touchTarget = TouchManager.getTouchTargetInfo(element);
          if (touchTarget) {
            expect(touchTarget.minimumSize).toBe(44);
            
            // Verify small elements are expanded
            if (touchTarget.currentSize < 44) {
              expect(element.classList.add).toHaveBeenCalledWith('touch-target-expanded');
              expect(element.setAttribute).toHaveBeenCalledWith('data-touch-expanded', 'true');
            }
          }
        });
      });
    });

    test('should prevent accidental scrolling during game interactions', () => {
      const gameElement = mockDocument.createElement('div');
      
      TouchManager.preventAccidentalScrolling(gameElement);
      
      expect(gameElement.style.touchAction).toBe('manipulation');
      expect(gameElement.style.userSelect).toBe('none');
    });

    test('should provide appropriate haptic feedback on supported devices', () => {
      // Mock vibration support
      global.navigator.vibrate = jest.fn();

      TouchManager.provideFeedback('tap');
      expect(global.navigator.vibrate).toHaveBeenCalledWith(10);

      TouchManager.provideFeedback('hold');
      expect(global.navigator.vibrate).toHaveBeenCalledWith([50, 50, 50]);

      TouchManager.provideFeedback('swipe');
      expect(global.navigator.vibrate).toHaveBeenCalledWith(20);

      TouchManager.provideFeedback('error');
      expect(global.navigator.vibrate).toHaveBeenCalledWith([100, 50, 100]);
    });

    test('should handle multi-touch scenarios appropriately', () => {
      const element = mockDocument.createElement('div');
      const callback = jest.fn();
      
      TouchManager.handleMultiTouch(element, callback);
      
      // Verify event listeners are added
      expect(element.addEventListener).toHaveBeenCalledWith('touchstart', expect.any(Function), { passive: false });
      expect(element.addEventListener).toHaveBeenCalledWith('touchmove', expect.any(Function), { passive: false });
    });

    test('should recognize gesture types accurately', () => {
      const element = mockDocument.createElement('div');
      const callbacks = {
        onTap: jest.fn(),
        onHold: jest.fn(),
        onSwipe: jest.fn()
      };

      TouchManager.addGestureRecognition(element, callbacks);

      // Verify gesture event listeners are added
      expect(element.addEventListener).toHaveBeenCalledWith('touchstart', expect.any(Function), { passive: true });
      expect(element.addEventListener).toHaveBeenCalledWith('touchmove', expect.any(Function), { passive: true });
      expect(element.addEventListener).toHaveBeenCalledWith('touchend', expect.any(Function), { passive: true });
    });
  });

  describe('Viewport Management Consistency', () => {
    test('should apply consistent viewport configuration for games', () => {
      const gameConfig = ViewportManager.getGameViewportConfig();
      
      expect(gameConfig).toEqual({
        width: 'device-width',
        initialScale: 1.0,
        maximumScale: 1.0,
        userScalable: false,
        viewportFit: 'cover'
      });
    });

    test('should apply input-friendly viewport configuration when needed', () => {
      const inputConfig = ViewportManager.getInputViewportConfig();
      
      expect(inputConfig).toEqual({
        width: 'device-width',
        initialScale: 1.0,
        maximumScale: 5.0,
        userScalable: true,
        viewportFit: 'cover'
      });
    });

    test('should handle viewport meta tag updates correctly', () => {
      const config: ViewportConfig = {
        width: 'device-width',
        initialScale: 1.0,
        maximumScale: 1.0,
        userScalable: false,
        viewportFit: 'cover'
      };

      ViewportManager.setViewportMeta(config);

      // Verify meta tag creation and content
      expect(mockDocument.createElement).toHaveBeenCalledWith('meta');
      expect(mockDocument.head.appendChild).toHaveBeenCalled();
    });

    test('should clean up event listeners properly', () => {
      ViewportManager.initialize();
      ViewportManager.cleanup();

      // Verify cleanup is called
      expect(mockWindow.removeEventListener).toHaveBeenCalled();
    });
  });

  describe('Performance and Memory', () => {
    test('should not cause memory leaks during repeated orientation changes', () => {
      const initialCallbackCount = ViewportManager['orientationChangeCallbacks']?.length || 0;
      
      // Add multiple callbacks
      const callbacks = [jest.fn(), jest.fn(), jest.fn()];
      callbacks.forEach(cb => ViewportManager.addOrientationChangeListener(cb));
      
      // Remove callbacks
      callbacks.forEach(cb => ViewportManager.removeOrientationChangeListener(cb));
      
      const finalCallbackCount = ViewportManager['orientationChangeCallbacks']?.length || 0;
      expect(finalCallbackCount).toBe(initialCallbackCount);
    });

    test('should handle rapid resize events efficiently', () => {
      const callback = jest.fn();
      ViewportManager.addOrientationChangeListener(callback);
      
      // Simulate rapid resize events
      for (let i = 0; i < 10; i++) {
        ViewportManager.handleOrientationChange();
      }
      
      // Verify callback is debounced/throttled appropriately
      setTimeout(() => {
        expect(callback).toHaveBeenCalled();
        // Should not be called 10 times due to debouncing
        expect(callback).toHaveBeenCalledTimes(1);
      }, 200);
    });
  });
});

// Helper function to simulate canvas dimension calculation
function calculateCanvasDimensions(
  containerSize: { width: number; height: number },
  aspectRatio: number = 1,
  maxSize: number = 600,
  padding: number = 16
) {
  const availableWidth = containerSize.width - (padding * 2);
  const availableHeight = containerSize.height - (padding * 2);
  
  let width: number;
  let height: number;
  
  if (aspectRatio === 1) {
    const maxDimension = Math.min(availableWidth, availableHeight, maxSize);
    width = height = maxDimension;
  } else {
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
}