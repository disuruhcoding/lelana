/* =========================================================
   LELANA — Logika halaman
   ========================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const D = window.DESTINASI, KOTA = window.KOTA;
  const FOTO = window.FOTO || {};
  const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // Kredit singkat (teks) dan lengkap (dengan tautan ke sumber & lisensi)
  const kreditPendek = (f) => `© ${esc(f.oleh)} · ${esc(f.lisensi)}`;
  const kreditLengkap = (f) => `Foto: <a href="${f.sumber}" target="_blank" rel="noopener">${esc(f.judul)}</a> © ${esc(f.oleh)} · <a href="${f.lisensiUrl}" target="_blank" rel="noopener">${esc(f.lisensi)}</a> · Wikimedia Commons`;
  const KAT = { Pantai: "Pantai & pulau", Alam: "Gunung & alam", Budaya: "Budaya & kota" };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get(k, def) { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };

  const state = {
    filter: "Semua", query: "", sort: "pilihan",
    user: store.get("lelana-lokasi", null),
    radius: 1500,
    saved: new Set(store.get("lelana-simpanan", []))
  };

  /* ---------- utilitas jarak ---------- */
  function jarak(a, b) {                           // rumus haversine (km)
    const R = 6371, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const km = (n) => n < 10 ? n.toFixed(1).replace(".", ",") : Math.round(n).toLocaleString("id-ID");
  function perjalanan(d) {                        // estimasi kasar, bukan rute sebenarnya
    if (d <= 350) { const j = d * 1.35 / 50; return j < 1 ? `± ${Math.max(10, Math.round(j * 60))} menit jalur darat` : `± ${Math.round(j)} jam jalur darat`; }
    return `± ${(d / 700 + 1.5).toFixed(1).replace(".", ",")} jam via pesawat`;
  }
  function durasi(d) {
    if (d < 150) return "Cukup sehari";
    if (d < 450) return "Pas untuk akhir pekan";
    if (d < 1200) return "Butuh 3–4 hari";
    return "Libur panjang";
  }
  const kotaTerdekat = (p) => KOTA.map(([n, lat, lon]) => ({ n, d: jarak(p, { lat, lon }) })).sort((a, b) => a.d - b.d)[0];
  const withDist = () => D.map(d => ({ d, km: state.user ? jarak(state.user, d) : null }));

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 3200);
  }

  /* ---------- GRID DESTINASI ---------- */
  function renderGrid() {
    const q = state.query.trim().toLowerCase();
    let list = withDist().filter(({ d }) =>
      (state.filter === "Semua" || d.kat === state.filter) &&
      (!q || [d.nama, d.lokasi, d.desc, ...d.tag].join(" ").toLowerCase().includes(q)));
    if (state.sort === "dekat" && state.user) list.sort((a, b) => a.km - b.km);
    if (state.sort === "nama") list.sort((a, b) => a.d.nama.localeCompare(b.d.nama));

    const grid = $("#grid"); grid.innerHTML = "";
    list.forEach(({ d, km: k }, i) => {
      const el = document.createElement("article");
      el.className = "card"; el.style.setProperty("--i", i); el.dataset.id = d.id;
      el.innerHTML = `<div class="card-inner" tabindex="0" role="button" aria-label="Lihat detail ${d.nama}">
          <div class="art"></div>
          <div class="card-top"><span class="chip ${k != null ? "dist" : ""}">${k != null ? km(k) + " km" : KAT[d.kat]}</span>
            <button class="heart ${state.saved.has(d.id) ? "on" : ""}" aria-label="Simpan ${d.nama}" aria-pressed="${state.saved.has(d.id)}">${state.saved.has(d.id) ? "♥" : "♡"}</button></div>
          <div class="card-info"><h3>${d.nama}</h3><p>${d.lokasi}</p><div class="tags">${d.tag.map(t => `<span>${t}</span>`).join("")}</div>${FOTO[d.id] ? `<small class="credit">${kreditPendek(FOTO[d.id])}</small>` : ""}</div>
        </div>`;
      LelanaArt.render($(".art", el), d);
      grid.appendChild(el);
    });
    $("#empty").hidden = list.length > 0;
    $("#result").textContent = `${list.length} tempat untuk cerita baru` + (state.sort === "dekat" && state.user ? " · urut dari yang terdekat" : "");
  }

  // Efek miring 3D + parallax lapisan (pakai event delegation)
  function tilt(card, e) {
    const inner = $(".card-inner", card), r = inner.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    inner.style.setProperty("--ry", `${x * 16}deg`); inner.style.setProperty("--rx", `${-y * 14}deg`);
    const sc = $(".scene", card);
    sc.style.setProperty("--mx", x * 2); sc.style.setProperty("--my", y * 2);
    sc.style.setProperty("--gx", `${(x + .5) * 100}%`); sc.style.setProperty("--gy", `${(y + .5) * 100}%`);
  }
  function untilt(card) {
    const inner = $(".card-inner", card); ["--rx", "--ry"].forEach(p => inner.style.removeProperty(p));
    const sc = $(".scene", card); ["--mx", "--my"].forEach(p => sc.style.removeProperty(p));
  }
  if (!reduce) {
    $("#grid").addEventListener("pointermove", e => { const c = e.target.closest(".card"); if (c && e.pointerType === "mouse") tilt(c, e); });
    $("#grid").addEventListener("pointerout", e => { const c = e.target.closest(".card"); if (c && !c.contains(e.relatedTarget)) untilt(c); });
  }
  $("#grid").addEventListener("click", e => {
    const card = e.target.closest(".card"); if (!card) return;
    const d = D.find(x => x.id === card.dataset.id);
    if (e.target.closest(".heart")) { toggleSave(d, e.target.closest(".heart")); return; }
    openDetail(d);
  });
  $("#grid").addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("card-inner")) { e.preventDefault(); openDetail(D.find(x => x.id === e.target.parentElement.dataset.id)); }
  });

  /* ---------- filter dengan "pil" yang bergeser ---------- */
  function movePill() {
    const a = $(".filters .active"), pill = $(".pill-bg");
    pill.style.width = a.offsetWidth + "px"; pill.style.transform = `translateX(${a.offsetLeft}px)`; pill.style.top = a.offsetTop + "px"; pill.style.height = a.offsetHeight + "px";
  }
  $$(".filters button").forEach(b => b.addEventListener("click", () => {
    $$(".filters button").forEach(x => x.classList.toggle("active", x === b));
    state.filter = b.dataset.filter; movePill(); renderGrid();
  }));
  addEventListener("resize", movePill);
  let typing; $("#search").addEventListener("input", e => { clearTimeout(typing); typing = setTimeout(() => { state.query = e.target.value; renderGrid(); }, 160); });
  $("#sort").addEventListener("change", e => { state.sort = e.target.value; renderGrid(); });

  /* ---------- SIMPANAN ---------- */
  function toggleSave(d, btn) {
    const on = !state.saved.has(d.id);
    on ? state.saved.add(d.id) : state.saved.delete(d.id);
    store.set("lelana-simpanan", [...state.saved]);
    $("#count").textContent = state.saved.size;
    const sv = $("#saved"); sv.classList.remove("bump"); void sv.offsetWidth; sv.classList.add("bump");
    $$(`.card[data-id="${d.id}"] .heart`).forEach(h => { h.classList.toggle("on", on); h.textContent = on ? "♥" : "♡"; h.setAttribute("aria-pressed", on); h.classList.add("pop"); });
    if (btn && btn.matches(".actions .button")) { btn.classList.toggle("on", on); btn.textContent = on ? "♥ Tersimpan" : "♡ Simpan"; }
    toast(on ? `${d.nama} disimpan ke daftar perjalananmu` : `${d.nama} dihapus dari simpanan`);
  }
  $("#saved").addEventListener("click", () => {
    const items = D.filter(d => state.saved.has(d.id));
    $("#detail-content").innerHTML = `<div class="saved-list"><div class="eyebrow green">DAFTAR PERJALANANMU</div><h3>Simpanan</h3>
      ${items.length ? `<ol class="near-list">${items.map((d, i) => itemHTML(d, state.user ? jarak(state.user, d) : null, i)).join("")}</ol>`
        : `<p class="near-empty" style="color:var(--muted)">Belum ada yang disimpan. Tekan ♡ pada kartu destinasi untuk mulai menyusun rencana.</p>`}</div>`;
    $$("#detail-content .thumb").forEach(t => LelanaArt.render(t, D.find(d => d.id === t.dataset.id)));
    $$("#detail-content .near-item").forEach(b => b.addEventListener("click", () => openDetail(D.find(d => d.id === b.dataset.id))));
    showDialog();
  });

  /* ---------- KREDIT FOTO (footer) ---------- */
  const kl = $("#kredit-list");
  if (kl) kl.innerHTML = [...D.map(d => [d.nama, FOTO[d.id]]), ["Beranda — Pura Ulun Danu Bratan, Bali", FOTO.hero]]
    .filter(([, f]) => f).map(([n, f]) => `<li><b>${esc(n)}</b> — ${kreditLengkap(f)}</li>`).join("");

  /* ---------- DIALOG DETAIL ---------- */
  const dlg = $("#detail");
  function showDialog() { if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  $(".close", dlg).addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

  function openDetail(d) {
    const k = state.user ? jarak(state.user, d) : null, saved = state.saved.has(d.id);
    const maps = `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lon}` + (state.user ? `&origin=${state.user.lat},${state.user.lon}` : "");
    $("#detail-content").innerHTML = `<div class="detail">
      <div class="detail-art"><span class="chip">${KAT[d.kat]}</span><div class="art"></div>${FOTO[d.id] ? `<p class="photo-credit">${kreditLengkap(FOTO[d.id])}</p>` : ""}</div>
      <div class="detail-body">
        <div class="eyebrow green">${d.tag.join(" · ").toUpperCase()}</div>
        <h3>${d.nama}</h3><p class="loc">${d.lokasi}</p>
        <p>${d.desc}</p>
        <div class="facts">
          <div class="fact"><small>Waktu terbaik</small><b>${d.waktu}</b></div>
          <div class="fact"><small>Kisaran biaya</small><b>${"●".repeat(d.biaya)}${"○".repeat(3 - d.biaya)} ${["", "Hemat", "Menengah", "Premium"][d.biaya]}</b></div>
          <div class="fact"><small>Dari lokasimu</small><b>${k != null ? `${km(k)} km · ${perjalanan(k)}` : "Aktifkan lokasi untuk melihat jarak"}</b></div>
          <div class="fact"><small>Cuaca sekarang</small><b id="weather">Memuat…</b></div>
        </div>
        <h4>Yang bisa dilakukan</h4><ul>${d.aktivitas.map(a => `<li>${a}</li>`).join("")}</ul>
        <h4>Tips</h4><p class="tip">${d.tips}</p>
        <div class="actions">
          <button class="button save ${saved ? "on" : ""}">${saved ? "♥ Tersimpan" : "♡ Simpan"}</button>
          <a class="button alt" href="${maps}" target="_blank" rel="noopener">Rute di Google Maps ↗</a>
          <button class="button alt globe-btn">Lihat di globe ◎</button>
        </div>
      </div></div>`;
    const art = LelanaArt.render($(".detail-art .art", dlg), d);
    $(".detail-art", dlg).addEventListener("pointermove", e => {
      const r = e.currentTarget.getBoundingClientRect();
      art.style.setProperty("--mx", ((e.clientX - r.left) / r.width - .5) * 2);
      art.style.setProperty("--my", ((e.clientY - r.top) / r.height - .5) * 2);
    });
    $(".save", dlg).addEventListener("click", e => toggleSave(d, e.currentTarget));
    $(".globe-btn", dlg).addEventListener("click", () => { dlg.close(); focusOnGlobe(d); });
    showDialog();
    cuaca(d);
  }

  // Cuaca terkini dari Open-Meteo (gratis, tanpa API key). Jika gagal, tampilkan pesan.
  const WMO = c => c === 0 ? "Cerah" : c <= 2 ? "Cerah berawan" : c === 3 ? "Berawan" : c <= 48 ? "Berkabut" : c <= 57 ? "Gerimis" : c <= 67 ? "Hujan" : c <= 77 ? "Salju" : c <= 82 ? "Hujan lokal" : "Badai petir";
  const cuacaCache = {};
  async function cuaca(d) {
    const el = () => $("#weather");
    try {
      const j = cuacaCache[d.id] || (cuacaCache[d.id] = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${d.lat}&longitude=${d.lon}&current=temperature_2m,weather_code&timezone=auto`).then(r => r.ok ? r.json() : Promise.reject()));
      if (el()) el().textContent = `${Math.round(j.current.temperature_2m)}°C · ${WMO(j.current.weather_code)}`;
    } catch { delete cuacaCache[d.id]; if (el()) el().textContent = "Tidak tersedia (offline)"; }
  }

  /* ---------- GLOBE + GEOLOCATION ---------- */
  const globe = new LelanaGlobe($("#globe"), { onPick: d => openDetail(d) });
  globe.setMarkers(D);
  $("#zoom-in").onclick = () => globe.zoomBy(1.4);
  $("#zoom-out").onclick = () => globe.zoomBy(1 / 1.4);
  $("#zoom-home").onclick = () => state.user ? globe.flyTo(state.user.lat, state.user.lon, 1.8) : globe.flyTo(-2.5, 118, 2.1);
  // Saat globe pertama kali terlihat, terbang ke Indonesia
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); if (!state.user) setTimeout(() => globe.flyTo(-2.5, 118, 2.1, 2200), 300); } }, { threshold: .4 }).observe($("#globe"));

  function focusOnGlobe(d) {
    $("#dekat").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    globe.active = d; globe.flyTo(d.lat, d.lon, 3.2, 1600);
  }

  function itemHTML(d, k, i) {
    return `<li><button class="near-item" data-id="${d.id}" style="--i:${i}">
      <div class="thumb" data-id="${d.id}"></div>
      <div><h4>${d.nama}</h4><small>${d.lokasi}${k != null ? " · " + perjalanan(k) : ""}</small>${k != null ? `<span class="tagline">${durasi(k)}</span>` : ""}</div>
      <div class="km">${k != null ? km(k) + `<small> km</small>` : ""}</div></button></li>`;
  }

  function renderNear() {
    const list = $("#near-list"), wrap = $("#radius-wrap");
    wrap.classList.toggle("off", !state.user);
    if (!state.user) {
      list.innerHTML = `<li class="near-empty"><strong>Belum ada lokasi.</strong> Tekan “Gunakan lokasiku” atau pilih kota asal, lalu Lelana akan menyusun rekomendasi dari yang paling dekat.</li>`;
      globe.setRoutes([]); return;
    }
    const all = withDist().sort((a, b) => a.km - b.km);
    const inR = all.filter(x => x.km <= state.radius);
    if (!inR.length) {
      list.innerHTML = `<li class="near-empty"><strong>Belum ada destinasi dalam ${km(state.radius)} km.</strong> Geser jarak maksimal sedikit lebih jauh — yang terdekat adalah ${all[0].d.nama} (${km(all[0].km)} km).</li>`;
      globe.setRoutes([]); return;
    }
    list.innerHTML = inR.slice(0, 6).map((x, i) => itemHTML(x.d, x.km, i)).join("");
    $$(".thumb", list).forEach(t => LelanaArt.render(t, D.find(d => d.id === t.dataset.id)));
    $$(".near-item", list).forEach(b => {
      const d = D.find(x => x.id === b.dataset.id);
      b.addEventListener("mouseenter", () => { globe.active = d; });
      b.addEventListener("mouseleave", () => { globe.active = null; });
      b.addEventListener("click", () => openDetail(d));
    });
    globe.setRoutes(inR.slice(0, 3).map(x => x.d));
  }

  function setUser(lat, lon, label, src) {
    state.user = { lat, lon, label, src };
    store.set("lelana-lokasi", { lat: +lat.toFixed(2), lon: +lon.toFixed(2), label, src });
    globe.setUser(state.user);
    globe.flyTo(lat, lon, 1.8, 1800);
    const opt = $('#sort option[value="dekat"]'); opt.disabled = false;
    if (state.sort === "pilihan") { state.sort = "dekat"; $("#sort").value = "dekat"; }
    // atur radius otomatis agar minimal 3 rekomendasi tampil
    const sorted = D.map(d => jarak(state.user, d)).sort((a, b) => a - b);
    if (sorted[2] > state.radius) { state.radius = Math.min(4000, Math.ceil(sorted[2] / 50) * 50 + 50); $("#radius").value = state.radius; updateRadiusLabel(); }
    setStatus(`◎ ${label}`, false, true);
    renderNear(); renderGrid();
  }
  function setStatus(html, loading, clearable) {
    const s = $("#status"); s.classList.toggle("loading", !!loading);
    s.innerHTML = html + (clearable ? `<button class="clear" id="clear-loc">hapus lokasi</button>` : "");
    if (clearable) $("#clear-loc").onclick = () => {
      state.user = null; store.set("lelana-lokasi", null); globe.setUser(null); $("#city").value = "";
      const opt = $('#sort option[value="dekat"]'); opt.disabled = true;
      if (state.sort === "dekat") { state.sort = "pilihan"; $("#sort").value = "pilihan"; }
      setStatus(""); renderNear(); renderGrid(); globe.flyTo(-2.5, 118, 2.1);
    };
  }

  function locate() {
    $("#dekat").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    if (!("geolocation" in navigator)) { setStatus("Browser ini tidak mendukung geolocation. Pilih kota asal secara manual."); return; }
    setStatus("Mencari lokasimu…", true);
    navigator.geolocation.getCurrentPosition(pos => {
      const p = { lat: pos.coords.latitude, lon: pos.coords.longitude }, k = kotaTerdekat(p);
      const label = k.d < 60 ? `Lokasimu: sekitar ${k.n}` : `Lokasimu: ${km(k.d)} km dari ${k.n}`;
      setUser(p.lat, p.lon, label, "gps");
      toast("Lokasi ditemukan — rekomendasi sudah diurutkan dari yang terdekat");
    }, err => {
      const msg = { 1: "Izin lokasi ditolak.", 2: "Lokasi tidak dapat ditentukan.", 3: "Waktu mencari lokasi habis." }[err.code] || "Lokasi gagal dibaca.";
      setStatus(`${msg} Kamu tetap bisa memilih kota asal di samping.`);
      $("#city").focus();
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
  }
  $$("[data-locate]").forEach(b => b.addEventListener("click", locate));

  const citySel = $("#city");
  KOTA.forEach(([n], i) => citySel.insertAdjacentHTML("beforeend", `<option value="${i}">${n}</option>`));
  citySel.addEventListener("change", () => {
    if (citySel.value === "") return;
    const [n, lat, lon] = KOTA[citySel.value]; setUser(lat, lon, `Berangkat dari ${n}`, "kota");
  });

  function updateRadiusLabel() { $("#radius-val").textContent = `${km(state.radius)} km`; }
  $("#radius").addEventListener("input", e => { state.radius = +e.target.value; updateRadiusLabel(); renderNear(); });

  /* ---------- TICKER ---------- */
  const names = D.map(d => `<span>${d.nama}</span>`).join("");
  $("#ticker").innerHTML = names + names;

  /* ---------- SCROLL: progress, header, parallax hero ---------- */
  const header = $("header"), prog = $("#progress"), heroMedia = $(".hero-media");
  let lastY = 0, ticking = false;
  function onScroll() {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    header.classList.toggle("solid", y > innerHeight * .8);
    header.classList.toggle("hide", y > lastY && y > innerHeight && !dlg.open);
    lastY = y;
    if (!reduce && y < innerHeight) heroMedia.style.transform = `translate3d(var(--hx,0),${y * .3}px,0)`;
    ticking = false;
  }
  addEventListener("scroll", () => { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });

  if (!reduce) $("#hero").addEventListener("pointermove", e => {
    const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
    heroMedia.style.setProperty("--hx", `${x * -24}px`);
    heroMedia.style.translate = `0 ${y * -16}px`;
  });

  /* ---------- tombol "magnetis" ---------- */
  if (!reduce) $$(".magnetic").forEach(b => {
    b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`; });
    b.addEventListener("pointerleave", () => { b.style.transform = ""; });
  });

  /* ---------- reveal saat digulir ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .15 });
  $$(".reveal").forEach((el, i) => { el.style.setProperty("--delay", `${(i % 4) * 90}ms`); io.observe(el); });

  /* ---------- mulai ---------- */
  $("#count").textContent = state.saved.size;
  updateRadiusLabel();
  renderGrid();
  if (state.user) setUser(state.user.lat, state.user.lon, state.user.label, state.user.src); else renderNear();
  requestAnimationFrame(() => { movePill(); document.body.classList.add("loaded"); });
  if (document.fonts) document.fonts.ready.then(movePill);
})();
