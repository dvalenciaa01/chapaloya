"""Placa madre del portafolio, modelada y animada con Blender por código.

Instalar:   pip install bpy pillow
Ver unos cuadros (rápido):   python placa.py img 0,26,120 test
Todos los cuadros (40 min):  python placa.py img all final
Datos para la web:           python placa.py data 0 datos
Convertir a la web:          python placa.py web 0 final

Para cambiar los textos de la placa: LAB (memorias), T (chips) y ST (pasos).
Las paradas de la cámara están en STOP y los cuadros entre ellas en LEG.
Si cambias la escena o la cámara hay que repetir los tres últimos comandos.
"""
import base64,glob,json,math,os,random,sys
import bpy,bmesh
from mathutils import Vector
W=os.path.dirname(os.path.abspath(__file__))
def lin(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1]
def reset(bg,strength=1.0,res=(960,540),spp=40):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles
    c.device='CPU';c.samples=spp;c.use_denoising=True;c.max_bounces=5;c.use_adaptive_sampling=True
    s.render.resolution_x,s.render.resolution_y=res;s.render.resolution_percentage=100
    s.view_settings.view_transform='Standard';s.render.use_persistent_data=True
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True
    n=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND');n.inputs[0].default_value=lin(bg);n.inputs[1].default_value=strength
    return s
def mat(name,hexa,rough=.5,metal=0,coat=0,emit=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree
    b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=lin(hexa);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Coat Weight'].default_value=coat
    if emit:b.inputs['Emission Color'].default_value=lin(hexa);b.inputs['Emission Strength'].default_value=emit
    return m
def text(s,size,loc,m,font='letras.ttf',ext=.05,rot=(0,0,0),bev=0,parent=None,align='CENTER'):
    c=bpy.data.curves.new('t','FONT');c.body=s;c.size=size;c.extrude=ext;c.bevel_depth=bev;c.align_x=align;c.align_y='CENTER'
    c.font=bpy.data.fonts.load(os.path.join(W,font),check_existing=True)
    o=bpy.data.objects.new('t',c);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=rot;c.materials.append(m)
    if parent:o.parent=parent
    return o
def area(loc,target,power,size,col='#ffffff'):
    d=bpy.data.lights.new('a','AREA');d.energy=power;d.size=size;d.color=lin(col)[:3];o=bpy.data.objects.new('a',d);bpy.context.collection.objects.link(o)
    o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
def ease(x):
    x=max(0,min(1,x));return 4*x**3 if x<.5 else 1-(-2*x+2)**3/2
def wire(pts,r,m,z=None,flat=False):
    c=bpy.data.curves.new('w','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=2
    sp=c.splines.new('POLY');sp.points.add(len(pts)-1)
    for p,q in zip(sp.points,pts):p.co=(*q,1)
    c.materials.append(m);o=bpy.data.objects.new('w',c);bpy.context.collection.objects.link(o);return o
def along(pts,s_):
    ls=[(Vector(b)-Vector(a)).length for a,b in zip(pts,pts[1:])];L=sum(ls);d=(s_%1)*L
    for a,b,l in zip(pts,pts[1:],ls):
        if d<=l:return Vector(a).lerp(Vector(b),d/l)
        d-=l
    return Vector(pts[-1])
def emp(loc=(0,0,0)):
    e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e);e.location=loc;return e
# Las piezas iguales comparten la misma malla: así se arma y se renderiza rápido
_C={}
def _mk(key,build,m,bev,seg):
    k=(key,m.name if m else '',bev)
    if k in _C:return _C[k]
    bm=bmesh.new();build(bm)
    if bev:
        ed=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>.6]
        bmesh.ops.bevel(bm,geom=ed,offset=bev,segments=seg,affect='EDGES',profile=.5,clamp_overlap=True)
    me=bpy.data.meshes.new('m')
    if bev:
        bm.normal_update();nn=[]
        bm.verts.ensure_lookup_table()
        for v in bm.verts:
            n=Vector((0,0,0))
            for f in v.link_faces:n+=f.normal*f.calc_area()**2
            nn.append(n.normalized() if n.length>1e-12 else v.normal.copy())
        for f in bm.faces:f.smooth=True
    bm.to_mesh(me);bm.free()
    if bev:me.normals_split_custom_set_from_vertices(nn)
    if m:me.materials.append(m)
    _C[k]=me;return me
def _ob(me,loc,rot,parent):
    o=bpy.data.objects.new('o',me);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=rot
    if parent:o.parent=parent
    return o
def box(sz,loc,m,bev=.04,rot=(0,0,0),parent=None):
    sz=tuple(round(v,4) for v in sz)
    def b(bm):
        bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=sz,verts=bm.verts)
    return _ob(_mk(('b',sz),b,m,min(bev,min(sz)*.45),3 if bev>.03 else 1),loc,rot,parent)
def cyl(r,h,loc,m,bev=.03,rot=(0,0,0),parent=None,v=48):
    r=round(r,4);h=round(h,4);bev=bev or .006
    def b(bm):bmesh.ops.create_cone(bm,cap_ends=True,segments=v,radius1=r,radius2=r,depth=h)
    return _ob(_mk(('c',r,h,v),b,m,min(bev,h*.45),3 if bev>.02 else 1),loc,rot,parent)
RES=(1600,900)
BG='#0A5A46'
s=reset('#EAFBF4',.5,RES,10);s.cycles.adaptive_threshold=.04
P=mat('pcb','#07614A',.6);next(x for x in P.node_tree.nodes if x.type=='BSDF_PRINCIPLED').inputs['Specular IOR Level'].default_value=.12;AU=mat('au','#F2B84B',.28,.85);TR=mat('tr','#2FA07F',.5);K=mat('k','#14171A',.4);G=mat('g','#3A4148',.45);AL=mat('al','#DDE3E6',.25,.9);W_=mat('w','#F4F8F6',.4);O=mat('o','#FF5B2E',.35);BL=mat('bl','#2F6BFF',.35);LI=mat('li','#D8FF5A',.35);SK=mat('sk','#8FD3BD',.6);DK=mat('dk','#08483A',.6)
box((160,160,.2),(0,0,-.1),P,0)
random.seed(5)
def chip(x,y,w,h,lab,size=.42,m=K,t=.34,col=None):
    box((w,h,t),(x,y,.08+t/2),m,.05)
    n=int(w/.2)
    for i in range(n):
        for sy in(-1,1):box((.08,.22,.06),(x-w/2+(i+.5)*w/n,y+sy*(h/2+.07),.05),AU,.01)
    n=int(h/.2)
    for i in range(n):
        for sx in(-1,1):box((.22,.08,.06),(x+sx*(w/2+.07),y-h/2+(i+.5)*h/n,.05),AU,.01)
    cyl(.06,.02,(x-w/2+.18,y+h/2-.18,.08+t),G,0,v=20)
    text(lab,size,(x,y,.085+t),col or W_,ext=.006)
def cap(x,y,m,r=.23,h=.72):cyl(r,h,(x,y,h/2+.02),m,.05,v=32);cyl(r*.78,.02,(x,y,h+.025),AL,0,v=32)
def smd(x,y,i=0):box((.3,.15,.12),(x,y,.06),[K,AU,W_][i%3],.02,rot=(0,0,(i%2)*math.pi/2))
def frame(x,y,w,h):# serigrafia
    for a,b,c,d in((x,y+h/2,w,.03),(x,y-h/2,w,.03),(x-w/2,y,.03,h),(x+w/2,y,.03,h)):box((c,d,.01),(a,b,.004),SK,0)
# ---------- CPU
box((3.5,3.5,.16),(0,0,.08),K,.08)
for i in range(16):
    for j in range(16):
        if max(abs(i-7.5),abs(j-7.5))>5.6:cyl(.05,.06,(-1.58+i*.21,-1.58+j*.21,.18),AU,0,v=12)
box((2.35,2.35,.3),(0,0,.31),AL,.12);text('DV',1.35,(0,0,.462),K,ext=.006)
frame(0,0,4.1,4.1)
chip(-4.0,-2.2,1.7,1.5,'BOT');chip(.7,-4.3,2.3,1.3,'DATOS');chip(4.5,-1.8,1.7,1.7,'CRM')
# disipador
box((2.7,2.7,.2),(6.0,4.7,.12),AL,.05)
for i in range(13):box((.07,2.6,.75),(4.75+i*.208,4.7,.55),AL,0)
cyl(1.22,.22,(6.0,4.7,1.02),K,.05);fan=emp((6.0,4.7,1.2))
for i in range(7):
    a=i*2*math.pi/7;box((.95,.42,.04),(math.cos(a)*.62,math.sin(a)*.62,0),W_,.015,rot=(.5,0,a),parent=fan)
cyl(.34,.42,(0,0,.05),O,.05,parent=fan)
# ---------- RAM = proyectos
LW=mat('lw','#FFFFFF',.5,emit=.35);RAMY=[4.2,5.2,6.2,7.2];LAB=['RESERVAS','CRM','CONSOLA','BOT'];ram=[]
for i,y in enumerate(RAMY):
    box((6.6,.36,.26),(0,y,.13),K,.04)
    for sx in(-1,1):box((.22,.42,.62),(sx*3.3,y,.31),W_,.05)
    e=emp((0,y,.2));c=[O,BL,W_,LI][i];lc=[W_,W_,K,K][i]
    box((6.0,.1,1.35),(0,0,.7),DK,.02,parent=e);box((5.8,.2,1.12),(0,0,.82),c,.06,parent=e)
    for q in range(26):box((.13,.115,.16),(-2.8+q*.224,0,.09),AU,0,parent=e)
    text(LAB[i],.86,(-2.65,-.106,.8),LW if lc is W_ else lc,ext=.008,rot=(math.pi/2,0,0),parent=e,align='LEFT')
    for q in range(3):box((.36,.03,.62),(1.55+q*.48,-.105,.82),K if c!=K else G,.01,parent=e)
    ram.append(e)
# ---------- tecnologias
TX,TY=13.5,2.2
T=[('JAVASCRIPT',-2.1,1.6,2.7,1.5,.46),('POSTGRES',1.6,1.75,2.5,1.8,.48),('SUPABASE',-2.0,-.75,2.5,1.9,.52),('NODE',1.05,-.7,1.6,1.6,.52),('SQL',3.3,-.6,1.4,1.4,.52),('CLOUDFLARE',-1.7,-3.1,3.0,1.4,.5),('CSS',1.6,-3.0,1.6,1.4,.52),('HTML',3.75,-2.9,1.5,1.4,.5)]
for q,(l,x,y,w,h,z) in enumerate(T):chip(TX+x,TY+y,w,h,l,z,m=[K,O,K,K,BL,K,LI,K][q],col=[W_,W_,LI,W_,W_,W_,K,W_][q],t=[.34,.5,.42,.34,.5,.34,.45,.34][q])
# ---------- proceso
PX,PY=13.5,-9.5
ST=[('1 ENTENDER',-1.75,2.5),('2 DISEÑAR',1.75,2.5),('3 CONSTRUIR',1.75,0),('4 PROBAR',-1.75,0),('5 PUBLICAR',-1.75,-2.5)]
OFFM=mat('ledoff','#24453C',.4);LED=[]
btns=[]
for i,(l,x,y) in enumerate(ST):
    x+=PX;y+=PY;box((2.7,1.55,.3),(x,y,.15),K,.08)
    e=emp((x,y,.3));box((2.4,1.25,.36),(0,0,.12),[O,BL,W_,LI,O][i],.1,parent=e);text(l,.43,(0,0,.305),[W_,W_,K,K,W_][i],ext=.006,parent=e);btns.append(e)
    m=mat('led%d'%i,'#D8FF5A',.3);b=next(z for z in m.node_tree.nodes if z.type=='BSDF_PRINCIPLED');b.inputs['Emission Color'].default_value=lin('#D8FF5A');LED.append(b)
    for q in range(3):cyl(.09,.16,(x+.65+q*.27,y-.95,.08),m,.03,v=24)
# ---------- puerto + cable
UX,UY=1.0,-14.5
box((3.0,1.9,1.5),(UX,UY,.75),AL,.08);box((2.45,.3,.95),(UX,UY-.88,.78),K,.05);box((2.0,.5,.22),(UX,UY-.72,.92),BL,.03)
text('PUERTO ABIERTO',.27,(UX,UY+.1,1.502),K,ext=.004)
plug=emp((UX,UY-1.0,.78))
box((2.2,1.2,.72),(0,-.35,0),AL,.05,parent=plug);box((2.7,1.9,1.2),(0,-1.75,0),O,.22,parent=plug);text('HOLA',.8,(0,-1.75,.605),W_,ext=.006,parent=plug)
for q in range(4):box((.9-.1*q,.16,.8-.09*q),(0,-2.85-q*.26,0),K,.06,parent=plug)
wp=[(0,-2.8,0)]+[(0+2.8*(q/24)**2*1.4,-2.8-q*.45,-.3*min(1,q/8)) for q in range(1,30)]
w=wire(wp,.24,K);w.parent=plug
PORTC=[(UX+4.2,UY,O),(UX+4.9,UY,BL),(UX+5.6,UY,O),(UX-3.2,UY+1.6,BL),(UX+3.4,UY+2,K)]
# ---------- pistas
R=[]
def bus(pts,n,sep,dx,dy):
    for i in range(n):
        o=(i-(n-1)/2)*sep;q=[(x+dx*o,y+dy*o,.02) for x,y in pts];wire(q,.035,AU if i%2 else TR);R.append([(x,y,.06) for x,y,z in q])
bus([(-1.75,-.6),(-2.6,-1.5),(-3.1,-2.2)],4,.2,.3,1)
bus([(-1.75,.7),(-3.4,.7),(-5.4,2.7),(-20,2.7)],4,.2,.35,1)
bus([(.3,-1.75),(.3,-2.8),(.7,-3.2),(.7,-3.5)],6,.2,1,0)
bus([(1.75,-.8),(2.9,-1.8),(3.6,-1.8)],4,.2,.35,1)
bus([(0,1.75),(0,4.0)],10,.24,1,0)
bus([(1.75,.7),(4.5,.7),(6.3,2.5),(9.9,2.5)],6,.2,-.35,1)
for x0,y0,x1,y1 in[(-.7,1.6,.3,1.75),(-.7,-.75,.2,-.75),(1.9,-.65,2.55,-.65),(-.15,-3.1,.75,-3.1),(2.45,-2.95,2.95,-2.95)]:bus([(TX+x0,TY+y0),(TX+x1,TY+(y0))],4,.2,0,1)
for x0,y0,y1 in[(-2.0,.8,.25),(1.2,.8,.15),(-1.8,-1.75,-2.35),(1.4,-1.55,-2.25),(3.4,-1.35,-2.15)]:bus([(TX+x0,TY+y0),(TX+x0,TY+y1)],4,.2,1,0)
bus([(TX-1.7,TY-3.85),(TX-1.7,TY-5.6),(PX-1.75,PY+3.6)],5,.2,1,0)
bus([(PX-.4,PY+2.5),(PX+.4,PY+2.5)],5,.18,0,1);bus([(PX+1.75,PY+1.7),(PX+1.75,PY+.8)],5,.18,1,0);bus([(PX+.4,PY),(PX-.4,PY)],5,.18,0,1);bus([(PX-1.75,PY-.8),(PX-1.75,PY-1.7)],5,.18,1,0)
bus([(PX-3.1,PY-2.5),(6.5,PY-2.5),(5.2,PY-3.6),(UX+.4,PY-3.6),(UX,PY-4.1)],6,.2,-.3,1)
bus([(.7,-5.0),(.7,-7.6),(-1.6,-10),(-1.6,-12.0),(.2,-13.55)],5,.2,1,0)
bus([(-4.9,-2.2),(-6.2,-2.2),(-9,-5.0),(-20,-5.0)],4,.2,-.3,1);bus([(5.4,-1.8),(6.6,-1.8),(8.6,-3.8),(9.6,-4.8),(9.6,-6.6)],4,.2,1,.4)
bus([(-3.4,5.6),(-8,5.6),(-11,8.6),(-24,8.6)],5,.2,-.3,1);bus([(TX+4.6,TY),(TX+7,TY),(TX+10,TY+3),(TX+22,TY+3)],5,.2,-.3,1);bus([(PX+3.1,PY),(PX+6,PY),(PX+9,PY-3),(PX+22,PY-3)],5,.2,.3,1)
# ---------- pequeños componentes, evitando zonas y pistas
Z=[(0,0,2.6,2.6),(6.0,4.7,1.9,1.9),(-5.5,-6,3.4,2.6),(-5.5,5,2.5,1.8),(UX-5,UY-2,3.4,4.5),(PX-6.5,PY,2.2,4),(-4,-2.2,1.4,1.3),(.7,-4.3,1.7,1.2),(4.5,-1.8,1.4,1.4),(0,5.7,4,2.2),(TX+.6,TY-.6,5,4),(PX,PY,3.4,4.2),(UX,UY-3,2.4,5.4),(UX+2.5,UY-8,5,5)]
def free(x,y,r=.45):
    if any(abs(x-a)<w+r*.4 and abs(y-b)<h+r*.4 for a,b,w,h in Z):return False
    for t in R:
        for a,b in zip(t,t[1:]):
            a,b=Vector(a[:2]),Vector(b[:2]);d=b-a;u=max(0,min(1,(Vector((x,y))-a).dot(d)/d.length_squared))
            if (a+d*u-Vector((x,y))).length<r:return False
    return True
for x,y,m in[(2.45,.0,BL),(2.45,-.6,K),(3.4,2.2,O),(4.1,2.2,BL),(4.8,2.2,O),(-2.0,-3.4,O),(3.0,-3.9,K),(3.7,-3.9,BL)]+PORTC:cap(x,y,m)
pl=[]
tries=0
while len(pl)<230 and tries<6000:
    tries+=1;x,y=random.uniform(-14,26),random.uniform(-19,13)
    if free(x,y) and all((x-a)**2+(y-b)**2>1.3 for a,b in pl):
        pl.append((x,y));i=len(pl)
        if i%9==0:cap(x,y,[O,BL,K][i%3],.23,.6)
        elif i%7==0:chip(x,y,.9,.7,['01','10','R8','C4'][i%4],.26)
        elif i%5==0:cyl(.09,.012,(x,y,.006),AU,0,v=20)
        else:smd(x,y,i)
key=area((-6,-5,11),(0,0,0),1500,3.5);fil=area((8,4,7),(0,0,0),420,5,'#CFFFEF')
cd=bpy.data.cameras.new('c');cd.lens=50;cd.clip_end=200;co=bpy.data.objects.new('c',cd);bpy.context.collection.objects.link(co);s.camera=co
cd.dof.use_dof=True
# ---------- linea de tiempo: paradas (sujeto, corrimiento lateral, distancia, giro, elevacion, fstop)
STOP=[((0,-.2,.2),2.6,21,37,40,9),((0,0,.4),2.5,11.5,60,33,1.8),
 ((0,4.2,1.3),2.1,15.5,14,21,3),((0,5.2,1.3),2.1,15.5,6,22,3),((0,6.2,1.3),2.1,15.5,-3,23,3),((0,7.2,1.3),2.1,15.5,-11,24,3),
 ((TX+.7,TY-.6,.3),3.0,21,32,45,7),((PX,PY-.1,.3),2.9,17.5,-18,43,7),((PX,PY-.4,.3),2.9,17,-10,45,7),((UX,UY-1.6,.7),2.7,15,34,31,3)]
LEG=[26,28,12,12,12,30,28,20,32]
TOT=sum(LEG)+1
cum=[0]
for l in LEG:cum.append(cum[-1]+l)
def cammat(f):
    i=max(j for j in range(len(LEG)) if cum[j]<=f) if f<cum[-1] else len(LEG)-1
    u=(f-cum[i])/LEG[i];e=u*u*(3-2*u)
    a,b=STOP[i],STOP[i+1];L=lambda p,q:p+(q-p)*e
    sub=Vector(a[0]).lerp(Vector(b[0]),e);off,d,yaw,el,fs=[L(a[k],b[k]) for k in range(1,6)]
    if LEG[i]>=26:d+=math.sin(math.pi*u)*3.2
    y=math.radians(yaw);el=math.radians(el);right=Vector((math.cos(y),math.sin(y),0));tg=sub-right*off
    pos=tg+Vector((math.sin(y)*math.cos(el),-math.cos(y)*math.cos(el),math.sin(el)))*d
    return pos,tg,sub,fs,d,i,u
def up(f):
    pos,tg,sub,fs,d,i,u=cammat(f)
    co.location=pos;co.rotation_euler=(tg-pos).to_track_quat('-Z','Y').to_euler()
    cd.dof.focus_distance=(pos-sub).length;cd.dof.aperture_fstop=fs*.05
    k=max(1,d/14);key.location=tg+Vector((-6,-5,11))*k;key.rotation_euler=(sub-key.location).to_track_quat('-Z','Y').to_euler();key.data.energy=1500*k*k;key.data.size=3.5*k
    fil.location=sub+Vector((8,4,7));fil.rotation_euler=(sub-fil.location).to_track_quat('-Z','Y').to_euler()
    fan.rotation_euler=(0,0,-f*.23)
    for q,e in enumerate(ram):
        c=cum[2+q];wd=12;h=max(0,1-abs(f-c)/wd)
        if q==0 and f<c:h=max(0,1-(c-f)/9)
        e.location.z=.2+1.35*ease(h)
    for q,b in enumerate(LED):
        on=max(0,min(1,(f-(cum[7]+q*4-1))/2.5));b.inputs['Emission Strength'].default_value=2.4*on;b.inputs['Base Color'].default_value=lin('#D8FF5A') if on>0 else lin('#24453C')
        btns[q].location.z=.3-.12*math.sin(math.pi*max(0,min(1,(f-(cum[7]+q*4-2))/4)))
    p=max(0,min(1,(f-(cum[-1]-15))/14));plug.location.y=UY-1.0-3.0*(1-ease(p))
if __name__=='__main__':
    out=os.path.join(W,'salida',sys.argv[3]);os.makedirs(out,exist_ok=True)
    if sys.argv[3]=='test':s.render.resolution_percentage=40;s.cycles.samples=8
    fs_=range(TOT) if sys.argv[2]=='all' else [int(x) for x in sys.argv[2].split(',')]
    if sys.argv[1]=='web':
        from PIL import Image
        for p_ in sorted(glob.glob(out+'/*.png')):
            Image.open(p_).convert('RGB').save(os.path.join(W,'..','cuadros',os.path.basename(p_)[:3]+'.webp'),quality=74,method=6)
    elif sys.argv[1]=='data':
        # puntos de pistas + camaras + visibilidad
        S_=[]
        for r in R:
            L=sum((Vector(b)-Vector(a)).length for a,b in zip(r,r[1:]))
            n=max(4,min(40,int(L/.35)));S_.append([along(r,j/(n-1)*.99999) for j in range(n)])
        bits=[];cams=[];foco=[]
        for f in range(TOT):
            up(f);bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get()
            m=co.matrix_world.inverted();cams.append([round(v,5) for row in m[:3] for v in row]);o=co.matrix_world.translation
            c0=m@cammat(f)[2];foco.append(round((.5+c0.x/-c0.z*50/36)*1600))
            for r in S_:
                for q in r:
                    c=m@q;ok=False
                    if c.z<0 and abs(c.x/-c.z)<.39 and abs(c.y/-c.z)<.23:
                        d=q-o;hit,loc,*_=s.ray_cast(dg,o,d.normalized(),distance=d.length-.16);ok=not hit
                    bits.append(ok)
        by=bytearray((len(bits)+7)//8)
        for i,b in enumerate(bits):
            if b:by[i>>3]|=1<<(i&7)
        open(os.path.join(W,'..','ruta.js'),'w').write('/* Generado con blender/placa.py: no editar a mano */\nwindow.RUTA='+json.dumps({'frames':TOT,'stops':cum,'foco':foco,'cams':cams,'paths':[[[round(v,3) for v in q] for q in r] for r in S_],'vis':base64.b64encode(by).decode()},separators=(',',':'))+';\n')
        print('TOT',TOT,cum,len(R))
    else:
        for f in fs_:
            P_=f'{out}/{f:03d}.png'
            if os.path.exists(P_) and sys.argv[3]!='test':continue
            up(f);s.render.filepath=P_;bpy.ops.render.render(write_still=True)
