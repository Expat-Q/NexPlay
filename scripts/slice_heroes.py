import os
from PIL import Image

BRAIN_DIR = r"C:\Users\HomePC\.gemini\antigravity\brain\16a024a9-1021-42b6-a3e9-bffefd04e6f9"
BASE_DIR = r"c:\Users\HomePC\Downloads\base-miniapp v2\public\assets"

os.makedirs(os.path.join(BASE_DIR, "heroes"), exist_ok=True)
os.makedirs(os.path.join(BASE_DIR, "ui"), exist_ok=True)

def remove_dark_bg(img, threshold=30):
    img = img.convert("RGBA")
    datas = img.getdata()
    newData = []
    for item in datas:
        r, g, b, a = item
        brightness = (r + g + b) / 3.0
        if brightness < threshold:
            newData.append((r, g, b, 0))
        elif brightness < threshold + 35:
            alpha = int(255 * ((brightness - threshold) / 35.0))
            newData.append((r, g, b, min(a, alpha)))
        else:
            newData.append(item)
    img.putdata(newData)
    return img

def slice_heroes():
    img_path = os.path.join(BRAIN_DIR, "base_legends_heroes_1787062538849.jpg")
    img = Image.open(img_path)
    w, h = img.size
    
    # 3 heroes horizontally: Knight (left), Titan (center), Rogue (right)
    heroes = [
        {"name": "hero_knight", "box": (int(w*0.02), int(h*0.15), int(w*0.35), int(h*0.95))},
        {"name": "hero_titan", "box": (int(w*0.34), int(h*0.15), int(w*0.68), int(h*0.95))},
        {"name": "hero_rogue", "box": (int(w*0.67), int(h*0.15), int(w*0.98), int(h*0.95))},
    ]
    
    for h_data in heroes:
        crop = img.crop(h_data["box"])
        clean = remove_dark_bg(crop, threshold=25)
        bbox = clean.getbbox()
        if bbox:
            clean = clean.crop(bbox)
        out_path = os.path.join(BASE_DIR, "heroes", f"{h_data['name']}.png")
        clean.save(out_path, "PNG")
        print(f"Saved {out_path} ({clean.size})")

def save_chest():
    chest_path = os.path.join(BRAIN_DIR, "gold_treasure_chest_1787062582951.jpg")
    img = Image.open(chest_path)
    clean = remove_dark_bg(img, threshold=20)
    bbox = clean.getbbox()
    if bbox:
        clean = clean.crop(bbox)
    out_path = os.path.join(BASE_DIR, "ui", "treasure_chest.png")
    clean.save(out_path, "PNG")
    print(f"Saved {out_path} ({clean.size})")

if __name__ == "__main__":
    slice_heroes()
    save_chest()
