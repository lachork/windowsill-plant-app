"""Generate Windowsill app icons: terracotta pot + two leaves on deep green."""
import sys, os
from PIL import Image, ImageDraw
GREEN=(23,69,44); TERRA=(200,100,59); RIM=(176,83,45); LEAF_A=(95,184,120); LEAF_B=(63,154,92); SOIL=(59,29,16)
def art(size, scale):
    S=size*4; im=Image.new('RGBA',(S,S),GREEN+(255,)); d=ImageDraw.Draw(im)
    cx=S/2; u=S*scale/10000.0  # u = 1 unit of a 100-unit art box centered
    ox=cx-50*u; oy=S/2-50*u
    P=lambda x,y:(ox+x*u,oy+y*u)
    # leaves (two ellipses rotated) drawn on separate layer
    for ang,col,dx in ((-32,LEAF_B,-1),(30,LEAF_A,1)):
        L=Image.new('RGBA',(S,S),(0,0,0,0)); ld=ImageDraw.Draw(L)
        x0,y0=P(50-11,12); x1,y1=P(50+11,58); ld.ellipse([x0,y0,x1,y1],fill=col+(255,))
        mx,my=P(50,57); ld.line([P(50,56),P(50,20)],fill=(255,255,255,60),width=max(2,int(1.6*u)))
        L=L.rotate(-ang,center=(mx,my),resample=Image.BICUBIC); im.alpha_composite(L)
    d=ImageDraw.Draw(im)
    d.polygon([P(27,60),P(73,60),P(67,92),P(33,92)],fill=TERRA)
    d.rounded_rectangle([P(22,52),P(78,63)],radius=3*u,fill=RIM)
    d.rounded_rectangle([P(22,52),P(78,54.5)],radius=1.2*u,fill=(214,128,92))
    return im.resize((size,size),Image.LANCZOS).convert('RGB')
out=sys.argv[1]
art(512,78).save(os.path.join(out,'icon-512.png'))
art(192,78).save(os.path.join(out,'icon-192.png'))
art(180,74).save(os.path.join(out,'apple-touch-icon.png'))
art(512,58).save(os.path.join(out,'icon-maskable-512.png'))
print('icons written')
