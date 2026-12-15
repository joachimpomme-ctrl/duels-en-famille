# Icône Mash Potes : deux « potes » ronds (couleurs des joueurs 1 et 2) qui se tapent dans la main.
import cairocffi as cairo, math, sys
BG=(0x0f/255,0x12/255,0x26/255); OUT=(0x0a/255,0x0d/255,0x22/255)
def hexc(h):h=h.lstrip('#');return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
CY,YE,PK=hexc('39d3ff'),hexc('ffd23f'),hexc('ff4f8b')
def ombre(c,k):return tuple(x*k for x in c)
def dessine(S,zone=1.0,fond=True):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,S,S);g=cairo.Context(s)
    if fond:
        g.rectangle(0,0,S,S);r=cairo.RadialGradient(S*.5,S*.42,0,S*.5,S*.5,S*.72)
        r.add_color_stop_rgb(0,*hexc('1d2350'));r.add_color_stop_rgb(1,*BG);g.set_source(r);g.fill()
    g.translate(S/2,S/2);g.scale(S/1024*zone,S/1024*zone);g.translate(-512,-512)
    lw=26
    # ombres au sol
    for x in (300,724):
        g.save();g.translate(x,800);g.scale(1,.22);g.arc(0,0,170,0,2*math.pi);g.restore();g.set_source_rgba(0,0,0,.35);g.fill()
    def pote(x,y,c,sens):
        # bras levé vers le centre
        g.save();g.set_line_cap(cairo.LINE_CAP_ROUND)
        ax,ay=x+sens*95,y-95;hx,hy=512-sens*44,300
        g.move_to(ax,ay);g.curve_to(ax+sens*20,ay-90,hx-sens*70,hy+30,hx,hy)
        g.set_line_width(56+2*lw);g.set_source_rgb(*OUT);g.stroke_preserve();g.set_line_width(56);g.set_source_rgb(*c);g.stroke()
        g.arc(hx,hy,60,0,2*math.pi);g.set_source_rgb(*OUT);g.fill();g.arc(hx,hy,60-lw,0,2*math.pi);g.set_source_rgb(*c);g.fill()
        g.restore()
        # corps : une goutte bien ronde
        g.save();g.translate(x,y);g.scale(1,.94)
        g.arc(0,0,180,0,2*math.pi);g.restore();g.set_source_rgb(*OUT);g.fill()
        g.save();g.translate(x,y);g.scale(1,.94);g.arc(0,0,180-lw,0,2*math.pi);g.restore()
        lg=cairo.LinearGradient(x,y-180,x,y+180);lg.add_color_stop_rgb(0,*c);lg.add_color_stop_rgb(1,*ombre(c,.72));g.set_source(lg);g.fill()
        # reflet
        g.save();g.translate(x-sens*55,y-105);g.rotate(-sens*.5);g.scale(1,.55);g.arc(0,0,52,0,2*math.pi);g.restore();g.set_source_rgba(1,1,1,.35);g.fill()
        # yeux tournés vers l'autre
        for ex in (-48,52):
            px=x+ex+sens*22;py=y-20
            g.save();g.translate(px,py);g.scale(1,1.25);g.arc(0,0,34,0,2*math.pi);g.restore();g.set_source_rgb(1,1,1);g.fill()
            g.arc(px+sens*13,py+6,17,0,2*math.pi);g.set_source_rgb(*OUT);g.fill()
        # sourire
        g.set_line_cap(cairo.LINE_CAP_ROUND);g.set_line_width(18);g.set_source_rgb(*OUT)
        g.arc(x+sens*22,y+52,46,.25*math.pi,.75*math.pi);g.stroke()
    pote(300,610,CY,1);pote(724,610,YE,-1)
    # étincelle rose du « tope là »
    def etoile(cx,cy,R,r):
        g.new_path()
        for i in range(8):
            a=i*math.pi/4-math.pi/2;rr=R if i%2==0 else r;g.line_to(cx+rr*math.cos(a),cy+rr*math.sin(a))
        g.close_path()
    etoile(512,190,112,32);g.set_source_rgb(*OUT);g.set_line_width(2*lw);g.set_line_join(cairo.LINE_JOIN_ROUND);g.stroke_preserve();g.set_source_rgb(*PK);g.fill()
    for (dx,dy,R) in ((-150,160,34),(150,150,28)):
        etoile(512+dx,dy,R,R*.32);g.set_source_rgb(*PK);g.fill()
    return s
import os
D=sys.argv[1];os.makedirs(D,exist_ok=True)
dessine(512).write_to_png(D+'/icone-512.png')
dessine(192).write_to_png(D+'/icone-192.png')
dessine(180).write_to_png(D+'/icone-180.png')
dessine(512,zone=.78).write_to_png(D+'/icone-masquable-512.png')
dessine(64).write_to_png(D+'/icone-64.png')
