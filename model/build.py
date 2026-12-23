"""Rebuild with blender -b --factory-startup --python-exit-code 1 -P model/build.py."""
import math
from math import sin, cos, pi, tau
from pathlib import Path
import os
import bpy
import bmesh
from mathutils import Vector

root = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'NONE'
bpy.context.preferences.filepaths.save_version = 0

def material(name, color, metallic, roughness):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    return mat

shell = material('Graphite', (.042,.047,.058), .63, .34)
dark = material('Anodized', (.017,.019,.022), .56, .28)
rubber = material('Rubber', (.008,.009,.012), .04, .68)
weld = material('Seam', (.069,.077,.085), .74, .36)
orange = material('Signal', (1,.136,.004), .2, .28)
steel = material('Titanium', (.52,.56,.62), .88, .29)
brass = material('Brass', (.81,.425,.115), .86, .27)
white = material('Ink', (.94,.96,1), .09, .45)
ink = material('Etch', (.006,.007,.01), .12, .5)
noise = shell.node_tree.nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value = 540
bump = shell.node_tree.nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value = .22
bump.inputs['Distance'].default_value = .004
shell.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
shell.node_tree.links.new(bump.outputs['Normal'],shell.node_tree.nodes.get('Principled BSDF').inputs['Normal'])

def group(name):
    col = bpy.data.collections.new(name)
    scene.collection.children.link(col)
    return col

def mesh(name, verts, faces, mat, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(mat)
    data.update()
    ob = bpy.data.objects.new(name, data)
    collection.objects.link(ob)
    for face in data.polygons:
        face.use_smooth = smooth
    return ob

def lathe(name, profile, mat, steps=96, ripple=0):
    verts, faces = [], []
    for i,(x,r) in enumerate(profile):
        for j in range(steps):
            a = tau*j/steps
            radius = r + ripple*cos(a*84+i*.5)
            verts.append((x,-radius*cos(a),radius*sin(a)))
            if i:
                k = i*steps+j
                n = i*steps+(j+1)%steps
                faces.append((k-steps,k,n,n-steps))
    ob = mesh(name,verts,faces,mat,True)
    data = ob.data
    uv = data.uv_layers.new(name='UVMap')
    for f in data.polygons:
        i,j = divmod(f.index,steps)
        for corner,(u,v) in zip(f.loop_indices,((i,j),(i+1,j),(i+1,j+1),(i,j+1))):
            uv.data[corner].uv=(u/(len(profile)-1), v/steps)
    return ob

def part(name, pos, radius, length, mat, count=32, axis='X', bevel=.008):
    bpy.ops.mesh.primitive_cylinder_add(vertices=count, radius=radius, depth=length, location=pos)
    ob = bpy.context.object
    ob.name = name
    ob.rotation_euler = {'X': (0,pi/2,0), 'Y': (pi/2,0,0), 'Z': (0,0,0)}[axis]
    collection.objects.link(ob)
    scene.collection.objects.unlink(ob)
    ob.data.materials.append(mat)
    for face in ob.data.polygons:
        face.use_smooth = count>12 and len(face.vertices)==4
    if bevel:
        edge = ob.modifiers.new('Machined edges','BEVEL')
        edge.width, edge.segments, edge.harden_normals = bevel, 2, True
        ob.modifiers.new('Face normals','WEIGHTED_NORMAL')
    return ob

collection = group('01  •  Powder-coated shell')
profile = [(-2.87,.49),(-2.85,.56),(-2.82,.62),(-2.76,.70),(-2.68,.78),(-2.58,.86),(-2.48,.92),(-2.38,.965),(-2.29,.989),(-2.21,.999),(-2.16,1)]
profile += [(-2,1),(0,1),(1.85,1),(2.14,1)]
profile += [(2.14+.79*sin(i*pi/40),cos(i*pi/40)) for i in range(1,21)]
body = lathe('Pressure vessel • outer silhouette',profile,shell,112)
bm = bmesh.new()
bm.from_mesh(body.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts[:],dist=.0001)
bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary])
bm.to_mesh(body.data)
bm.free()
for x in (-2.13,2.13):
    lathe('Circumferential bead',[(x+dx,r) for dx,r in [(-.038,.998),(-.029,1.005),(-.018,1.012),(0,1.017),(.018,1.013),(.03,1.006),(.039,.998)]],weld,252,.0028)
    for d in (-.04,.04):
        lathe('Weld toe',[(x+d-.007,1.0008),(x+d+.007,1.0008)],dark,112)
for x,w in [(1.665,.148),(1.91,.034)]:
    lathe('Signal band',[(x,1.001),(x+w,1.001)],orange,112)

collection = group('02  •  Painted graphics and badge')
def curved(name, coords, faces, mat, radius):
    return mesh(name,[(x,-radius*cos(a),radius*sin(a)) for x,a in coords],faces,mat,True)

def plaque(name,x,a,w,h,r,mat):
    n = max(1,math.ceil(h/.035))
    coords = [(x+dx,a-h/2+h*i/n) for i in range(n+1) for dx in (-w/2,w/2)]
    curved(name,coords,[(i,i+1,i+3,i+2) for i in range(0,n*2,2)],mat,r)

font_path = os.environ.get('GBO_FONT','/usr/share/fonts/julietaula-montserrat-fonts/Montserrat-ExtraBoldItalic.otf')
font = bpy.data.fonts.load(font_path)
def lettering(name,text,x,a,width,r,mat):
    cv = bpy.data.curves.new(name,'FONT')
    cv.body, cv.font, cv.resolution_u = text, font, 5
    ob = bpy.data.objects.new(name,cv)
    collection.objects.link(ob)
    bpy.context.view_layer.update()
    source = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob,do_unlink=True)
    bm = bmesh.new()
    bm.from_mesh(source)
    scale = width/(max(v.co.x for v in bm.verts)-min(v.co.x for v in bm.verts))
    for k in (0,1):
        center = (min(v.co[k] for v in bm.verts)+max(v.co[k] for v in bm.verts))/2
        for v in bm.verts:
            v.co[k]=(v.co[k]-center)*scale
    for _ in range(3):
        long = [e for e in bm.edges if abs(e.verts[0].co.y-e.verts[1].co.y)>.072]
        if long:
            bmesh.ops.subdivide_edges(bm,edges=long,cuts=1,use_grid_fill=True)
    bm.to_mesh(source)
    bm.free()
    curved(name,[(x+v.co.x,a+v.co.y) for v in source.vertices],[list(f.vertices) for f in source.polygons],mat,r)
    bpy.data.meshes.remove(source)
lettering('Silk screen','ГБО ТОЧКА',.29,0,2.31,1.003,white)
part('Brand stop',(1.495,-.998,-.098),.046,.012,orange,32,'Y',.004)
plaque('Badge shadow',-1.583,0,.678,.568,1.008,dark)
plaque('Brushed identification badge',-1.58,0,.66,.55,1.016,steel)
lettering('Engraved name','ГБО ТОЧКА',-1.58,.117,.477,1.021,ink)
for i in range(36):
    plaque('Registration strokes',-1.82+i*.0137,-.078,.003+(i*13%9)*.001,.155,1.02,ink)
for x in (-1.855,-1.305):
    for a in (-.22,.22):
        rivet=part('Badge rivet',(x,-1.022*cos(a),1.022*sin(a)),.022,.017,steel,16,'Y',.006)
        rivet.rotation_euler.x-=a

# Only visible shapes of the trim, cap, dial and fasteners are present.
collection = group('03  •  End trim')
part('Collar',(-2.846,0,0),.57,.14,dark,80,bevel=.035)
part('Collar bevel',(-2.912,0,0),.548,.025,steel,80,bevel=.008)
part('Flange',(-2.942,0,0),.537,.06,dark,80,bevel=.018)
part('Inset',(-2.975,0,0),.406,.024,rubber,64)
for j in range(10):
    a=j*tau/10
    y,z=.473*cos(a),.473*sin(a)
    part('Seat',(-2.982,y,z),.055,.019,rubber,16,bevel=.004)
    part('Hex fastener',(-3.002,y,z),.046,.035,steel,6,bevel=.006)
    part('Socket',(-3.02,y,z),.019,.002,dark,6,bevel=0)
part('External boss',(-3.02,0,0),.248,.12,brass,8,bevel=.02)
part('Cap base',(-3.10,0,.19),.115,.21,brass,6,'Z')
part('Orange cap',(-3.1,0,.339),.125,.105,orange,12,'Z',.013)
for i in range(12):
    a=i*tau/12
    part('Cap rib',(-3.1+.119*cos(a),.119*sin(a),.338),.017,.082,orange,8,'Z',.004)
for sign in (-1,1):
    part('Faceted trim',(-3.08,.24*sign,.026),.089,.18,brass,6,'Y')
    part('Trim plug',(-3.08,.34*sign,.026),.064,.06,steel,16,'Y')
part('Dial rim',(-3.146,0,-.078),.181,.144,brass,48,bevel=.017)
part('Bezel',(-3.217,0,-.078),.163,.041,steel,48)
part('Gasket',(-3.237,0,-.078),.142,.01,dark,48,bevel=.003)
part('Enamel face',(-3.244,0,-.078),.125,.007,white,48,bevel=.002)
for i in range(25):
    a=(i-12)*.17
    r=.099 if i%4==0 else .109
    def mark(r,a): return (-3.249,r*sin(a),-.078+r*cos(a))
    mesh('Dial tick',[mark(r,a-.025),mark(.119,a-.025),mark(.119,a+.025),mark(r,a+.025)],[(0,1,2,3)],ink)
mesh('Indicator',[(-3.25,.013,-.092),(-3.25,-.016,-.067),(-3.25,.086,.004)],[(0,1,2)],orange)
part('Dial centre',(-3.254,0,-.078),.014,.01,dark,16,bevel=.003)

# Planar UVs for graphics follow the unrolled barrel.
for obj in list(scene.objects):
    if not obj.data.uv_layers:
        uv = obj.data.uv_layers.new(name='UVMap')
        for loop in obj.data.loops:
            x,y,z = obj.data.vertices[loop.vertex_index].co
            uv.data[loop.index].uv=((x+3)/6 if x>-3 else .5+y,.5+math.atan2(z,-y)/tau if x>-3 else .5+z)

def aim(ob, target):
    ob.rotation_euler = (Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
for name,pos,target,lens in [('Hero',(-6,-13,1),(0,0,0),73),('Profile',(0,-15,0),(0,0,0),76),('Badge',(-3,-5,.5),(-1.5,-1,0),73),('Exit',(-5,-17,2),(0,0,0),70)]:
    bpy.ops.object.camera_add(location=pos)
    cam = bpy.context.object
    cam.name,cam.data.lens=name,lens
    aim(cam,target)
    if name=='Hero': scene.camera=cam
for name,pos,size,h,power,color in [('Softbox',(0,-3,5),8,1.2,850,(.82,.9,1)),('Edge',(1,2,2.7),7,.6,1050,(.72,.84,1)),('Fill',(-5,-3,1),3,3,300,(1,1,1)),('Bounce',(1,-1,-4),5,.45,130,(1,.55,.3))]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp=bpy.context.object
    lamp.name=name
    lamp.data.shape='RECTANGLE'
    lamp.data.energy,lamp.data.size,lamp.data.size_y,lamp.data.color=power,size,h,color
    aim(lamp,(0,0,0))
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.12,.13,.15)
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.render.resolution_x,scene.render.resolution_y=1600,800
scene.render.resolution_percentage=100
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
bpy.context.view_layer.objects.active=body
bpy.ops.wm.save_as_mainfile(filepath=str(root/'cylinder.blend'),compress=True)

# Flatten only the delivery copy. One draw group per finish, no scene dependencies.
for ob in scene.objects:
    ob.select_set(ob.type=='MESH')
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.export_scene.gltf(filepath=str(root/'cylinder.glb'),use_selection=True,
    export_format='GLB', export_yup=True,export_animations=False,export_texcoords=True,
    export_tangents=False,export_materials='EXPORT',export_cameras=False,export_lights=False)

# A local HTML document cannot fetch adjacent binary files in most browsers.
# A classic script can supply the same GLB offline without a server.
import base64, gzip
packed = gzip.compress((root/'cylinder.glb').read_bytes(),mtime=0)
(root/'offline.js').write_text('window.gboOffline = "' + base64.b64encode(packed).decode() + '";\n')
