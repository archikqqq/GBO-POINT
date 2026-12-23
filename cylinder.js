// The Blender export is a single mesh in world coordinates, split by finish.
const vertexSource = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
uniform mat3 orientation;
uniform vec3 camera;
uniform vec2 center;
uniform vec2 scale;
out vec3 localPos, eyePos, surface;

void main() {
    localPos = position;
    surface = orientation * normal;
    eyePos = orientation * position - camera;
    float w = -eyePos.z;
    // Perspective, near = 1, far = 40
    gl_Position = vec4(scale * eyePos.xy + center * w, (41. * w - 80.) / 39., w);
}`;

const fragmentSource = `#version 300 es
precision highp float;
in vec3 localPos, eyePos, surface;
uniform vec3 color;
uniform float metal, rough, daylight;
out vec4 pixel;

float grain(vec3 p) {
    p = fract(p * vec3(.1031, .1030, .0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z) - .5;
}
float strip(float distance, float width) {
    float x = distance / width;
    return exp(-x * x);
}
void main() {
    vec3 n = normalize(surface);
    vec3 v = normalize(-eyePos);
    if (dot(n,v)<0.) n = -n;
    vec3 r = reflect(-v,n);
    float rim = pow(1. - max(0.,dot(n,v)), 3.);
    float fleck = grain(floor(localPos*435.));
    float luma = dot(color,vec3(.2126,.7152,.0722));
    float powder = (1.-smoothstep(.07,.18,luma))*metal;
    float key = max(dot(n,normalize(vec3(-.25,.84,.56))),0.);
    float diffuse = .22 + .76*key + .24*max(0.,n.z) + daylight*.08;
    vec3 base = color * diffuse * (1.-.4*powder);
    // Long studio softboxes, a cold backlight and a warm ground bounce.
    float slope = r.y - .16*r.x;
    float top = strip(r.z-.06,rough*.78) * smoothstep(.12,.85,slope);
    float broad = strip(slope-.63,.46) * smoothstep(-.4,.65,r.z);
    float edge = strip(r.z+.87,.19) * smoothstep(-.1,.5,slope);
    float lower = strip(r.z+.34,.15) * smoothstep(.3,.96,-slope);
    float kicker = strip(r.x+.84,.22) * strip(r.y-.3,.5) * smoothstep(-.2,.3,r.z);
    vec3 cold = vec3(.78,.87,1.);
    vec3 env = cold*(top*1.52 + broad*.16 + edge*.74 + kicker*.57)
             + vec3(1.,.57,.29)*lower*.27 + cold*rim*.53;
    vec3 spec = mix(vec3(.045), color, metal);
    vec3 rgb = base + env*(spec*2.35 + powder*.36 + rim*.13);
    rgb *= 1. + powder*fleck*.32;
    rgb += fleck*.012*powder;
    // Darken the recessed trim and the contact around the raised badge.
    float radial = length(localPos.yz);
    if (localPos.x < -2.72)
        rgb *= 1.-.52*strip(radial-.39,.14)*strip(localPos.x+2.99,.105);
    if (localPos.z>.92 && radial<1.005) {
        vec2 d = abs(vec2(localPos.x+1.58,localPos.y)) - vec2(.337,.282);
        rgb *= 1.-.46*strip(length(max(d,0.)),.021);
    }
    // Roll off bright metal instead of clipping the highlights.
    vec3 excess = max(rgb-.58,vec3(0.));
    rgb = min(rgb,vec3(.58)) + .42*excess/(excess+.42);
    pixel = vec4(pow(max(rgb,vec3(0.)),vec3(1./2.2)),1.);
}`;

function buildRenderer(gl, buffer) {
    const data = new DataView(buffer);
    if (data.getUint32(0,true) !== 0x46546c67) throw new Error('Invalid GLB');
    const jsonLength = data.getUint32(12,true);
    const model = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength)));
    const binary = 28 + jsonLength;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program,shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    const locations = {};
    for (const key of ['orientation','camera','scale','center','color','metal','rough','daylight'])
        locations[key] = gl.getUniformLocation(program,key);

    function upload(index, target) {
        const accessor = model.accessors[index];
        const view = model.bufferViews[accessor.bufferView];
        gl.bindBuffer(target,gl.createBuffer());
        gl.bufferData(target,new Uint8Array(buffer,binary+(view.byteOffset || 0),view.byteLength),gl.STATIC_DRAW);
        return accessor;
    }
    const parts = model.meshes[0].primitives.map(primitive => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        for (const [slot,attr] of ['POSITION','NORMAL'].entries()) {
            const a = upload(primitive.attributes[attr],gl.ARRAY_BUFFER);
            gl.enableVertexAttribArray(slot);
            gl.vertexAttribPointer(slot,3,a.componentType,false,0,a.byteOffset || 0);
        }
        const indices = upload(primitive.indices,gl.ELEMENT_ARRAY_BUFFER);
        return {vao,indices,finish:model.materials[primitive.material].pbrMetallicRoughness};
    });
    return ({yaw, tilt, roll, x, y, distance, size, cx, cy, width, height}) => {
        const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(tilt), d = Math.sin(tilt);
        const e = Math.cos(roll), f = Math.sin(roll);
        // Rz * Ry * Rx, column major. The camera moves independently of the object.
        gl.uniformMatrix3fv(locations.orientation,false,[
            e*a, f*a, -b,
            e*b*d-f*c, f*b*d+e*c, a*d,
            e*b*c+f*d, f*b*c-e*d, a*c
        ]);
        gl.uniform3f(locations.camera,x,y,distance);
        gl.uniform2f(locations.scale,2*size/width,2*size/height);
        gl.uniform2f(locations.center,2*cx-1,1-2*cy);
        gl.uniform1f(locations.daylight,document.documentElement.dataset.theme==='light'?1:0);
        gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        for (const {vao,indices,finish} of parts) {
            gl.bindVertexArray(vao);
            gl.uniform3fv(locations.color,finish.baseColorFactor.slice(0,3));
            gl.uniform1f(locations.metal,finish.metallicFactor ?? 1);
            gl.uniform1f(locations.rough,finish.roughnessFactor ?? 1);
            gl.drawElements(gl.TRIANGLES,indices.count,indices.componentType,indices.byteOffset || 0);
        }
    };
}

async function loadModel() {
    if (location.protocol === 'file:') {
        await new Promise((resolve,reject)=>{
            const script = document.createElement('script');
            script.src = 'model/offline.js';
            script.onload = resolve;
            script.onerror = reject;
            document.head.append(script);
        });
        const bytes = Uint8Array.from(atob(window.gboOffline),c=>c.charCodeAt(0));
        delete window.gboOffline;
        const decoded = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Response(decoded).arrayBuffer();
    }
    const response = await fetch('model/cylinder.glb');
    if (!response.ok) throw new Error('Model unavailable');
    return response.arrayBuffer();
}

async function startCylinder() {
    const canvas = document.getElementById('cylinder');
    const stage = canvas.parentElement;
    const hero = stage.closest('.hero');
    const showcase = hero.parentElement;
    const poster = stage.querySelector('.product');
    const letters = stage.querySelector('.lettering');
    const motion = document.getElementById('motion');
    const controls = hero.querySelector('.scene-controls');
    const help = document.getElementById('scene-help');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const gl = canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
    if (!gl) { showcase.classList.add('fallback'); return }
    const buffer = await loadModel();
    let draw = buildRenderer(gl,buffer);
    const labels = ['Общий план','Профиль баллона','Маркировка','Экономия на газе'];
    let width, height, size, cy, travel, angle, mobile;
    let active = true, paused = reduced.matches, frame = 0, lastTime = 0, elapsed = 0;
    let target = 0, progress = 0, scene = -1;
    let yaw = 0, pitch = 0, drag = null, returning = false;
    let pixelBudget = 2150000, slowFrames = 0;

    function requestDraw() {
        if (!frame && active && !document.hidden && !gl.isContextLost())
            frame = requestAnimationFrame(render);
    }

    function measure() {
        width = stage.clientWidth;
        height = stage.clientHeight;
        if (!width || !height) return;
        mobile = width<=760 && height<hero.clientHeight;
        const ratio = Math.min(devicePixelRatio, mobile ? 1.75 : 2, Math.sqrt(pixelBudget / (width*height)));
        canvas.width = Math.round(width*ratio);
        canvas.height = Math.round(height*ratio);
        size = poster.offsetWidth / 6;
        cy = poster.offsetTop / height;
        angle = mobile ? clamp(height / width * .5, .31, .62) : .235;
        if (mobile) size = Math.min(size, height / (2.7 + 4.7*Math.sin(angle)));
        travel = Math.max(0,showcase.offsetHeight - hero.offsetHeight);
        onScroll();
        requestDraw();
    }

    function updateLabel(index) {
        if (scene === index) return;
        scene = index;
        hero.dataset.scene = index + 1;
        document.getElementById('scene-title').textContent = labels[index];
        document.getElementById('scene-number').textContent = '0'+(index+1);
        hero.style.setProperty('--played',(index+1)*25+'%');
    }
    const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
    function onScroll() {
        if (!travel) return;
        const next = clamp(-showcase.getBoundingClientRect().top / travel,0,1)*3;
        if (Math.abs(next-target)<.0001) return;
        returning = true;
        target = next;
        requestDraw();
    }
    function step(direction) {
        const next = (Math.round(target)+direction+4)%4;
        returning = true;
        if (travel) {
            const start = scrollY + showcase.getBoundingClientRect().top;
            window.scrollTo({top:start + travel*next/3,behavior:'instant'});
        }
        target = next;
        updateLabel(next);
        requestDraw();
    }

    function render(time) {
        frame = 0;
        const dt = Math.min(.12,Math.max(0,(time-lastTime)/1000));
        const pixels = canvas.width*canvas.height;
        const floor = mobile ? 240000 : 650000;
        if (dt>.044 && !paused && pixels>floor && pixelBudget>floor) {
            if (++slowFrames>15) {
                pixelBudget = Math.max(floor, pixels*.65);
                slowFrames = 0;
                measure();
            }
        } else slowFrames = 0;
        lastTime = time;
        if (!paused && !drag) elapsed += dt;
        if (returning && !drag) {
            const decay = reduced.matches ? 0 : Math.exp(-dt*11);
            yaw = Math.atan2(Math.sin(yaw),Math.cos(yaw))*decay;
            pitch = Math.atan2(Math.sin(pitch),Math.cos(pitch))*decay;
            if (Math.abs(yaw)+Math.abs(pitch)<.0005) {
                returning = false;
                yaw = pitch = 0;
            }
        }
        progress += (target-progress)*(reduced.matches?1:1-Math.exp(-dt*9));
        if (Math.abs(target-progress)<.0005) progress = target;
        if (Math.abs(target-progress)<.4) updateLabel(Math.round(target));

        // Smooth interpolation between full view, profile, close-up and pullback.
        const i = Math.min(2,Math.floor(progress));
        const t = progress-i;
        const blend = t*t*(3-2*t);
        function key(...values) { return values[i]+(values[i+1]-values[i])*blend }
        const macro = key(0,0,1,0);
        const intro = reduced.matches ? 0 : Math.exp(-elapsed*2.35);
        const orbit = Math.sin(elapsed*.88);
        const drift = Math.sin(elapsed*1.14);
        const distance = key(14.5,14,5.05,18.5) + intro*3.2;
        const rotation = key(.54,0,.26,-.38) + yaw + (orbit*.18+intro*.87)*(1-.83*macro);
        const scale = mobile ? key(1, .87, .78, 1) : key(1, .98, .94, 1);
        const roll = key(angle,0,.135,.12)+drift*.035+intro*.08;
        const tilt = key(.045,-.06,-.035,.10)+pitch+Math.sin(elapsed*.7)*.09;
        const offset = .30*Math.sin(rotation*2)+.133*Math.cos(rotation);
        const x = -offset - macro*1.02;
        const y = -.07 + macro*.02;
        const center = cy + key(mobile ? -.022 : 0,.028,mobile ? -.09 : -.088,.025)+drift*.009;
        draw({yaw:rotation,tilt,roll,x,y,distance,size:size*14.5*scale,
            cx:.5 + key(0,0,0,mobile?0:.085),cy:center,width,height});

        letters.style.transform = 'translate(-50%,-50%) scale('+key(1,.93,1.14,.83)+')';
        letters.style.opacity = 1-Math.min(1,macro*1.6);
        stage.style.setProperty('--shadow-strength',1-macro);
        const fade = Math.round(macro*100);
        const outer = 'rgb(0 0 0 / '+(100-fade)+'%)';
        canvas.style.maskImage = fade ? (mobile
            ? 'linear-gradient('+outer+',black 14%,black 80%,'+outer+')'
            : 'linear-gradient('+outer+' 8%,black 22%,black 49%,'+outer+' 73%)') : '';
        if ((!drag && (!paused || returning)) || progress!==target) requestDraw();
    }

    function setPaused(value) {
        paused = value;
        motion.classList.toggle('paused',paused);
        motion.title = paused ? 'Включить вращение' : 'Приостановить вращение';
        motion.setAttribute('aria-label',motion.title);
        requestDraw();
    }
    motion.addEventListener('click',()=>setPaused(!paused));
    reduced.addEventListener('change',()=>{ setPaused(reduced.matches); measure() });
    document.getElementById('prev-scene').addEventListener('click',()=>step(-1));
    document.getElementById('next-scene').addEventListener('click',()=>step(1));
    canvas.addEventListener('pointerdown',event=>{
        if (!event.isPrimary || event.button!==0) return;
        returning = false;
        drag = {x:event.clientX,y:event.clientY,yaw,pitch};
        canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove',event=>{
        if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
        yaw = drag.yaw + (event.clientX-drag.x)*Math.PI/(size*3);
        if (event.pointerType!=='touch')
            pitch = drag.pitch + (event.clientY-drag.y)*Math.PI/(size*2);
        requestDraw();
    });
    canvas.addEventListener('lostpointercapture',()=>{ drag=null; requestDraw() });
    canvas.addEventListener('dblclick',()=>{ returning=true; requestDraw() });
    canvas.addEventListener('keydown',event=>{
        switch (event.key) {
            case 'ArrowLeft': yaw-=.15; break;
            case 'ArrowRight': yaw+=.15; break;
            case 'ArrowUp': pitch-=.15; break;
            case 'ArrowDown': pitch+=.15; break;
            case 'Home': yaw=pitch=0; break;
            default: return;
        }
        returning = false;
        event.preventDefault();
        requestDraw();
    });
    window.addEventListener('scroll',onScroll,{passive:true});
    document.addEventListener('visibilitychange',requestDraw);
    new MutationObserver(requestDraw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(showcase);
    new IntersectionObserver(([entry])=>{
        active = entry.isIntersecting;
        if (active) requestDraw();
    }).observe(hero);
    function enable(enabled) {
        showcase.classList.toggle('live',enabled);
        showcase.classList.toggle('fallback',!enabled);
        controls.hidden = canvas.hidden = !enabled;
        const prompt = matchMedia('(pointer: coarse)').matches ? 'Поверните пальцем' : 'Вращайте модель';
        help.textContent = enabled ? prompt : 'Цилиндрический баллон';
        if (enabled) measure();
    }
    canvas.addEventListener('webglcontextlost',event=>{
        event.preventDefault();
        enable(false);
    });
    canvas.addEventListener('webglcontextrestored',()=>{
        draw = buildRenderer(gl,buffer);
        enable(true);
    });
    enable(true);
    setPaused(paused);
    updateLabel(0);
}
startCylinder().catch(error=>{
    document.querySelector('.showcase').classList.add('fallback');
    console.warn('3D недоступно',error);
});
