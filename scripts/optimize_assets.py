import os
import glob
from PIL import Image

def optimize_all_images(base_dirs):
    total_orig = 0
    total_new = 0
    optimized_count = 0

    for base_dir in base_dirs:
        for root, _, files in os.walk(base_dir):
            for file in files:
                ext = os.path.splitext(file)[1].lower()
                if ext not in ('.png', '.jpg', '.jpeg'):
                    continue

                full_path = os.path.join(root, file)
                orig_size = os.path.getsize(full_path)
                total_orig += orig_size

                # Skip small files under 40 KB
                if orig_size < 40 * 1024:
                    total_new += orig_size
                    continue

                temp_path = full_path + '.tmp'

                try:
                    with Image.open(full_path) as img:
                        # Optional: limit oversized images to 1024px max dimension
                        w, h = img.size
                        max_dim = 1024
                        if max(w, h) > max_dim:
                            ratio = max_dim / max(w, h)
                            new_size = (int(w * ratio), int(h * ratio))
                            img = img.resize(new_size, Image.Resampling.LANCZOS)

                        if ext in ('.jpg', '.jpeg'):
                            if img.mode != 'RGB':
                                img = img.convert('RGB')
                            img.save(temp_path, 'JPEG', quality=82, optimize=True, progressive=True)

                        elif ext == '.png':
                            if img.mode in ('RGBA', 'LA') or (img.mode == 'P' and 'transparency' in img.info):
                                # Quantize RGBA with Fast Octree (256 colors)
                                q_img = img.quantize(colors=256, method=Image.Quantize.FASTOCTREE)
                                q_img.save(temp_path, 'PNG', optimize=True, compress_level=9)
                            else:
                                if img.mode != 'RGB' and img.mode != 'P':
                                    img = img.convert('RGB')
                                q_img = img.quantize(colors=256, method=Image.Quantize.MEDIANCUT)
                                q_img.save(temp_path, 'PNG', optimize=True, compress_level=9)

                    new_size = os.path.getsize(temp_path)
                    if new_size < orig_size:
                        os.replace(temp_path, full_path)
                        total_new += new_size
                        optimized_count += 1
                        saved_kb = (orig_size - new_size) / 1024
                        pct = ((orig_size - new_size) / orig_size) * 100
                        print(f"[OK] Optimized {file}: {orig_size/1024:.1f}KB -> {new_size/1024:.1f}KB (-{pct:.1f}%)")
                    else:
                        if os.path.exists(temp_path):
                            os.remove(temp_path)
                        total_new += orig_size

                except Exception as e:
                    if os.path.exists(temp_path):
                        os.remove(temp_path)
                    total_new += orig_size
                    print(f"[WARN] Skipped {file}: {e}")

    saved_mb = (total_orig - total_new) / (1024 * 1024)
    pct_total = ((total_orig - total_new) / total_orig) * 100 if total_orig > 0 else 0
    print("\n==================================================")
    print(f"Asset Optimization Complete!")
    print(f"Files Optimized: {optimized_count}")
    print(f"Initial Size:    {total_orig / (1024 * 1024):.2f} MB")
    print(f"Final Size:      {total_new / (1024 * 1024):.2f} MB")
    print(f"Total Reduced:   {saved_mb:.2f} MB (-{pct_total:.1f}%)")
    print("==================================================")

if __name__ == '__main__':
    target_dirs = [
        os.path.join(os.getcwd(), 'public', 'assets'),
        os.path.join(os.getcwd(), 'public', 'images')
    ]
    optimize_all_images(target_dirs)
