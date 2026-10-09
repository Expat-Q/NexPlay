/**
 * High-Performance Client-Side Image Compressor & Validator for NexPlay
 * Automatically downsamples heavy 4K / mobile camera photos into lightweight WebP/JPEG assets
 */

export interface CompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  maxSizeBytes?: number; // Target max size (e.g. 1.5MB for banners, 500KB for avatars)
  outputFormat?: 'image/webp' | 'image/jpeg' | 'image/png';
}

export interface CompressedImageResult {
  dataUrl: string;
  blob: Blob;
  sizeBytes: number;
  sizeFormatted: string;
  originalSizeBytes: number;
  originalSizeFormatted: string;
  width: number;
  height: number;
  compressionRatio: string;
}

export const TOURNAMENT_BANNER_LIMITS: CompressionOptions = {
  maxWidth: 1200,
  maxHeight: 630,
  quality: 0.82,
  maxSizeBytes: 1.5 * 1024 * 1024, // 1.5 MB
  outputFormat: 'image/webp',
};

export const LOGO_AVATAR_LIMITS: CompressionOptions = {
  maxWidth: 400,
  maxHeight: 400,
  quality: 0.85,
  maxSizeBytes: 500 * 1024, // 500 KB
  outputFormat: 'image/webp',
};

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

/**
 * Compresses an image file client-side using HTML5 Canvas
 */
export async function compressImage(
  file: File,
  options: CompressionOptions = TOURNAMENT_BANNER_LIMITS
): Promise<CompressedImageResult> {
  const {
    maxWidth = 1200,
    maxHeight = 630,
    quality = 0.82,
    maxSizeBytes = 1.5 * 1024 * 1024,
    outputFormat = 'image/webp',
  } = options;

  const originalSizeBytes = file.size;

  // Enforce absolute raw file guard (15MB maximum before attempting client decode)
  if (originalSizeBytes > 15 * 1024 * 1024) {
    throw new Error(`File is too large (${formatBytes(originalSizeBytes)}). Maximum allowed raw file size is 15 MB.`);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();

      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calculate aspect ratio preserving downscaled dimensions
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to create canvas 2D rendering context'));
          return;
        }

        // Apply smooth bilinear image rendering
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        // Convert canvas to compressed Blob/DataURL
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Image compression failed'));
              return;
            }

            // Check if compressed size exceeds threshold
            if (blob.size > maxSizeBytes) {
              // Try higher compression fallback
              canvas.toBlob(
                (fallbackBlob) => {
                  if (!fallbackBlob) {
                    reject(new Error(`Compressed image exceeds maximum allowed limit (${formatBytes(maxSizeBytes)})`));
                    return;
                  }
                  finalizeResult(fallbackBlob, width, height);
                },
                outputFormat,
                0.65
              );
            } else {
              finalizeResult(blob, width, height);
            }
          },
          outputFormat,
          quality
        );

        function finalizeResult(finalBlob: Blob, finalWidth: number, finalHeight: number) {
          const blobReader = new FileReader();
          blobReader.onloadend = () => {
            const dataUrl = blobReader.result as string;
            const sizeBytes = finalBlob.size;
            const ratioPercent = Math.round((1 - sizeBytes / originalSizeBytes) * 100);
            const compressionRatio = ratioPercent > 0 ? `-${ratioPercent}%` : '0%';

            resolve({
              dataUrl,
              blob: finalBlob,
              sizeBytes,
              sizeFormatted: formatBytes(sizeBytes),
              originalSizeBytes,
              originalSizeFormatted: formatBytes(originalSizeBytes),
              width: finalWidth,
              height: finalHeight,
              compressionRatio,
            });
          };
          blobReader.readAsDataURL(finalBlob);
        }
      };

      img.onerror = () => reject(new Error('Failed to load image for processing'));
      img.src = e.target?.result as string;
    };

    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}
