"""Regenerate the original graphics with Pillow and Microsoft YaHei / Segoe UI fonts."""
from pathlib import Path
import os
from PIL import Image, ImageDraw, ImageFont
out = Path(__file__).resolve().parents[1] / "share"
fonts = Path(os.environ.get("SHARE_FONTS","C:/Windows/Fonts"))
bg, face, white, mint = "#122d29", "#173a33", "#d8f2e6", "#72e7b1"

def icon(size, rounded=False):
    image = Image.new("RGBA",(2*size,2*size),(0,0,0,0) if rounded else bg)
    d=ImageDraw.Draw(image)
    k=size/256
    def point(p): return tuple(round(x*k) for x in p)
    def line(pts,fill,width):
        pts=list(map(point,pts))
        w=round(width*k)
        d.line(pts,fill=fill,width=w,joint="curve")
        for x,y in pts:
            r=w/2
            d.ellipse((x-r,y-r,x+r,y+r),fill=fill)
    if rounded:
        d.rounded_rectangle((0,0,2*size-1,2*size-1),radius=round(100*k),fill=bg)
    hull=[(256,95),(398,177),(398,341),(256,423),(114,341),(114,177)]
    d.polygon(list(map(point,hull)),fill=face)
    line(hull+[hull[0]],white,14)
    line([(114,177),(256,259),(398,177)],white,14)
    line([(256,259),(256,423)],white,14)
    line([(191,133),(330,216),(330,291)],mint,16)
    d.ellipse((point((304,270)),point((356,322))),fill=bg)
    d.ellipse((point((311,277)),point((349,315))),fill=mint)
    return image.resize((size,size),Image.Resampling.LANCZOS)

square=icon(512).convert("RGB")
square.save(out/"icon-512.png",optimize=True)
square.resize((180,180),Image.Resampling.LANCZOS).save(out/"apple-touch-icon.png",optimize=True)
wide=Image.new("RGB",(1200,630),bg)
d=ImageDraw.Draw(wide)
for x in range(780,1150,34):
    for y in range(83,560,34):
        d.ellipse((x,y,x+2,y+2),fill="#2c5649")
d.line((68,60,1132,60),fill="#376054")
d.line((68,570,1132,570),fill="#376054")
def write(x,y,label,file,size,color):
    d.text((x,y),label,font=ImageFont.truetype(str(fonts/file),size),fill=color,anchor="lt")
write(74,102,"3D & ROBOTICS INSIGHTS","segoeuib.ttf",28,mint)
write(68,177,"三维与机器人","msyhbd.ttc",94,"#f5fbf8")
write(68,294,"技术观察","msyhbd.ttc",94,"#f5fbf8")
write(75,440,"三维视觉  /  机器人导航  /  具身智能","msyh.ttc",29,"#b3d7ca")
write(75,520,"wqs111000.github.io/3d-robotics-insights/","segoeui.ttf",24,mint)
badge=icon(380,rounded=True)
wide.paste(badge,(754,125),badge)
d.rounded_rectangle((754,125,1133,504),radius=74,outline="#477864",width=2)
wide.save(out/"cover-1200.png",optimize=True)
