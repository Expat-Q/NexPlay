import os
from PIL import Image

IMG_PATH = r"C:\Users\HomePC\.gemini\antigravity\brain\16a024a9-1021-42b6-a3e9-bffefd04e6f9\.user_uploaded\media_1787053231604.jpg"
OUTPUT_DIR = r"c:\Users\HomePC\Downloads\base-miniapp v2\public\assets\cartoon_ui"

os.makedirs(OUTPUT_DIR, exist_ok=True)

COLORS = [
    {"name": "blue", "x_range": (14, 306), "y_range": (56, 354)},
    {"name": "green", "x_range": (320, 612), "y_range": (56, 354)},
    {"name": "yellow", "x_range": (14, 306), "y_range": (368, 664)},
    {"name": "red", "x_range": (320, 612), "y_range": (368, 664)},
    {"name": "pink", "x_range": (14, 306), "y_range": (678, 974)},
    {"name": "purple", "x_range": (320, 612), "y_range": (678, 974)},
]

ICON_NAMES = [
    ["play", "forward", "backward", "pause", "power"],
    ["settings", "undo", "refresh", "menu", "speaker"],
    ["close", "check", "volume", "music", "vibration"],
    ["gamepad", "cart", "trophy", "home", "camera"],
    ["star", "mail", "info", "help", "video"],
]

def make_clean_circular_button(img):
    img = img.convert("RGBA")
    w, h = img.size
    
    # Clean circular mask centered on the button
    cx, cy = w / 2.0, h / 2.0
    r = min(w, h) / 2.0 - 2.0  # slight inset to cut any neighboring bleed
    
    pixels = img.load()
    for y in range(h):
        for x in range(w):
            r_val, g_val, b_val, a_val = pixels[x, y]
            dist = ((x - cx)**2 + (y - cy)**2)**0.5
            
            # If outside circular button radius or pure white background
            if dist > r:
                pixels[x, y] = (255, 255, 255, 0)
            elif (r_val > 240 and g_val > 240 and b_val > 240) and dist > r * 0.75:
                # White background padding outside the colored button
                pixels[x, y] = (255, 255, 255, 0)
            elif dist > r - 1.5:
                # Anti-aliased feather edge
                factor = (r - dist) / 1.5
                pixels[x, y] = (r_val, g_val, b_val, int(a_val * max(0, min(1, factor))))

    # Trim empty borders
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    return img

def slice_all_buttons():
    src_img = Image.open(IMG_PATH)
    total_saved = 0

    for section in COLORS:
        c_name = section["name"]
        sec_dir = os.path.join(OUTPUT_DIR, c_name)
        os.makedirs(sec_dir, exist_ok=True)
        
        x0, x1 = section["x_range"]
        y0, y1 = section["y_range"]
        sec_w = x1 - x0
        sec_h = y1 - y0
        
        col_w = sec_w / 5.0
        row_h = sec_h / 5.0
        
        for r in range(5):
            for c in range(5):
                icon_name = ICON_NAMES[r][c]
                bx0 = int(x0 + c * col_w)
                by0 = int(y0 + r * row_h)
                bx1 = int(bx0 + col_w)
                by1 = int(by0 + row_h)
                
                button = src_img.crop((bx0, by0, bx1, by1))
                button_clean = make_clean_circular_button(button)
                
                out_path = os.path.join(sec_dir, f"{icon_name}.png")
                button_clean.save(out_path, "PNG")
                total_saved += 1
                
    print(f"Successfully sliced {total_saved} clean cartoon buttons into {OUTPUT_DIR}")

if __name__ == "__main__":
    slice_all_buttons()
