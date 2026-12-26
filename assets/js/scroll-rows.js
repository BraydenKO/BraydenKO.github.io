(() => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  document.querySelectorAll(".scroll-backdrop button").forEach((row, index) => {
    let offset = index ? -220 : 0;
    let zoom = 1;
    let vertical = 0;
    const pointers = new Map();
    let pinch = null;
    let paused = motion.matches;
    let frame = 0;
    let previous = 0;
    let velocity = 0;
    let drag = null;
    let suppressClick = false;

    function move(distance) {
      // The 2:1 photograph is scaled to three row heights.
      offset = (offset + distance) % (row.clientHeight * 6 * zoom || 1);
      row.style.setProperty("--offset", offset + "px");
    }
    function magnify(factor, x, y) {
      const box = row.getBoundingClientRect();
      const next = Math.max(1, Math.min(5, zoom * factor));
      const ratio = next / zoom;
      zoom = next;
      if (zoom > 1) row.style.setProperty("--manuscript", 'url("/assets/img/isaiah-scroll-detail.webp")');
      const reveal = Math.min(1, (zoom - 1) / 1.5);
      row.style.setProperty("--shade-left", 0.78 - 0.35 * reveal);
      row.style.setProperty("--shade-right", 0.68 - 0.38 * reveal);
      move((x - box.left - offset) * (1 - ratio));
      vertical = Math.min(0, Math.max(box.height * (1 - zoom), (y - box.top) * (1 - ratio) + vertical * ratio));
      row.style.setProperty("--size", 300 * zoom + "%");
      row.style.setProperty("--top", vertical - index * box.height * zoom + "px");
    }
    row.addEventListener(
      "wheel",
      (event) => {
        if (!event.ctrlKey) return;
        event.preventDefault();
        magnify(Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.045 : 0.002)), event.clientX, event.clientY);
      },
      { passive: false }
    );
    function span() {
      const [a, b] = pointers.values();
      return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    }
    function tick(now) {
      const elapsed = previous ? now - previous : 0;
      if (velocity) {
        const decay = Math.exp(-elapsed / 300);
        move(velocity * 300 * (1 - decay));
        velocity *= decay;
        if (Math.abs(velocity) < 0.01) velocity = 0;
      } else if (!paused) {
        move(-elapsed * (index ? 0.013 : 0.018));
      }
      previous = now;
      if (!paused || velocity) frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      previous = 0;
      row.setAttribute("aria-pressed", String(paused));
      if ((!paused || velocity) && !drag && !pinch && !document.hidden) frame = requestAnimationFrame(tick);
    }
    row.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || pointers.size >= 2) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        row.setPointerCapture(event.pointerId);
        pinch = span();
        suppressClick = true;
        velocity = 0;
        drag = null;
        sync();
        return;
      }
      suppressClick = false;
      velocity = 0;
      drag = { time: event.timeStamp, id: event.pointerId, start: event.clientX, last: event.clientX };
      row.setPointerCapture(event.pointerId);
      sync();
    });
    row.addEventListener("pointermove", (event) => {
      if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pinch && pointers.size === 2) {
        const [a, b] = pointers.values(),
          distance = span();
        magnify(distance / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
        pinch = distance;
        return;
      }
      if (drag?.id !== event.pointerId) return;
      if (!suppressClick && Math.abs(event.clientX - drag.start) < 4) return;
      suppressClick = true;
      paused = true;
      const distance = event.clientX - drag.last;
      const elapsed = Math.max(1, event.timeStamp - drag.time);
      velocity += (Math.max(-3, Math.min(3, distance / elapsed)) - velocity) * (1 - Math.exp(-elapsed / 32));
      drag.time = event.timeStamp;
      move(distance);
      drag.last = event.clientX;
    });
    row.addEventListener("pointerup", (event) => {
      if (drag?.id !== event.pointerId) return;
      // Only a gesture that began on this row may toggle it.
      if (!suppressClick) paused = !paused;
      velocity = motion.matches ? 0 : velocity * Math.exp(-Math.max(0, event.timeStamp - drag.time) / 45);
    });
    row.addEventListener("pointercancel", () => {
      velocity = 0;
    });
    row.addEventListener("lostpointercapture", (event) => {
      pointers.delete(event.pointerId);
      if (!pointers.size) pinch = null;
      drag = null;
      sync();
    });
    row.addEventListener("click", (event) => {
      // Keyboard and assistive activation do not have a pointer sequence.
      if (event.detail !== 0) return;
      paused = !paused;
      sync();
    });
    row.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      paused = true;
      velocity = 0;
      move(event.key === "ArrowLeft" ? -48 : 48);
      sync();
    });
    motion.addEventListener("change", () => {
      velocity = 0;
      paused = motion.matches;
      sync();
    });
    document.addEventListener("visibilitychange", sync);
    sync();
  });
})();
