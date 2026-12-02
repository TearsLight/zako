import { useEffect, useRef } from "react";

const wakeLifetime = 240;

interface Petal {
  x: number;
  y: number;
  size: number;
  speed: number;
  phase: number;
  rotation: number;
  spin: number;
  depth: number;
}
interface WaterPoint {
  x: number;
  y: number;
  time: number;
  speed: number;
}
interface Wake {
  id: number;
  points: WaterPoint[];
}
interface Gesture {
  x: number;
  y: number;
  time: number;
  vx: number;
  vy: number;
  splashAt: number;
}
interface Droplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  born: number;
  life: number;
}

export default function AmbientEffects() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const surface = document.createElement("canvas");
    const surfaceContext = surface.getContext("2d");
    let width = innerWidth;
    let height = innerHeight;
    let columns = 0;
    let rows = 0;
    let cellSize = 8;
    let field = new Float32Array(0);
    let previousField = new Float32Array(0);
    let pixels: ImageData | null = null;
    let frame = 0;
    let lastTime = 0;
    let accumulated = 0;
    let waterUntil = 0;
    let waterActive = false;
    let petals: Petal[] = [];
    let wakes: Wake[] = [];
    let droplets: Droplet[] = [];
    const gestures = new Map<number, Gesture>();
    const mouseId = -1;
    const enabled = () => !reduced.matches && !document.hidden;
    const makePetal = (spread: boolean): Petal => ({
      x: Math.random() * (width + 120) - 60,
      y: spread ? Math.random() * height : -30,
      size: 4 + Math.random() * 7,
      speed: 16 + Math.random() * 25,
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.1,
      depth: 0.3 + Math.random() * 0.55,
    });
    const resize = () => {
      width = innerWidth;
      height = innerHeight;
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      // Bounded height field: continuous wave propagation, independent of display resolution.
      cellSize = Math.max(5, Math.ceil(Math.max(width, height) / 240));
      columns = Math.ceil(width / cellSize) + 2;
      rows = Math.ceil(height / cellSize) + 2;
      field = new Float32Array(columns * rows);
      previousField = new Float32Array(columns * rows);
      surface.width = columns;
      surface.height = rows;
      pixels = surfaceContext?.createImageData(columns, rows) || null;
      petals = Array.from({ length: width < 760 ? 16 : 32 }, () =>
        makePetal(true),
      );
      gestures.clear();
      wakes = [];
      droplets = [];
      accumulated = 0;
      waterActive = false;
      waterUntil = 0;
    };
    const disturb = (x: number, y: number, strength: number, radius = 1.4) => {
      if (!waterActive) {
        field.fill(0);
        previousField.fill(0);
        waterActive = true;
      }
      waterUntil = performance.now() + 650;
      const gx = x / cellSize + 1;
      const gy = y / cellSize + 1;
      for (
        let row = Math.max(1, Math.floor(gy - radius));
        row <= Math.min(rows - 2, Math.ceil(gy + radius));
        row++
      ) {
        for (
          let col = Math.max(1, Math.floor(gx - radius));
          col <= Math.min(columns - 2, Math.ceil(gx + radius));
          col++
        ) {
          const distance = Math.hypot(col - gx, row - gy) / radius;
          if (distance >= 1) continue;
          const index = row * columns + col;
          field[index] = Math.min(
            3,
            field[index] + strength * (1 - distance) ** 2,
          );
        }
      }
    };
    const splash = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      count: number,
      time: number,
      burst = false,
    ) => {
      const direction = Math.atan2(vy, vx);
      const speed = Math.min(700, Math.hypot(vx, vy));
      for (let i = 0; i < count; i++) {
        const angle = burst
          ? Math.random() * Math.PI * 2
          : direction + (Math.random() - 0.5) * 0.8;
        const force = 18 + speed * (0.035 + Math.random() * 0.065);
        droplets.push({
          x,
          y,
          vx: Math.cos(angle) * force,
          vy: Math.sin(angle) * force - (burst ? 12 : 4),
          size: 0.45 + Math.random() * 0.65,
          born: time,
          life: 180 + Math.random() * 140,
        });
      }
      const limit = width < 760 ? 10 : 18;
      if (droplets.length > limit) droplets.splice(0, droplets.length - limit);
    };
    const flow = (id: number, x: number, y: number, time: number) => {
      if (!enabled()) return;
      const last = gestures.get(id);
      const elapsed = last ? time - last.time : 0;
      const dx = last ? x - last.x : 0;
      const dy = last ? y - last.y : 0;
      const distance = Math.hypot(dx, dy);
      if (!last || elapsed > 140 || distance > Math.max(width, height) * 0.45) {
        gestures.set(id, { x, y, time, vx: 0, vy: 0, splashAt: time });
        wakes.push({ id, points: [{ x, y, time, speed: 0 }] });
        if (wakes.length > 8) wakes.shift();
        return;
      }
      if (elapsed < 16 || distance < 3) return;
      const vx = (dx / Math.max(elapsed, 8)) * 1000;
      const vy = (dy / Math.max(elapsed, 8)) * 1000;
      const speed = Math.min(1600, Math.hypot(vx, vy));
      const steps = Math.min(
        40,
        Math.max(1, Math.ceil(distance / (cellSize * 0.65))),
      );
      const strength = 0.08 + Math.min(speed / 3200, 0.2);
      // Apply pressure along the complete path, never a chain of circle sprites.
      for (let step = 1; step <= steps; step++)
        disturb(
          last.x + (dx * step) / steps,
          last.y + (dy * step) / steps,
          strength,
        );
      let wake: Wake | undefined;
      for (let i = wakes.length - 1; i >= 0; i--) {
        if (wakes[i].id === id) {
          wake = wakes[i];
          break;
        }
      }
      if (!wake) {
        wake = { id, points: [] };
        wakes.push(wake);
      }
      wake.points.push({ x, y, time, speed });
      if (wake.points.length > 18) wake.points.shift();
      const emit = speed > 380 && time - last.splashAt > 110;
      if (emit) splash(x, y, vx, vy, speed > 1100 ? 2 : 1, time);
      gestures.set(id, {
        x,
        y,
        time,
        vx,
        vy,
        splashAt: emit ? time : last.splashAt,
      });
    };
    const simulate = () => {
      for (let row = 1; row < rows - 1; row++) {
        const end = row * columns + columns - 1;
        for (let index = row * columns + 1; index < end; index++) {
          previousField[index] =
            ((field[index - 1] +
              field[index + 1] +
              field[index - columns] +
              field[index + columns]) *
              0.5 -
              previousField[index]) *
            0.9;
        }
      }
      const swap = field;
      field = previousField;
      previousField = swap;
    };
    const paintSurface = (dark: boolean) => {
      if (!pixels || !surfaceContext) return;
      const data = pixels.data;
      data.fill(0);
      for (let row = 1; row < rows - 1; row++) {
        for (let col = 1; col < columns - 1; col++) {
          const index = row * columns + col;
          const slope =
            (field[index - 1] - field[index + 1]) * 0.8 +
            (field[index - columns] - field[index + columns]) * 0.6;
          const alpha = Math.min(
            24,
            Math.abs(slope) * 12 + Math.abs(field[index]),
          );
          if (alpha < 2) continue;
          const pixel = index * 4;
          const highlight = slope > 0;
          data[pixel] = dark ? (highlight ? 177 : 69) : highlight ? 108 : 47;
          data[pixel + 1] = dark
            ? highlight
              ? 226
              : 140
            : highlight
              ? 181
              : 111;
          data[pixel + 2] = dark ? 248 : highlight ? 213 : 151;
          data[pixel + 3] = alpha;
        }
      }
      surfaceContext.putImageData(pixels, 0, 0);
      context.imageSmoothingEnabled = true;
      context.drawImage(
        surface,
        -cellSize,
        -cellSize,
        columns * cellSize,
        rows * cellSize,
      );
    };
    const paintWakes = (time: number, dark: boolean) => {
      wakes = wakes.filter((wake) => {
        wake.points = wake.points.filter(
          (point) => time - point.time < wakeLifetime,
        );
        return wake.points.length > 0;
      });
      for (const wake of wakes) {
        if (wake.points.length < 2) continue;
        // Smooth ribbons expand sideways from a fingertip or the mouse trajectory.
        for (const side of [-1, 1]) {
          context.beginPath();
          let previous: { x: number; y: number } | null = null;
          for (let i = 0; i < wake.points.length; i++) {
            const point = wake.points[i];
            const before = wake.points[Math.max(0, i - 1)];
            const after = wake.points[Math.min(wake.points.length - 1, i + 1)];
            const angle = Math.atan2(after.y - before.y, after.x - before.x);
            const age = (time - point.time) / wakeLifetime;
            const spread = side * (1 + age * (3 + point.speed * 0.001));
            const current = {
              x: point.x - Math.sin(angle) * spread,
              y: point.y + Math.cos(angle) * spread,
            };
            if (!previous) context.moveTo(current.x, current.y);
            else
              context.quadraticCurveTo(
                previous.x,
                previous.y,
                (previous.x + current.x) / 2,
                (previous.y + current.y) / 2,
              );
            previous = current;
          }
          if (previous) context.lineTo(previous.x, previous.y);
          const newest = wake.points[wake.points.length - 1];
          const oldest = wake.points[0];
          const opacity = Math.max(0, 1 - (time - newest.time) / wakeLifetime);
          const gradient = context.createLinearGradient(
            oldest.x,
            oldest.y,
            newest.x + 0.1,
            newest.y + 0.1,
          );
          const color = dark ? "177, 227, 245" : "68, 134, 167";
          gradient.addColorStop(0, `rgba(${color}, 0)`);
          gradient.addColorStop(0.65, `rgba(${color}, ${opacity * 0.07})`);
          gradient.addColorStop(1, `rgba(${color}, ${opacity * 0.12})`);
          context.strokeStyle = gradient;
          context.lineWidth = side === 1 ? 0.75 : 0.5;
          context.stroke();
        }
      }
    };
    const paintDroplets = (time: number, delta: number, dark: boolean) => {
      droplets = droplets.filter((drop) => time - drop.born < drop.life);
      for (const drop of droplets) {
        const progress = (time - drop.born) / drop.life;
        drop.x += drop.vx * delta;
        drop.y += drop.vy * delta;
        drop.vx *= Math.exp(-1.8 * delta);
        drop.vy += 90 * delta;
        const length =
          drop.size + Math.min(3, Math.hypot(drop.vx, drop.vy) * 0.012);
        const layerOpacity = context.globalAlpha;
        context.save();
        context.translate(drop.x, drop.y);
        context.rotate(Math.atan2(drop.vy, drop.vx));
        context.globalAlpha = (1 - progress) ** 1.5 * 0.22 * layerOpacity;
        context.fillStyle = dark ? "#bdebf8" : "#5d9bb8";
        context.beginPath();
        context.moveTo(-length, 0);
        context.quadraticCurveTo(0, -drop.size * 1.5, drop.size, 0);
        context.quadraticCurveTo(0, drop.size * 1.5, -length, 0);
        context.fill();
        context.restore();
      }
    };
    const paintPetals = (time: number, delta: number, dark: boolean) => {
      for (const petal of petals) {
        petal.y += petal.speed * delta;
        petal.x += (9 + Math.sin(time * 0.0005 + petal.phase) * 18) * delta;
        petal.rotation += petal.spin * delta;
        if (petal.y > height + 30 || petal.x > width + 60)
          Object.assign(petal, makePetal(false));
        context.save();
        context.translate(petal.x, petal.y);
        context.rotate(petal.rotation);
        context.scale(
          1,
          0.4 + Math.abs(Math.sin(time * 0.0007 + petal.phase)) * 0.6,
        );
        context.globalAlpha = petal.depth * (dark ? 0.72 : 0.78);
        context.fillStyle = dark ? "#e5a4c1" : "#cf769b";
        context.beginPath();
        context.moveTo(0, -petal.size);
        context.bezierCurveTo(
          petal.size,
          -petal.size,
          petal.size * 0.9,
          petal.size * 0.5,
          0,
          petal.size,
        );
        context.bezierCurveTo(
          -petal.size * 0.8,
          petal.size * 0.2,
          -petal.size * 0.45,
          -petal.size * 0.65,
          0,
          -petal.size,
        );
        context.fill();
        context.restore();
      }
    };
    const draw = (time: number) => {
      frame = 0;
      if (!enabled()) return;
      const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0;
      lastTime = time;
      const hasWater = time < waterUntil;
      if (hasWater) {
        accumulated += delta;
        while (accumulated >= 1 / 60) {
          simulate();
          accumulated -= 1 / 60;
        }
      } else {
        waterActive = false;
        accumulated = 0;
      }
      const dark = document.documentElement.dataset.theme !== "light";
      context.clearRect(0, 0, width, height);
      context.save();
      // Keep water feedback especially quiet while reading article text.
      context.globalAlpha = window.location.pathname.startsWith("/blog/")
        ? 0.63
        : 0.98;
      if (hasWater) paintSurface(dark);
      paintWakes(time, dark);
      paintDroplets(time, delta, dark);
      context.restore();
      paintPetals(time, delta, dark);
      frame = requestAnimationFrame(draw);
    };
    const mouseMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !event.isPrimary) return;
      flow(mouseId, event.clientX, event.clientY, performance.now());
    };
    const mouseDown = (event: PointerEvent) => {
      if (
        event.pointerType === "touch" ||
        !event.isPrimary ||
        event.button !== 0 ||
        !enabled()
      )
        return;
      const time = performance.now();
      disturb(event.clientX, event.clientY, 1.2, 1.6);
      splash(event.clientX, event.clientY, 0, -100, 3, time, true);
      flow(mouseId, event.clientX, event.clientY, time);
    };
    const touchStart = (event: TouchEvent) => {
      if (!enabled() || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const time = performance.now();
      flow(touch.identifier, touch.clientX, touch.clientY, time);
      disturb(touch.clientX, touch.clientY, 0.8, 1.4);
    };
    const touchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      flow(touch.identifier, touch.clientX, touch.clientY, performance.now());
    };
    const touchEnd = (event: TouchEvent) => {
      const time = performance.now();
      for (const touch of Array.from(event.changedTouches)) {
        const gesture = gestures.get(touch.identifier);
        if (
          gesture &&
          enabled() &&
          time - gesture.time < 90 &&
          Math.hypot(gesture.vx, gesture.vy) > 320
        )
          splash(gesture.x, gesture.y, gesture.vx, gesture.vy, 1, time, false);
        gestures.delete(touch.identifier);
      }
    };
    const touchCancel = (event: TouchEvent) => {
      for (const touch of Array.from(event.changedTouches))
        gestures.delete(touch.identifier);
    };
    const leave = () => {
      gestures.delete(mouseId);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      accumulated = 0;
      waterUntil = 0;
      waterActive = false;
      gestures.clear();
      wakes = [];
      droplets = [];
      field.fill(0);
      previousField.fill(0);
      context.clearRect(0, 0, width, height);
      if (enabled()) frame = requestAnimationFrame(draw);
    };
    resize();
    update();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", mouseMove, { passive: true });
    window.addEventListener("pointerdown", mouseDown, { passive: true });
    document.addEventListener("pointerleave", leave);
    // Passive touch listeners keep working when native scrolling cancels pointer events.
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: true });
    window.addEventListener("touchend", touchEnd, { passive: true });
    window.addEventListener("touchcancel", touchCancel, { passive: true });
    document.addEventListener("visibilitychange", update);
    reduced.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", mouseMove);
      window.removeEventListener("pointerdown", mouseDown);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove);
      window.removeEventListener("touchend", touchEnd);
      window.removeEventListener("touchcancel", touchCancel);
      document.removeEventListener("visibilitychange", update);
      reduced.removeEventListener("change", update);
      context.clearRect(0, 0, width, height);
    };
  }, []);
  return (
    <canvas ref={canvasRef} className="ambient-effects" aria-hidden="true" />
  );
}
