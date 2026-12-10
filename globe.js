/* =========================================================
   LELANA — Globe 3D interaktif (Canvas 2D, tanpa library)
   - Titik daratan dari land.js (proyeksi ortografis)
   - Pin destinasi, pin lokasi pengguna, busur rute animasi
   - Seret untuk memutar, tombol +/− untuk zoom, klik pin untuk detail
   ========================================================= */
(function () {
  const RAD = Math.PI / 180;
  const COLORS = { Pantai: "#2bb3b1", Alam: "#7fbf6a", Budaya: "#f0a03c" };

  function decodeLand() {
    const L = window.LELANA_LAND; if (!L) return new Float32Array(0);
    const bin = atob(L.d), out = [];
    const step = 180 / L.h;
    for (let y = 0; y < L.h; y++) {
      const lat = 90 - (y + .5) * step;
      const skip = Math.max(1, Math.round(1 / Math.cos(lat * RAD)));   // tipiskan titik dekat kutub
      for (let x = 0; x < L.w; x += skip) {
        const i = y * L.w + x;
        if (bin.charCodeAt(i >> 3) & (1 << (i & 7))) {
          const lon = -180 + (x + .5) * step;
          out.push(lat * RAD, lon * RAD, (lon > 94 && lon < 142 && lat > -11.5 && lat < 6.5) ? 1 : 0);
        }
      }
    }
    return new Float32Array(out);
  }

  class Globe {
    constructor(canvas, opts = {}) {
      this.c = canvas; this.ctx = canvas.getContext("2d");
      this.opts = opts;
      this.land = decodeLand();
      this.lon0 = 100; this.lat0 = 5; this.zoom = 1;   // pusat tampilan (derajat)
      this.vLon = 0; this.vLat = 0;
      this.auto = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.markers = []; this.user = null; this.routes = []; this.hover = null; this.active = null;
      this.t = 0; this.anim = null; this.visible = true;
      this.resize(); addEventListener("resize", () => this.resize());
      this.bind();
      new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }).observe(canvas);
      const loop = (ts) => { this.frame(ts); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }

    resize() {
      const r = this.c.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      this.w = r.width; this.h = r.height; this.dpr = dpr;
      this.c.width = r.width * dpr; this.c.height = r.height * dpr;
    }

    get R() { return Math.min(this.w, this.h) * .42 * this.zoom; }

    // lat/lon (radian) -> layar. Kembalikan [x, y, z] (z>0 = menghadap kita)
    project(lat, lon, alt = 1) {
      const p0 = this.lat0 * RAD, dl = lon - this.lon0 * RAD, R = this.R * alt;
      const cp = Math.cos(lat), sp = Math.sin(lat);
      const x = R * cp * Math.sin(dl);
      const y = R * (Math.cos(p0) * sp - Math.sin(p0) * cp * Math.cos(dl));
      const z = Math.sin(p0) * sp + Math.cos(p0) * cp * Math.cos(dl);
      return [this.w / 2 + x, this.h / 2 - y, z];
    }

    bind() {
      const c = this.c; let drag = null;
      c.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; c.setPointerCapture(e.pointerId); this.auto = false; this.anim = null; });
      c.addEventListener("pointermove", e => {
        const rect = c.getBoundingClientRect();
        this.mouse = [e.clientX - rect.left, e.clientY - rect.top];
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 0.25 / this.zoom;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        this.lon0 -= dx * k; this.lat0 = Math.max(-70, Math.min(70, this.lat0 + dy * k));
        this.vLon = -dx * k; this.vLat = dy * k;
        drag.x = e.clientX; drag.y = e.clientY;
      });
      const up = e => {
        if (drag && drag.moved < 6 && this.hover && this.opts.onPick) this.opts.onPick(this.hover);
        drag = null;
      };
      c.addEventListener("pointerup", up);
      c.addEventListener("pointerleave", () => { this.mouse = null; });
      c.addEventListener("dblclick", () => this.zoomBy(1.4));
    }

    zoomBy(f) { this.flyTo(this.lat0, this.lon0, Math.max(.8, Math.min(4.5, this.zoom * f)), 400); }

    flyTo(lat, lon, zoom = this.zoom, dur = 1400) {
      const from = { lat: this.lat0, lon: this.lon0, zoom: this.zoom };
      let dl = ((lon - from.lon) % 360 + 540) % 360 - 180;   // jalur terpendek
      this.auto = false; this.vLon = this.vLat = 0;
      this.anim = { from, to: { lat, lon: from.lon + dl, zoom }, t0: performance.now(), dur };
    }

    setMarkers(list) { this.markers = list; }
    setUser(u) { this.user = u; }
    setRoutes(list) { this.routes = list.map((d, i) => ({ d, born: performance.now() + i * 250 })); }

    frame(ts) {
      if (!this.visible) return;
      this.t = ts;
      if (this.anim) {
        const a = this.anim, k = Math.min(1, (ts - a.t0) / a.dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        this.lat0 = a.from.lat + (a.to.lat - a.from.lat) * e;
        this.lon0 = a.from.lon + (a.to.lon - a.from.lon) * e;
        this.zoom = a.from.zoom + (a.to.zoom - a.from.zoom) * e;
        if (k >= 1) this.anim = null;
      } else {
        if (this.auto) this.lon0 += .06;
        this.lon0 += this.vLon; this.lat0 = Math.max(-70, Math.min(70, this.lat0 + this.vLat));
        this.vLon *= .93; this.vLat *= .93;
      }
      this.draw();
    }

    draw() {
      const { ctx, w, h, dpr } = this; const R = this.R, cx = w / 2, cy = h / 2;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // atmosfer & bola
      let g = ctx.createRadialGradient(cx, cy, R * .9, cx, cy, R * 1.25);
      g.addColorStop(0, "rgba(120,200,170,.35)"); g.addColorStop(1, "rgba(120,200,170,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, 7); ctx.fill();
      g = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R);
      g.addColorStop(0, "#24584a"); g.addColorStop(1, "#0d2a22");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();

      // garis lintang/bujur
      ctx.strokeStyle = "rgba(255,255,255,.06)"; ctx.lineWidth = 1;
      for (let lon = -180; lon < 180; lon += 30) this.path(i => [(-80 + i * 160 / 40) * RAD, lon * RAD], 40);
      for (let lat = -60; lat <= 60; lat += 30) this.path(i => [lat * RAD, (-180 + i * 9) * RAD], 40);

      // titik daratan
      const L = this.land, p0 = this.lat0 * RAD, l0 = this.lon0 * RAD, sp0 = Math.sin(p0), cp0 = Math.cos(p0);
      const s = Math.max(1.1, R / 210);
      for (let i = 0; i < L.length; i += 3) {
        const lat = L[i], dl = L[i + 1] - l0, cp = Math.cos(lat), sp = Math.sin(lat), cdl = Math.cos(dl);
        const z = sp0 * sp + cp0 * cp * cdl;
        if (z <= 0) continue;
        const x = cx + R * cp * Math.sin(dl), y = cy - R * (cp0 * sp - sp0 * cp * cdl);
        const a = .25 + z * .75;
        ctx.fillStyle = L[i + 2] ? `rgba(246,200,120,${a})` : `rgba(214,232,222,${a * .7})`;
        const sz = s * (L[i + 2] ? 1.25 : 1) * (.6 + z * .4);
        ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      }

      // busur rute dari pengguna
      const now = performance.now();
      if (this.user) for (const r of this.routes) {
        const k = Math.max(0, Math.min(1, (now - r.born) / 1200)); if (!k) continue;
        this.arc(this.user, r.d, k, r.d === this.active || r.d === this.hover);
      }

      // pin destinasi
      this.hover = null; let best = 14;
      const pulse = (Math.sin(this.t / 400) + 1) / 2;
      for (const d of this.markers) {
        const [x, y, z] = this.project(d.lat * RAD, d.lon * RAD); if (z <= 0.05) continue;
        const col = COLORS[d.kat] || "#fff", on = d === this.active;
        if (this.mouse) { const dd = Math.hypot(this.mouse[0] - x, this.mouse[1] - y); if (dd < best) { best = dd; this.hover = d; } }
        ctx.globalAlpha = Math.min(1, z * 2);
        ctx.fillStyle = col; ctx.globalAlpha *= .25 + pulse * .25;
        ctx.beginPath(); ctx.arc(x, y, (on ? 14 : 8) + pulse * 4, 0, 7); ctx.fill();
        ctx.globalAlpha = Math.min(1, z * 2);
        ctx.beginPath(); ctx.arc(x, y, on ? 6 : 4.2, 0, 7); ctx.fill();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // pin pengguna
      if (this.user) {
        const [x, y, z] = this.project(this.user.lat * RAD, this.user.lon * RAD);
        if (z > 0) {
          const rr = (this.t / 1600) % 1;
          ctx.strokeStyle = `rgba(255,107,74,${1 - rr})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, 6 + rr * 26, 0, 7); ctx.stroke();
          ctx.fillStyle = "#ff6b4a"; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, 7); ctx.fill();
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.stroke();
          this.label(x, y - 16, "Kamu di sini", "#ff6b4a");
        }
      }

      // label hover / aktif
      const show = this.hover || this.active;
      if (show) {
        const [x, y, z] = this.project(show.lat * RAD, show.lon * RAD);
        if (z > .05) this.label(x, y - 14, show.nama, "#13241d");
      }
      this.c.style.cursor = this.hover ? "pointer" : "grab";
    }

    path(fn, n) {
      const ctx = this.ctx; let pen = false; ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const [la, lo] = fn(i), [x, y, z] = this.project(la, lo);
        if (z > 0) { pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; } else pen = false;
      }
      ctx.stroke();
    }

    // busur lingkaran besar yang "terangkat" dari permukaan
    arc(a, b, k, hi) {
      const ctx = this.ctx, v = (d) => { const la = d.lat * RAD, lo = d.lon * RAD; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; };
      const A = v(a), B = v(b), dot = Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])), om = Math.acos(dot);
      if (om < 1e-4) return;
      const n = 48, lift = Math.min(.35, om * .5);
      ctx.beginPath(); let pen = false;
      for (let i = 0; i <= n * k; i++) {
        const t = i / n, s1 = Math.sin((1 - t) * om) / Math.sin(om), s2 = Math.sin(t * om) / Math.sin(om);
        const P = [A[0] * s1 + B[0] * s2, A[1] * s1 + B[1] * s2, A[2] * s1 + B[2] * s2];
        const lat = Math.asin(P[2]), lon = Math.atan2(P[1], P[0]);
        const [x, y, z] = this.project(lat, lon, 1 + lift * Math.sin(Math.PI * t));
        const vis = z > 0 || Math.hypot(x - this.w / 2, y - this.h / 2) > this.R;
        if (vis) { pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; } else pen = false;
      }
      ctx.strokeStyle = hi ? "#ffd36b" : "rgba(255,160,110,.85)"; ctx.lineWidth = hi ? 2.6 : 1.6;
      ctx.setLineDash([6, 5]); ctx.lineDashOffset = -this.t / 40; ctx.stroke(); ctx.setLineDash([]);
    }

    label(x, y, text, bg) {
      const ctx = this.ctx; ctx.font = "600 12px 'Plus Jakarta Sans', system-ui, sans-serif";
      const w = ctx.measureText(text).width + 16;
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 22, w, 22, 11); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x, y - 11);
    }
  }

  window.LelanaGlobe = Globe;
  window.LelanaGlobe.COLORS = COLORS;
})();
