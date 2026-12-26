(() => {
  const map = document.querySelector(".atlas-map");
  const image = map.querySelector("img");
  const glow = map.querySelector(".fiber-glow");
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false });
  const showFallback = () => {
    image.style.visibility = "visible";
    glow.style.visibility = "visible";
  };
  if (!gl) return showFallback();

  async function initialize() {
    if (!gl.getExtension("OES_element_index_uint")) return showFallback();
    async function loadModel(file) {
      const response = await fetch("/assets/models/" + file);
      if (!response.ok) throw new Error(file + " unavailable");
      return response.arrayBuffer();
    }
    const [surface] = await Promise.all([loadModel("brain-surface.bin"), image.decode()]);
    // Vertex records contain quantized positions, normals, structure ID and signed local relief.
    const count = new DataView(surface).getUint32(0, true);
    const baseVertices = new Uint8Array(surface, 4, count * 12);
    const baseIndices = new Uint32Array(surface, 4 + baseVertices.byteLength);
    const ranges = [];
    function indexRanges(vertices, indices, start = 0) {
      for (let i = start; i < indices.length; i += 3) {
        const id = vertices[indices[i] * 12 + 9];
        if (!ranges[id]) ranges[id] = { start: i, size: 0 };
        ranges[id].size += 3;
      }
    }
    indexRanges(baseVertices, baseIndices);
    function shader(type, source) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    const program = gl.createProgram();
    gl.attachShader(
      program,
      shader(
        gl.VERTEX_SHADER,
        `
      attribute vec2 activity; varying vec2 pulseLevel; attribute vec3 point,normal; attribute float region, relief;
      uniform vec4 rotation, camera;
      varying vec3 model,lightingNormal,plateNormal;
      varying float structure, fold;
      vec3 rotate(vec3 p){
        vec2 h=vec2(rotation.x*p.x+rotation.y*p.z,-rotation.y*p.x+rotation.x*p.z);
        return vec3(h.x,rotation.z*p.y-rotation.w*h.y,rotation.w*p.y+rotation.z*h.y);
      }
      void main(){
        vec3 p=rotate(point-camera.xyz)*camera.w;
        gl_Position=vec4(2.*p.x,2.*p.y*360./228.,-p.z,1.);
        pulseLevel=activity; model=point; plateNormal=normal; lightingNormal=rotate(normal); structure=region; fold=relief;
      }`
      )
    );
    gl.attachShader(
      program,
      shader(
        gl.FRAGMENT_SHADER,
        `
      precision highp float;
      uniform sampler2D plate, wash;
      uniform int mode; uniform float opacity; varying vec2 pulseLevel;
      varying vec3 model,lightingNormal,plateNormal;
      varying float structure, fold;
      float threads(vec2 uv){
        vec4 ink=texture2D(plate,uv);
        vec3 detail=ink.rgb-texture2D(wash,uv).rgb;
        return clamp(dot(detail,vec3(.299,.587,.114)),-.14,.29)*ink.a;
      }
      void main(){
        vec2 uv=vec2(.5+model.x*.91,.43-model.y*1.17);
        // Turn the engraving around the ends and over the crown.
        uv+=vec2(.13,.08)*abs(model.z);
        if(structure>.5) uv=structure<1.5
          ? vec2(.71+.51*(model.x-.18)+.12*abs(model.z),.77-.52*(model.y+.17))
          : vec2(.555+.24*model.x,.85-.27*(model.y+.2));
        // A second projection keeps the threads legible as the plate turns edge-on.
        vec2 endUV=structure<.5 ? vec2(.48+model.z*.86,.41-model.y*.88)
          : vec2(.71+model.z*.32,.76-(model.y+.16)*.65);
        vec2 topUV=vec2(.49+model.x*.84,.40+model.z*.78);
        vec3 weights=pow(abs(normalize(plateNormal)),vec3(4.));
        weights/=dot(weights,vec3(1.));
        float fiber=weights.x*threads(endUV)+weights.y*threads(topUV)+weights.z*threads(uv);
        vec3 n=normalize(lightingNormal);
        float diffuse=.5+.5*dot(n,normalize(vec3(-.45,.64,.74)));
        float crest=smoothstep(-.24,.30,fold);
        float tone=diffuse*(.65+.35*crest);
        vec3 color=mix(vec3(.12,.077,.048),vec3(.54,.38,.225),tone*tone);
        color+=vec3(1.,.82,.57)*fiber*(.48+.64*tone);
        color=mix(color,vec3(1.,.78,.37),pulseLevel.x*clamp(.85+fiber,0.,1.));
        color=mix(color,pulseLevel.y>.85?vec3(.35,.88,1.):vec3(1.,.69,.29),pulseLevel.y);
        gl_FragColor=mode==1 ? vec4(model+.5,1.) : vec4(color,opacity);
      }`
      )
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return showFallback();
    gl.useProgram(program);
    function buffer(target, data) {
      const handle = gl.createBuffer();
      gl.bindBuffer(target, handle);
      gl.bufferData(target, data, gl.STATIC_DRAW);
      return handle;
    }
    const geometry = buffer(gl.ARRAY_BUFFER, baseVertices);
    const triangles = buffer(gl.ELEMENT_ARRAY_BUFFER, baseIndices);
    for (const [name, size, type, normalized, offset] of [
      ["point", 3, gl.SHORT, true, 0],
      ["normal", 3, gl.BYTE, true, 6],
      ["region", 1, gl.UNSIGNED_BYTE, false, 9],
      ["relief", 1, gl.SHORT, true, 10],
    ]) {
      const attr = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, size, type, normalized, 12, offset);
    }
    function texture(unit, name, source) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
      for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
    }

    const wash = document.createElement("canvas");
    wash.width = 180;
    wash.height = 122;
    const ink = wash.getContext("2d");
    ink.imageSmoothingQuality = "high";
    ink.drawImage(image, 0, 0, wash.width, wash.height);
    texture(0, "plate", image);
    texture(2, "wash", wash);

    gl.enable(gl.DEPTH_TEST);
    const rotation = gl.getUniformLocation(program, "rotation"),
      picking = gl.getUniformLocation(program, "mode");

    let yaw = 0,
      pitch = 0;
    let selection = -1,
      transition = 0;
    const centers = [
      [0, 0, 0, 1],
      [0.18, -0.16, 0, 1.65],
      [0, 0, 0, 1],
      [0.037, -0.071, 0, 2.35],
      [-0.053, -0.096, 0, 2.65],
      [-0.052, 0.047, 0, 2.35],
    ];
    let camera = [0, 0, 0, 1],
      alpha = [1, 1, 1, 0, 0, 0];
    const cameraUniform = gl.getUniformLocation(program, "camera"),
      opacity = gl.getUniformLocation(program, "opacity");
    function draw(pick = false) {
      gl.uniform4f(rotation, Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch));
      gl.uniform1i(picking, Number(pick));
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform4fv(cameraUniform, camera);
      function render(id) {
        if (alpha[id] <= 0 || (pick && selection >= 0 && id !== selection)) return;
        gl.uniform1f(opacity, alpha[id]);
        gl.drawElements(gl.TRIANGLES, ranges[id].size, gl.UNSIGNED_INT, ranges[id].start * 4);
      }
      gl.disable(gl.BLEND);
      for (let i = 0; i < alpha.length; i++) if (alpha[i] >= 1 || pick) render(i);
      if (!pick) {
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        for (let i = alpha.length - 1; i >= 0; i--) if (alpha[i] < 1) render(i);
        gl.disable(gl.BLEND);
      }
    }
    const gpu = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu);
    gl.bufferData(gl.ARRAY_BUFFER, count * 2, gl.DYNAMIC_DRAW);
    const activity = gl.getAttribLocation(program, "activity");
    gl.enableVertexAttribArray(activity);
    gl.vertexAttribPointer(activity, 2, gl.UNSIGNED_BYTE, true, 0, 0);
    const pulses = prepareBrainPulses({ gl, gpu, count, surface, map, draw }).catch((error) => {
      console.error(error);
      return null;
    });
    function fire(point) {
      pulses.then((send) => send?.(point));
    }
    const tools = map.querySelector(".anatomy-tools"),
      open = tools.querySelector(".anatomy-open"),
      options = tools.querySelector("#anatomy-options");
    tools.hidden = false;
    function selectStructure(id) {
      cancelAnimationFrame(transition);
      selection = id;
      const exploring = id >= 0;
      map.classList.toggle("anatomy-active", exploring);
      options.hidden = !exploring;
      open.hidden = exploring;
      open.setAttribute("aria-expanded", String(exploring));
      const ids = [1, 3, 4, 5, -1];
      [...options.children].forEach((b, i) => b.setAttribute("aria-pressed", String(ids[i] === id)));
      (exploring ? options.children[ids.indexOf(id)] : open).focus({ preventScroll: true });
      const from = camera.slice(),
        before = alpha.slice(),
        to = centers[Math.max(0, id)];
      const goal = alpha.map((_, i) => (exploring ? (i === id ? 1 : i === 0 ? 0.038 : 0) : Number(i < 3)));
      const start = performance.now(),
        reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      function animate(now) {
        const t = reduced ? 1 : Math.min(1, (now - start) / 550),
          ease = t * t * (3 - 2 * t);
        camera = from.map((v, i) => v + (to[i] - v) * ease);
        alpha = before.map((v, i) => (t === 1 ? goal[i] : v + (goal[i] - v) * ease));
        draw();
        if (t < 1) transition = requestAnimationFrame(animate);
      }
      transition = requestAnimationFrame(animate);
    }
    let loadingDetails = false;
    async function explore() {
      selectStructure(1);
      if (ranges[3] || loadingDetails) return;
      loadingDetails = true;
      const deepButtons = [...options.children].slice(1, 4);
      deepButtons.forEach((button) => (button.disabled = true));
      try {
        const details = await loadModel("deep-structures.bin");
        const extra = new DataView(details).getUint32(0, true);
        const vertices = new Uint8Array((count + extra) * 12);
        vertices.set(baseVertices);
        vertices.set(new Uint8Array(details, 4, extra * 12), baseVertices.length);
        const extraIndices = new Uint32Array(details, 4 + extra * 12);
        const indices = new Uint32Array(baseIndices.length + extraIndices.length);
        indices.set(baseIndices);
        indices.set(
          extraIndices.map((i) => i + count),
          baseIndices.length
        );

        gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, gpu);
        gl.bufferData(gl.ARRAY_BUFFER, (count + extra) * 2, gl.DYNAMIC_DRAW);
        indexRanges(vertices, indices, baseIndices.length);
        deepButtons.forEach((button) => (button.disabled = false));
        draw();
      } catch (error) {
        console.error(error);
      } finally {
        loadingDetails = false;
      }
    }
    open.onclick = explore;
    [...options.children].forEach((button, i) => (button.onclick = () => selectStructure([1, 3, 4, 5, -1][i])));
    const anchors = [...map.querySelectorAll("svg a")].map((link) => {
      const dot = link.querySelector("circle"),
        line = link.querySelector("path");
      const x = Number(dot.getAttribute("cx")),
        y = Number(dot.getAttribute("cy"));
      const v = (y - 72) / 456,
        u = (x - 40) / 720;
      const prefix = line.getAttribute("d").split("l")[0];
      return { dot, line, prefix, x: u - 0.5, y: ((0.5 - v) * 228) / 360 };
    });
    function rotate() {
      for (const a of anchors) {
        const x = 400 + 720 * Math.cos(yaw) * a.x;
        const depth = -Math.sin(yaw) * a.x;
        const y = 300 - 720 * (Math.cos(pitch) * a.y - Math.sin(pitch) * depth);
        a.dot.setAttribute("cx", x);
        a.dot.setAttribute("cy", y);
        a.line.setAttribute("d", a.prefix + "L" + x + " " + y);
      }
      draw();
    }
    function hit(event) {
      const box = canvas.getBoundingClientRect();
      const x = Math.floor(((event.clientX - box.left) / box.width) * canvas.width);
      const y = canvas.height - 1 - Math.floor(((event.clientY - box.top) / box.height) * canvas.height);
      if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
      draw(true);
      const pixel = new Uint8Array(4);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      draw();
      if (pixel[3]) return Array.from(pixel.slice(0, 3), (v) => v / 255 - 0.5);
    }
    canvas.className = "brain-volume";
    glow.after(canvas);
    map.classList.add("has-volume");
    const control = map.querySelector(".pulse-target");
    control.setAttribute("aria-label", "Rotate brain with arrow keys, or send an action potential with Enter");
    control.addEventListener("keydown", (event) => {
      if (["Enter", " "].includes(event.key)) {
        event.preventDefault();
        fire([0, 0.1, 0.24]);
        return;
      }
      const steps = { ArrowLeft: [-0.14, 0], ArrowRight: [0.14, 0], ArrowUp: [0, -0.14], ArrowDown: [0, 0.14], Home: [-yaw, -pitch] };
      if (!steps[event.key]) return;
      event.preventDefault();
      yaw += steps[event.key][0];
      pitch = Math.max(-1.45, Math.min(1.45, pitch + steps[event.key][1]));
      rotate();
    });
    let drag = null;
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType === "touch" && !event.isPrimary && drag) {
          drag = null;
          return;
        }
        if (!event.isPrimary || event.button !== 0 || event.target.closest("a, .anatomy-tools, .atlas-intro, .atlas-bio")) return;
        const uv = hit(event);
        if (!uv && !(selection >= 0 && event.target === canvas)) return;
        if (event.pointerType !== "touch") event.preventDefault();
        event.stopPropagation();
        canvas.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch, uv, moved: false };
      },
      true
    );
    canvas.addEventListener("pointermove", (event) => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      const scale = Math.PI / canvas.clientWidth;
      yaw = drag.yaw + dx * scale * 2;
      pitch = Math.max(-1.45, Math.min(1.45, drag.pitch + dy * scale * 2));
      rotate();
    });
    canvas.addEventListener("pointerup", (event) => {
      if (selection < 0 && drag?.id === event.pointerId && !drag.moved) fire(drag.uv);
    });
    canvas.addEventListener("lostpointercapture", () => (drag = null));
    new ResizeObserver(() => {
      const scale = Math.min(devicePixelRatio, 2);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw();
    }).observe(canvas);
  }
  initialize().catch((error) => {
    showFallback();
    console.error(error);
  });
})();
