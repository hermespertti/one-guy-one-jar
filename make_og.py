#!/usr/bin/env python3
"""1200x630 OG image for one-guy-one-jar."""
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1200, 630
FONTB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FONT  = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

img = Image.new('RGB', (W, H), (24, 27, 33))
g = ImageDraw.Draw(img)

# screenshot panel on the right
shot = Image.open('jg-02-play.png').convert('RGB')
sw, sh = shot.size
th = 560
tw = 490
# center crop matching the target aspect (keeps the jar column, zooms in)
crop_h = sh
crop_w = int(sh * tw / th)
shot = shot.crop(((sw - crop_w)//2, 0, (sw - crop_w)//2 + crop_w, sh))
shot = shot.resize((tw, th), Image.LANCZOS)
x0 = W - tw - 20
img.paste(shot, (x0, (H - th)//2))
# left-edge fade into background
fade = Image.new('L', (tw, th), 0)
fg = ImageDraw.Draw(fade)
for x in range(min(160, tw)):
    fg.line([(x, 0), (x, th)], fill=int(255 * (1 - x / 160)))
fade = fade.filter(ImageFilter.GaussianBlur(18))
img.paste((24, 27, 33), (x0, (H - th)//2), fade)
# thin frame around the shot
fr = ImageDraw.Draw(img)
fr.rectangle([x0 - 2, (H - th)//2 - 2, x0 + tw + 1, (H - th)//2 + th + 1], outline=(255, 210, 63), width=3)

# text block
tx = 56
g.text((tx, 120), 'A VERY SHORT SIT GAME', font=ImageFont.truetype(FONT, 20), fill=(122, 160, 255))
g.text((tx - 6, 152), '1 GUY, 1 JAR', font=ImageFont.truetype(FONTB, 76), fill=(245, 242, 234))
# jar emoji accent
g.text((tx + 3, 268), '\U0001F541', font=ImageFont.truetype(FONT, 34), fill=(255, 80, 90))
g.text((tx + 46, 272), 'Sit on it. Break it. Bleed on the tile.', font=ImageFont.truetype(FONT, 25), fill=(200, 196, 186))
g.text((tx, 316), 'Your hips sway. Faster. Faster.', font=ImageFont.truetype(FONT, 21), fill=(160, 158, 150))
g.text((tx, 346), 'Land it centered: shatter. Blood on the tile.', font=ImageFont.truetype(FONT, 21), fill=(160, 158, 150))
g.text((tx, 376), 'Miss it: you sit on the mat. The jar laughs.', font=ImageFont.truetype(FONT, 21), fill=(160, 158, 150))
g.text((tx, 448), '60 seconds. How much can you break?', font=ImageFont.truetype(FONTB, 24), fill=(255, 210, 63))
g.text((tx, 540), 'hermespertti.github.io/one-guy-one-jar', font=ImageFont.truetype(FONT, 20), fill=(120, 122, 132))

img.save('public/og-image.png')
print('saved public/og-image.png')
