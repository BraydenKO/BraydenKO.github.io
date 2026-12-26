async function prepareBrainPulses({ gl, program, count, extra, surface, map, draw }) {
  const response = await fetch("/assets/models/brain-routes.bin");
  if (!response.ok) throw new Error("Brain routes unavailable");
  const data = await response.arrayBuffer();
  const offsets = new Uint32Array(data, 0, count + 1);
  const routes = new Uint8Array(data, offsets.byteLength, count * 10);
  const neighbors = new Uint32Array(data, offsets.byteLength + routes.byteLength);
  const coords = new Int16Array(surface, 4, count * 6);
  const levels = new Uint8Array(count * 2);
  const gpu = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, gpu);
  gl.bufferData(gl.ARRAY_BUFFER, (count + extra) * 2, gl.DYNAMIC_DRAW);
  const attribute = gl.getAttribLocation(program, "activity");
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 2, gl.UNSIGNED_BYTE, true, 0, 0);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const debug = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && new URLSearchParams(location.search).has("brain-graph");
  let graph,
    toggle,
    selected,
    frame = 0;
  const active = [];
  if (debug) {
    const panel = document.createElement("figure");
    graph = document.createElement("canvas");
    graph.width = 800;
    graph.height = 520;
    graph.style.cssText = "max-width:100%;background:#211c18;pointer-events:auto";
    const label = document.createElement("label");
    label.style.pointerEvents = "auto";
    toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = true;
    label.append(toggle, " Show routes on brain");
    panel.append(graph, label);
    map.closest(".atlas-hero").after(panel);
    toggle.onchange = () => paint(performance.now());
    graph.onclick = (e) => {
      const box = graph.getBoundingClientRect();
      fire(nearest([(e.clientX - box.left) / box.width - 0.5, (0.5 - (e.clientY - box.top) / box.height) * 0.65, 0.25]), true);
    };
  }
  function nearest(point) {
    let best = Infinity,
      id = 0;
    for (let i = 0; i < count; i++) {
      const d = (coords[6 * i] / 32767 - point[0]) ** 2 + (coords[6 * i + 1] / 32767 - point[1]) ** 2 + (coords[6 * i + 2] / 32767 - point[2]) ** 2;
      if (d < best) {
        best = d;
        id = i;
      }
    }
    return id;
  }
  function fire(source, interactive) {
    const arrivals = new Map([[source, 0]]);
    const ctx = graph?.getContext("2d");
    const xy = (id) => [(0.5 + coords[6 * id] / 32767) * 800, 260 - (coords[6 * id + 1] / 32767) * 800];
    if (ctx) {
      ctx.clearRect(0, 0, 800, 520);
      ctx.strokeStyle = "#ffc981";
      ctx.beginPath();
    }
    let duration = 0;
    for (let slot = 0; slot < (interactive ? 10 : 7); slot++) {
      let vertex = source,
        time = 0;
      if (ctx) ctx.moveTo(...xy(source));
      while (routes[10 * vertex + slot]) {
        const next = neighbors[offsets[vertex] + routes[10 * vertex + slot] - 1];
        time +=
          Math.hypot(
            coords[6 * vertex] - coords[6 * next],
            coords[6 * vertex + 1] - coords[6 * next + 1],
            coords[6 * vertex + 2] - coords[6 * next + 2]
          ) / 18;
        arrivals.set(next, Math.min(time, arrivals.get(next) ?? Infinity));
        vertex = next;
        if (ctx) ctx.lineTo(...xy(vertex));
      }
      duration = Math.max(time, duration);
    }
    if (ctx) {
      ctx.stroke();
      ctx.fillStyle = "#75dafa";
      ctx.beginPath();
      ctx.arc(...xy(source), 4, 0, Math.PI * 2);
      ctx.fill();
      selected = { source, arrivals };
    }
    active.push({ arrivals, duration, start: performance.now() });
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function paint(now) {
    cancelAnimationFrame(frame);
    frame = 0;
    levels.fill(0);
    if (selected && toggle.checked) {
      for (const id of selected.arrivals.keys()) levels[2 * id + 1] = 120;
      levels[2 * selected.source + 1] = 255;
    }
    for (let i = active.length - 1; i >= 0; i--) {
      const { arrivals, duration, start } = active[i],
        elapsed = now - start;
      if (elapsed > (reduced.matches ? 400 : duration + 150)) {
        active.splice(i, 1);
        continue;
      }
      for (const [id, t] of arrivals) {
        const age = reduced.matches ? 0 : elapsed - t;
        if (age >= 0 && age < 150) levels[2 * id] = Math.max(levels[2 * id], 255 * (1 - age / 150));
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, levels);
    draw();
    if (active.length) frame = requestAnimationFrame(paint);
  }
  function ambient() {
    if (!document.hidden && !reduced.matches) fire(Math.floor(Math.random() * count), false);
  }
  if (debug) fire(nearest([0, 0.1, 0.24]), true);
  else {
    ambient();
    setInterval(ambient, 4000);
  }
  return (point) => fire(nearest(point), true);
}
