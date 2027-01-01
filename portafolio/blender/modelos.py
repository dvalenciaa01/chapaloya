"""Estaciones del portafolio, modeladas en Blender por código.

Instalar:  pip install bpy
Generar:   python modelos.py            (escribe ../modelos.js)
Ver:       python modelos.py ver        (además guarda vista.png)

Cada estación es una función: cambia colores o formas y vuelve a generar.
"""
import base64,math,os,sys
import bpy,bmesh
from mathutils import Vector
W=os.path.dirname(os.path.abspath(__file__))
def lin(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1]
def mat(name,hexa,rough=.5,metal=0,coat=0,emit=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree
    b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=lin(hexa);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Coat Weight'].default_value=coat
    if emit:b.inputs['Emission Color'].default_value=lin(hexa);b.inputs['Emission Strength'].default_value=emit
    return m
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

def solido(verts,caras,loc,m,bev=.03,rot=(0,0,0)):
    def b(bm):
        vs=[bm.verts.new(v) for v in verts]
        for c_ in caras:bm.faces.new([vs[i] for i in c_])
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return _ob(_mk(('s',str(verts)),b,m,bev,3),loc,rot,None)
def esfera(r,loc,m,esc=(1,1,1)):
    def b(bm):bmesh.ops.create_uvsphere(bm,u_segments=32,v_segments=18,radius=r)
    o=_ob(_mk(('e',r),b,m,0,1),loc,(0,0,0),None);o.scale=esc
    for p in o.data.polygons:p.use_smooth=True
    return o
def aro(R_,r,loc,m,rot=(math.pi/2,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R_,minor_radius=r,major_segments=40,minor_segments=14,location=loc,rotation=rot)
    o=bpy.context.object;o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
    return o
def prisma(pts,d,loc,m,bev=.03,rot=(0,0,0)):
    """Silueta (x,z) con grosor d, mirando al frente."""
    n=len(pts);v=[(x,-d/2,z) for x,z in pts]+[(x,d/2,z) for x,z in pts]
    return solido(v,[list(range(n)),list(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],loc,m,bev,rot)
F=(math.pi/2,0,0)   # cilindro mirando al frente
bpy.ops.wm.read_factory_settings(use_empty=True)
W_=mat('blanco','#FFFFFF',.35);K=mat('tinta','#17131F',.4);O=mat('naranja','#FF6A3D',.38);Y=mat('amarillo','#FFD02E',.38);G=mat('verde','#12B76A',.38);V=mat('violeta','#8F6BFF',.38);R=mat('rosa','#FF8FC0',.38);C=mat('celeste','#4CC9FF',.38);L=mat('lima','#D8FF5A',.38);S=mat('acero','#C9CDE0',.28,.5)
def codigo():
    for s in(-1,1):
        for k in(-1,1):box((.46,.2,.15),(s*.42,0,.55+k*.145),W_,.05,(0,s*k*.72,0))
    box((.14,.2,.86),(0,0,.55),Y,.05,(0,.3,0));return O
def perfil():
    esfera(.27,(0,0,.86),Y)
    prisma([(-.48,0)]+[(-.48*math.cos(a*math.pi/14),.1+.42*math.sin(a*math.pi/14)) for a in range(15)]+[(.48,0)],.34,(0,0,.02),W_,.05);return V
def reservas():
    box((1.06,.26,.96),(0,0,.52),W_,.09);box((1.08,.29,.26),(0,0,.9),O,.07)
    for x in(-.28,.28):cyl(.05,.24,(x,-.02,1.05),K,.02)
    for i in range(4):
        for j in range(2):box((.16,.05,.16),(-.345+i*.23,-.14,.57-j*.24),[S,S,G,S,S,V,S,S][i+j*4],.025)
    return Y
def crm():
    for i in range(3):cyl(.45,.27,(0,0,.17+i*.32),[W_,C,W_][i],.07);cyl(.05,.04,(.24,-.4,.17+i*.32),[G,K,G][i],.01,F)
    return V
def consola():
    for i,h in enumerate((.34,.56,.46,.98)):box((.2,.26,h),(-.42+i*.28,0,h/2+.02),[W_,C,W_,Y][i],.05)
    return R
def bot():
    box((1.08,.36,.72),(0,0,.62),W_,.2);prisma([(-.34,.32),(-.02,.32),(-.36,.02)],.2,(0,0,0),W_,.03)
    for x in(-.25,0,.25):cyl(.075,.08,(x,-.18,.62),K,.02,F)
    cyl(.03,.2,(0,0,1.05),K,.01);esfera(.075,(0,0,1.18),Y);return G
def aula():
    cyl(.3,.34,(0,0,.5),K,.06);prisma([(-.66,0),(0,.3),(.66,0),(0,-.3)],.1,(0,0,.74),K,.03,(-math.pi/2+.35,0,0))
    cyl(.06,.05,(0,-.02,.81),Y,.01);cyl(.022,.42,(.5,-.1,.53),Y,0);cyl(.07,.16,(.5,-.1,.28),Y,.02);return R
def tecno():
    cyl(.34,.26,(0,0,.56),W_,.05,F)
    for i in range(8):
        a=i*math.pi/4;box((.2,.24,.2),(math.cos(a)*.4,0,.56+math.sin(a)*.4),W_,.04,(0,-a,0))
    cyl(.15,.3,(0,0,.56),O,.03,F);return C
def entender():
    aro(.33,.075,(-.1,0,.7),K);cyl(.3,.05,(-.1,0,.7),C,.01,F);box((.15,.16,.5),(.3,0,.28),O,.06,(0,-.78,0));return W_
def disenar():
    a=.62;d=Vector((math.sin(a),0,math.cos(a)));p=Vector((-.32,0,.1));r=(0,a,0)
    cyl(.13,.72,p+d*.56,Y,.03,r,v=6);cyl(.135,.1,p+d*.95,S,.02,r);cyl(.125,.14,p+d*1.06,R,.04,r)
    bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=.13,radius2=.02,depth=.22,location=p+d*.1,rotation=(0,a+math.pi,0));bpy.context.object.data.materials.append(K);return O
def construir():
    for x,z,m in((-.3,.2,O),(.3,.2,Y),(0,.56,C)):box((.56,.4,.33),(x,0,z),m,.06)
    for x,z,m in((-.43,.395,O),(.43,.395,Y),(-.13,.755,C),(.13,.755,C)):cyl(.085,.09,(x,0,z),m,.02)
    return W_
def probar():
    cyl(.5,.2,(0,0,.55),W_,.06,F);box((.3,.14,.13),(-.17,-.11,.47),G,.04,(0,.8,0));box((.56,.14,.13),(.11,-.11,.55),G,.04,(0,-.85,0));return V
def publicar():
    bm_=[(0,.0),(.17,.0),(.22,.25),(.2,.52),(.1,.78),(0,.92)]
    n=28;v=[];fs=[]
    for r,z in bm_[1:5]:v+=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for i in range(n)]
    for j in range(3):fs+=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for i in range(n)]
    fs+=[tuple(range(n)),tuple(range(3*n,4*n))];o=solido(v,fs,(0,0,.24),W_,0)
    for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=.102,radius2=.01,depth=.17,location=(0,0,1.1));bpy.context.object.data.materials.append(O)
    for s in(-1,1):prisma([(s*.17,.28),(s*.17,.58),(s*.42,.2)],.08,(0,0,0),O,.02)
    cyl(.085,.06,(0,-.2,.68),C,.02,F)
    bpy.ops.mesh.primitive_cone_add(vertices=20,radius1=.12,radius2=.02,depth=.22,location=(0,0,.13),rotation=(math.pi,0,0));bpy.context.object.data.materials.append(Y);return G
def contacto():
    box((1.14,.2,.78),(0,0,.5),W_,.07);prisma([(-.53,.86),(.53,.86),(0,.42)],.08,(0,-.1,0),C,.03);cyl(.12,.06,(0,-.16,.5),O,.02,F);return Y
E_=[codigo,perfil,reservas,crm,consola,bot,aula,tecno,entender,disenar,construir,probar,publicar,contacto]
def unir(obs,nombre,padre):
    """Une las piezas del mismo material: menos objetos que dibujar en la web."""
    grupos={}
    for o in obs:grupos.setdefault(o.data.materials[0].name,[]).append(o)
    for g,q in grupos.items():
        for o in q:o.data=o.data.copy()
        bpy.ops.object.select_all(action='DESELECT')
        for o in q:o.select_set(True)
        bpy.context.view_layer.objects.active=q[0]
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        if len(q)>1:bpy.ops.object.join()
        q[0].name=nombre+'_'+g;q[0].parent=padre
for i,fn_ in enumerate(E_):
    antes=set(bpy.data.objects);color=fn_();bpy.context.view_layer.update()
    obs=[o for o in bpy.data.objects if o not in antes]
    e=bpy.data.objects.new(fn_.__name__,None);bpy.context.collection.objects.link(e)
    # El icono se para sobre la tecla, un poco inclinado hacia atrás
    unir(obs,fn_.__name__,e)
    for o in e.children:o.rotation_euler=(-.2,0,0);o.location=(0,-.08,.42);o.scale=(1.12,)*3
    t=box((1.9,1.9,.44),(0,0,.22),color,.16);t.data=t.data.copy();t.name=fn_.__name__+'_tecla';t.parent=e
ruta=os.path.join(W,'modelos.glb')
bpy.ops.export_scene.gltf(filepath=ruta,export_format='GLB',export_yup=True,export_apply=True,export_texcoords=False,export_materials='EXPORT')
b=open(ruta,'rb').read()
open(os.path.join(W,'..','modelos.js'),'w').write('// Generado con blender/modelos.py: no editar a mano\nexport default "'+base64.b64encode(b).decode()+'";\n')
print('KB',len(b)//1024)
if len(sys.argv)>1:
    for i,fn_ in enumerate(E_):bpy.data.objects[fn_.__name__].location=((i%7)*2.5,-(i//7)*3,0)
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=16;s.render.resolution_x,s.render.resolution_y=1400,640;s.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;q=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND');q.inputs[0].default_value=lin('#6f80ff')
    for d,l in((3.2,(-.7,-.3,0)),):
        k=bpy.data.lights.new('k','SUN');k.energy=d;k.angle=.1;ko=bpy.data.objects.new('k',k);ko.rotation_euler=(.7,-.35,0);bpy.context.collection.objects.link(ko)
    cd=bpy.data.cameras.new('c');cd.type='ORTHO';cd.ortho_scale=18;co=bpy.data.objects.new('c',cd);bpy.context.collection.objects.link(co);co.location=(7.5,-14,8);co.rotation_euler=(Vector((7.5,-1.5,.4))-co.location).to_track_quat('-Z','Y').to_euler();s.camera=co
    s.render.filepath=os.path.join(W,'vista.png');bpy.ops.render.render(write_still=True)
