(() => {
  const target = document.querySelector(".pulse-target");
  const engraving = document.querySelector(".atlas-map img");
  const glow = document.querySelector(".fiber-glow");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const ctx = glow.getContext("2d");
  if (!ctx) return;

  // Sample the original at high resolution so the light has exactly the same etched lines.
  async function initialize() {
    await engraving.decode();
    const w = engraving.naturalWidth,
      h = engraving.naturalHeight;
    const ridges = document.createElement("canvas");
    ridges.width = glow.width = w;
    ridges.height = glow.height = h;
    const ink = ridges.getContext("2d");
    ink.drawImage(engraving, 0, 0);
    const pixels = ink.getImageData(0, 0, w, h);
    const rgba = pixels.data;
    const lum = new Uint8Array(w * h);
    for (let i = 0; i < lum.length; i++) lum[i] = (rgba[4 * i] * 2 + rgba[4 * i + 1] * 3 + rgba[4 * i + 2]) / 6;

    // Estimate the local fiber direction from the gradients within each small patch.
    const step = 10,
      cols = Math.ceil(w / step),
      rows = Math.ceil(h / step),
      size = cols * rows;
    const xx = new Float32Array(size),
      xy = new Float32Array(size),
      yy = new Float32Array(size);
    const coverage = new Uint16Array(size);
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x,
          j = i * 4,
          cell = Math.floor(y / step) * cols + Math.floor(x / step);
        if (rgba[j + 3] < 90) {
          rgba[j + 3] = 0;
          continue;
        }
        const dx = lum[i + 1] - lum[i - 1],
          dy = lum[i + w] - lum[i - w];
        xx[cell] += dx * dx;
        xy[cell] += dx * dy;
        yy[cell] += dy * dy;
        coverage[cell]++;
        const relief = lum[i] - (lum[i - 1] + lum[i + 1] + lum[i - w] + lum[i + w]) / 4;
        rgba[j + 3] *= Math.min(1, Math.max(0, (lum[i] - 26) / 130 + relief / 26)) ** 2;
        rgba[j] = 255;
        rgba[j + 1] = 216;
        rgba[j + 2] = 141;
      }
    ink.putImageData(pixels, 0, 0);
    const direction = xx.map((a, i) => 0.5 * Math.atan2(2 * xy[i], a - yy[i]) + Math.PI / 2);
    const envelope = document.createElement("canvas");
    envelope.width = cols;
    envelope.height = rows;
    const field = envelope.getContext("2d"),
      tail = 72;
    const active = new Set();
    let animation = 0;
    function clear() {
      cancelAnimationFrame(animation);
      active.clear();
      animation = 0;
      ctx.clearRect(0, 0, w, h);
      glow.dispatchEvent(new Event("brain-frame"));
    }
    function fire(x, y, interactive = true) {
      const cx = Math.min(cols - 1, Math.max(0, Math.floor(x * cols))),
        cy = Math.min(rows - 1, Math.max(0, Math.floor(y * rows)));
      const start = cy * cols + cx;
      // Bucketed shortest paths: impulses run quickly along a local bundle and
      // slowly across it. Dark gaps outside the silhouette cannot carry a wave.
      const arrival = new Uint16Array(size).fill(65535),
        buckets = [[start]];
      const parent = new Int32Array(size).fill(-1);
      arrival[start] = 0;
      for (let t = 0; t < buckets.length; t++) {
        for (const i of buckets[t] || []) {
          if (arrival[i] !== t) continue;
          const ix = i % cols,
            iy = Math.floor(i / cols);
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              if (!(dx || dy) || ix + dx < 0 || ix + dx >= cols || iy + dy < 0 || iy + dy >= rows) continue;
              const j = i + dy * cols + dx;
              if (coverage[j] < 5) continue;
              const angle = Math.atan2(dy, dx);
              const across = (Math.abs(Math.sin(angle - direction[i])) + Math.abs(Math.sin(angle - direction[j]))) / 2;
              const next = t + Math.round(Math.hypot(dx, dy) * (3 + 16 * across ** 2));
              if (next >= arrival[j]) continue;
              arrival[j] = next;
              parent[j] = i;
              (buckets[next] ??= []).push(j);
            }
        }
      }
      // Illuminate only the connecting tracts. Shared sections carry a single
      // impulse until their routes fork, instead of recruiting every nearby ridge.
      const segments = new Set();
      let lastArrival = 0;
      for (const [tx, ty] of [
        [0.24, 0.37],
        [0.51, 0.23],
        [0.75, 0.43],
        [0.67, 0.76],
        [0.36, 0.55],
        [0.62, 0.39],
        [0.55, 0.68],
        ...(interactive
          ? [
              [0.15, 0.51],
              [0.41, 0.32],
              [0.82, 0.52],
            ]
          : []),
      ]) {
        let cell = Math.floor(ty * rows) * cols + Math.floor(tx * cols);
        if (parent[cell] < 0) continue;
        lastArrival = Math.max(lastArrival, arrival[cell]);
        while (parent[cell] >= 0 && !segments.has(cell)) {
          segments.add(cell);
          cell = parent[cell];
        }
      }
      active.add({ began: performance.now(), segments, parent, arrival, lastArrival });
      if (!animation) animation = requestAnimationFrame(paint);
    }
    function paint(now) {
      field.clearRect(0, 0, cols, rows);
      field.strokeStyle = "#fff";
      field.lineWidth = 2.1;
      field.lineCap = "round";
      for (const signal of active) {
        const { began, segments, parent, arrival, lastArrival } = signal;
        const elapsed = now - began;
        const time = reduced.matches ? 55 : elapsed * 0.3;
        if (reduced.matches ? elapsed >= 550 : time >= lastArrival + tail) {
          active.delete(signal);
          continue;
        }
        for (const cell of segments) {
          const prev = parent[cell];
          const age = time - arrival[prev];
          if (age < 0 || age > tail) continue;
          const progress = Math.min(1, age / (arrival[cell] - arrival[prev]));
          const px = (prev % cols) + 0.5,
            py = Math.floor(prev / cols) + 0.5;
          field.globalAlpha = (1 - age / tail) ** 1.4;
          field.beginPath();
          field.moveTo(px, py);
          field.lineTo(px + ((cell % cols) + 0.5 - px) * progress, py + (Math.floor(cell / cols) + 0.5 - py) * progress);
          field.stroke();
        }
      }
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(envelope, 0, 0, w, h);
      ctx.globalCompositeOperation = "source-in";
      ctx.drawImage(ridges, 0, 0);
      glow.dispatchEvent(new Event("brain-frame"));
      animation = active.size ? requestAnimationFrame(paint) : 0;
    }
    engraving.parentElement.addEventListener("brain-impulse", (event) => fire(...event.detail));
    target.addEventListener("click", (event) => {
      const box = engraving.getBoundingClientRect();
      fire((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
    });
    target.addEventListener("keydown", (event) => {
      if (["Enter", " "].includes(event.key)) {
        event.preventDefault();
        fire(0.5, 0.47);
      }
    });

    function ambient() {
      if (!document.hidden && !reduced.matches)
        fire(
          ...[
            [0.3, 0.34],
            [0.72, 0.76],
            [0.63, 0.27],
          ][Math.floor(Math.random() * 3)],
          false
        );
    }
    reduced.addEventListener("change", clear);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clear();
    });
    ambient();
    setInterval(ambient, 4000);
  }
  initialize().catch(() => {}); // The engraving and navigation also work on their own.
})();
