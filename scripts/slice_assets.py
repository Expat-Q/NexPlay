import os
from PIL import Image, ImageChops

BRAIN_DIR = r"C:\Users\HomePC\.gemini\antigravity\brain\16a024a9-1021-42b6-a3e9-bffefd04e6f9"
BASE_DIR = r"c:\Users\HomePC\Downloads\base-miniapp v2\public\assets"

def make_dirs():
    dirs = [
        "boards",
        "pieces/chess",
        "pieces/checkers",
        "pieces/ludo",
        "icons/nav",
        "icons/mode",
        "ui/buttons",
        "ui/hud",
        "splash",
    ]
    for d in dirs:
        os.makedirs(os.path.join(BASE_DIR, d), exist_ok=True)

def remove_dark_bg(img, threshold=35):
    """Make dark background transparent with smooth edge transition"""
    img = img.convert("RGBA")
    datas = img.getdata()
    newData = []
    for item in datas:
        r, g, b, a = item
        brightness = (r + g + b) / 3.0
        if brightness < threshold:
            # Fully transparent
            newData.append((r, g, b, 0))
        elif brightness < threshold + 30:
            # Smooth fade
            alpha = int(255 * ((brightness - threshold) / 30.0))
            newData.append((r, g, b, min(a, alpha)))
        else:
            newData.append(item)
    img.putdata(newData)
    return img

def slice_horizontal_row(img_path, names, output_dir, crop_box=None, make_transparent=True, threshold=35):
    img = Image.open(img_path)
    if crop_box:
        img = img.crop(crop_box)
    w, h = img.size
    count = len(names)
    slot_w = w / count
    
    for i, name in enumerate(names):
        box = (int(i * slot_w), 0, int((i + 1) * slot_w), h)
        piece = img.crop(box)
        if make_transparent:
            piece = remove_dark_bg(piece, threshold=threshold)
        # Trim transparent bounds
        bbox = piece.getbbox()
        if bbox:
            piece = piece.crop(bbox)
        out_path = os.path.join(BASE_DIR, output_dir, f"{name}.png")
        piece.save(out_path, "PNG")
        print(f"Saved {out_path} ({piece.size})")

def slice_chess_pieces():
    white_img = os.path.join(BRAIN_DIR, "chess_pieces_white_1786965589103.jpg")
    slice_horizontal_row(
        white_img,
        ["wK", "wQ", "wR", "wB", "wN", "wP"],
        "pieces/chess",
        crop_box=(30, 260, 970, 680),
        make_transparent=True,
        threshold=35
    )
    
    black_img = os.path.join(BRAIN_DIR, "chess_pieces_black_1786965767034.jpg")
    slice_horizontal_row(
        black_img,
        ["bK", "bQ", "bR", "bB", "bN", "bP"],
        "pieces/chess",
        crop_box=(30, 260, 970, 680),
        make_transparent=True,
        threshold=25
    )

def slice_checkers_pieces():
    img_path = os.path.join(BRAIN_DIR, "checkers_pieces_1786965786695.jpg")
    img = Image.open(img_path)
    w, h = img.size
    
    # 2x2 grid: top-left = light, top-right = light_king, bottom-left = dark, bottom-right = dark_king
    crops = {
        "light": (int(w*0.05), int(h*0.08), int(w*0.48), int(h*0.48)),
        "light_king": (int(w*0.52), int(h*0.05), int(w*0.95), int(h*0.48)),
        "dark": (int(w*0.05), int(h*0.52), int(w*0.48), int(h*0.95)),
        "dark_king": (int(w*0.52), int(h*0.50), int(w*0.95), int(h*0.95)),
    }
    for name, box in crops.items():
        piece = img.crop(box)
        piece = remove_dark_bg(piece, threshold=25)
        bbox = piece.getbbox()
        if bbox:
            piece = piece.crop(bbox)
        out_path = os.path.join(BASE_DIR, "pieces/checkers", f"{name}.png")
        piece.save(out_path, "PNG")
        print(f"Saved {out_path} ({piece.size})")

def slice_ludo_assets():
    # Tokens: blue, red, green, yellow (1024x1024)
    tokens_img = os.path.join(BRAIN_DIR, "ludo_tokens_1786965807063.jpg")
    slice_horizontal_row(
        tokens_img,
        ["token_blue", "token_red", "token_green", "token_yellow"],
        "pieces/ludo",
        crop_box=(40, 300, 960, 700),
        make_transparent=True,
        threshold=35
    )
    
    # Dice faces: 1, 2, 3, 4, 5, 6 (1264x848)
    dice_img = os.path.join(BRAIN_DIR, "dice_faces_1786965825976.jpg")
    slice_horizontal_row(
        dice_img,
        ["dice_1", "dice_2", "dice_3", "dice_4", "dice_5", "dice_6"],
        "pieces/ludo",
        crop_box=(30, 340, 1234, 660),
        make_transparent=True,
        threshold=35
    )

def copy_boards():
    chess_board = os.path.join(BRAIN_DIR, "chess_board_wood_1786965925296.jpg")
    img = Image.open(chess_board)
    img.save(os.path.join(BASE_DIR, "boards/chess_wood.png"), "PNG")
    print("Saved boards/chess_wood.png")
    
    ludo_board = os.path.join(BRAIN_DIR, "ludo_board_stylized_1786966018190.jpg")
    img = Image.open(ludo_board)
    img.save(os.path.join(BASE_DIR, "boards/ludo_board.png"), "PNG")
    print("Saved boards/ludo_board.png")

def slice_splashes():
    v_img = os.path.join(BRAIN_DIR, "victory_splash_1786966038765.jpg")
    img = Image.open(v_img)
    img.save(os.path.join(BASE_DIR, "splash/victory.png"), "PNG")
    print("Saved splash/victory.png")
    
    d_img = os.path.join(BRAIN_DIR, "defeat_splash_1786966053704.jpg")
    img = Image.open(d_img)
    img.save(os.path.join(BASE_DIR, "splash/defeat.png"), "PNG")
    print("Saved splash/defeat.png")
    
    vs_img = os.path.join(BRAIN_DIR, "vs_battle_graphic_1786966071791.jpg")
    img = Image.open(vs_img)
    img.save(os.path.join(BASE_DIR, "splash/vs.png"), "PNG")
    print("Saved splash/vs.png")

def slice_nav_and_mode_icons():
    # Nav icons (1264x848)
    nav_img = os.path.join(BRAIN_DIR, "game_nav_icons_1786966090377.jpg")
    slice_horizontal_row(
        nav_img,
        ["nav_home", "nav_games", "nav_battle", "nav_compete", "nav_profile"],
        "icons/nav",
        crop_box=(40, 300, 1224, 700),
        make_transparent=True,
        threshold=25
    )
    
    # Mode icons (1264x848)
    mode_img = os.path.join(BRAIN_DIR, "game_mode_icons_1786966110372.jpg")
    slice_horizontal_row(
        mode_img,
        ["mode_bot", "mode_live", "mode_invite"],
        "icons/mode",
        crop_box=(40, 240, 1224, 740),
        make_transparent=True,
        threshold=25
    )

def slice_buttons_and_hud():
    ui_img = os.path.join(BRAIN_DIR, "game_ui_buttons_1786966127081.jpg")
    img = Image.open(ui_img)
    w, h = img.size
    
    crops = {
        "ui/buttons/btn_start": (int(w*0.06), int(h*0.10), int(w*0.34), int(h*0.25)),
        "ui/buttons/btn_accept": (int(w*0.36), int(h*0.10), int(w*0.64), int(h*0.25)),
        "ui/buttons/btn_resign": (int(w*0.66), int(h*0.10), int(w*0.95), int(h*0.25)),
        "ui/hud/player_panel": (int(w*0.06), int(h*0.35), int(w*0.66), int(h*0.62)),
        "ui/hud/elo_badge": (int(w*0.70), int(h*0.36), int(w*0.94), int(h*0.62)),
        "ui/hud/chess_clock": (int(w*0.05), int(h*0.70), int(w*0.41), int(h*0.93)),
        "ui/hud/crown_badge": (int(w*0.44), int(h*0.72), int(w*0.68), int(h*0.92)),
        "ui/hud/combat_badge": (int(w*0.72), int(h*0.70), int(w*0.94), int(h*0.93)),
    }
    for name, box in crops.items():
        piece = img.crop(box)
        piece = remove_dark_bg(piece, threshold=25)
        bbox = piece.getbbox()
        if bbox:
            piece = piece.crop(bbox)
        out_path = os.path.join(BASE_DIR, f"{name}.png")
        piece.save(out_path, "PNG")
        print(f"Saved {out_path} ({piece.size})")

if __name__ == "__main__":
    make_dirs()
    slice_chess_pieces()
    slice_checkers_pieces()
    slice_ludo_assets()
    copy_boards()
    slice_splashes()
    slice_nav_and_mode_icons()
    slice_buttons_and_hud()
    print("ALL SPRITES SLICED AND UNPACKED SUCCESSFULLY!")
