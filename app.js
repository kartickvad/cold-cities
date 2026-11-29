"use strict";
// ---------- bands (exact integer thresholds on the 10-year total; D = total / 10) ----------
const BANDS = [
  { max: 600,  name: "60 h or less", note: "no AC needed", color: "#08306b" },
  { max: 1080, name: "60–108 h", note: "", color: "#2171b5" },
  { max: 2160, name: "108–216 h", note: "", color: "#6baed6" },
  { max: 4330, name: "216–433 h", note: "", color: "#c6dbef" },
  { max: 8660, name: "433–866 h", note: "similar to Bangalore, not worth moving for", color: "#fd8d3c" },
  { max: Infinity, name: "More than 866 h", note: "hotter than Bangalore", color: "#e31a1c" },
];
const band = tot => BANDS.find(b => tot <= b.max);
// ---------- tile index: skip requests for all-ocean tiles ----------
const EMPTY_PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4XmNgYGBgAAAABQABGWkDzwAAAABJRU5ErkJggg=="), c => c.charCodeAt(0)).buffer;
let tileIndex = null;
const idxReady = fetch("tiles/index.bin").then(r => r.arrayBuffer()).then(b => { tileIndex = new Uint8Array(b); });
const zoff = []; { let o = 0; for (let z = 0; z <= 9; z++) { zoff.push(o); o += Math.ceil((1 << (2 * z)) / 8); } }   // each zoom's bitset is padded to whole bytes
function hasTile(z, x, y) {
  if (!tileIndex || z > 9) return false;
  const n = 1 << z, bit = y * n + x;
  return (tileIndex[zoff[z] + (bit >> 3)] >> (bit & 7)) & 1;
}
maplibregl.addProtocol("hot", async (params, abort) => {
  await idxReady;
  const [z, x, y] = params.url.slice(6).split("/").map(Number);
  if (!hasTile(z, x, y)) return { data: EMPTY_PNG };
  const r = await fetch(`tiles/${z}/${x}/${y}.png`, { signal: abort.signal });
  if (!r.ok) return { data: EMPTY_PNG };
  return { data: await r.arrayBuffer() };
});
// ---------- label anchors: right, left, top-right, bottom-right, top-left, bottom-left, top, bottom ----------
const RO = 8.5 / 11.5, DG = RO / Math.SQRT2;
const POS = { R: ["left", [RO, 0]], L: ["right", [-RO, 0]], TR: ["bottom-left", [DG, -DG]], BR: ["top-left", [DG, DG]],
              TL: ["bottom-right", [-DG, -DG]], BL: ["top-right", [-DG, DG]], T: ["bottom", [0, -RO]], B: ["top", [0, RO]] };
const ORDER = ["R", "L", "TR", "BR", "TL", "BL", "T", "B"];
const flat = o => o.flatMap(k => POS[k]);
const anchorExpr = ["match", ["get", "a"]];
for (let k = 1; k <= 8; k++) { const o = [ORDER[k - 1], ...ORDER.filter((_, i) => i !== k - 1)]; anchorExpr.push(k, ["literal", flat(o)]); }
anchorExpr.push(["literal", flat(ORDER)]);
function ringImage() {
  const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1)), S = 15 * dpr, c = document.createElement("canvas");
  c.width = c.height = S; const g = c.getContext("2d"), m = S / 2;
  g.lineWidth = 3 * dpr; g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(m, m, 5 * dpr, 0, 2 * Math.PI); g.stroke();
  g.lineWidth = 1 * dpr; g.strokeStyle = "#1a1a1a"; g.beginPath(); g.arc(m, m, 5 * dpr, 0, 2 * Math.PI); g.stroke();
  return { img: g.getImageData(0, 0, S, S), dpr };
}
const map = new maplibregl.Map({
  container: "map",
  style: {
    version: 8, glyphs: "fonts/{fontstack}/{range}.pbf",
    sources: { hot: { type: "raster", tiles: ["hot://{z}/{x}/{y}"], tileSize: 256, minzoom: 0, maxzoom: 9, bounds: [-180, -85.0511, 180, 85.0511] } },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#d9d9d9" } },
      { id: "hot", type: "raster", source: "hot", paint: { "raster-resampling": "nearest", "raster-fade-duration": 0 } },
    ],
  },
  bounds: [[-180, -58], [180, 78]], minZoom: 0, maxZoom: 14, renderWorldCopies: false, dragRotate: false, pitchWithRotate: false,
  attributionControl: false, hash: true,
});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");
let PLACES = [];
function symbolLayout(extra) {
  return Object.assign({
    "icon-image": "ring", "icon-allow-overlap": false, "icon-padding": 0,
    "text-field": ["get", "n"], "text-font": ["Noto Sans Regular"], "text-size": 11.5, "text-max-width": 40,
    "text-variable-anchor-offset": anchorExpr, "text-justify": "auto", "text-padding": 1, "text-allow-overlap": false,
    "symbol-sort-key": ["get", "r"],
  }, extra || {});
}
const PAINT = { "text-color": "#1a1a1a", "text-halo-color": "#ffffff", "text-halo-width": 1, "text-halo-blur": 0 };
async function init() {
  const d = await (await fetch("cities.json")).json();
  const { img, dpr } = ringImage(); map.addImage("ring", img, { pixelRatio: dpr });
  const feats = d.c.map(c => ({ type: "Feature", geometry: { type: "Point", coordinates: [c[2], c[1]] }, properties: { n: c[0], r: c[3], z: c[4], a: c[5] } }));
  const must = d.must.map((c, i) => ({ type: "Feature", geometry: { type: "Point", coordinates: [c[2], c[1]] }, properties: { n: c[0], r: i, a: c[3] } }));
  map.addSource("cities", { type: "geojson", data: { type: "FeatureCollection", features: feats } });
  map.addSource("must", { type: "geojson", data: { type: "FeatureCollection", features: must } });
  // one layer per minimum zoom; layers higher in the stack are placed first, so bigger economies win collisions
  const zs = [...new Set(d.c.map(c => c[4]))].sort((a, b) => b - a);
  for (const z of zs) map.addLayer({ id: "c" + z, type: "symbol", source: "cities", minzoom: z, filter: ["==", ["get", "z"], z], layout: symbolLayout(), paint: PAINT });
  map.addLayer({ id: "must", type: "symbol", source: "must", layout: symbolLayout(), paint: PAINT });   // top: wins every overlap
  PLACES = d.must.map(c => ({ n: c[0], lat: c[1], lon: c[2], r: -1, k: "your place" })).concat(d.c.map(c => ({ n: c[0], lat: c[1], lon: c[2], r: c[3], k: "" })));
  PLACES.forEach(p => p.s = norm(p.n));
}
map.on("load", init);
// ---------- click: exact value of the 30" pixel ----------
const chunkCache = new Map();
async function chunk(ci, cj) {
  const key = ci + "_" + cj;
  if (chunkCache.has(key)) return chunkCache.get(key);
  const p = (async () => {
    const r = await fetch(`v/${key}.bin`); if (!r.ok) return null;
    const raw = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
    const n = 240 * 240, v = new Int32Array(n);
    for (let i = 0; i < 240; i++) { let acc = 0; for (let j = 0; j < 240; j++) { const k = i * 240 + j, zz = raw[k] | (raw[n + k] << 8) | (raw[2 * n + k] << 16); acc += (zz >>> 1) ^ -(zz & 1); v[k] = acc; } }
    return v;
  })();
  chunkCache.set(key, p); return p;
}
const fmt = x => x.toLocaleString("en-IN", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
map.on("click", async e => {
  const lat = e.lngLat.lat, lon = e.lngLat.lng;
  const i = Math.floor((90 - lat) * 120), j = Math.floor((lon + 180) * 120);
  let html = `<div class="k">${lat.toFixed(4)}°, ${lon.toFixed(4)}°</div>`;
  if (i < 0 || i >= 21600 || j < 0 || j >= 43200) return;
  const v = await chunk(Math.floor(i / 240), Math.floor(j / 240));
  const tot = v ? v[(i % 240) * 240 + (j % 240)] : 0x7fffff;
  if (tot === 0x7fffff) html = `<div class="v">No data</div><div>Ocean, large lake or Antarctica</div>` + html;
  else { const b = band(tot); html = `<div class="v">${fmt(tot / 10)} hot hours a year</div><div><span style="display:inline-block;width:12px;height:12px;background:${b.color};border:1px solid #1a1a1a;vertical-align:-1px"></span> ${b.name}${b.note ? " — " + b.note : ""}</div><div class="k">Bangalore (August Park) = 866</div>` + html; }
  new maplibregl.Popup({ closeButton: true, maxWidth: "320px" }).setLngLat(e.lngLat).setHTML(html).addTo(map);
});
// ---------- search ----------
const norm = s => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const q = document.getElementById("q"), res = document.getElementById("results");
let hits = [], sel = 0;
function show() {
  res.innerHTML = ""; hits.forEach((h, k) => {
    const d = document.createElement("div"); d.className = k === sel ? "sel" : "";
    d.innerHTML = `${h.n} <span class="k">${h.k || (h.lat.toFixed(2) + "°, " + h.lon.toFixed(2) + "°")}</span>`;
    d.onclick = () => go(h); res.appendChild(d);
  });
}
function go(h) { map.flyTo({ center: [h.lon, h.lat], zoom: Math.max(map.getZoom(), 10), speed: 1.6 }); res.innerHTML = ""; q.blur(); }
q.addEventListener("input", () => {
  const s = norm(q.value); sel = 0;
  if (s.length < 2) { hits = []; show(); return; }
  const pre = [], sub = [];
  for (const p of PLACES) { if (p.s.startsWith(s)) pre.push(p); else if (pre.length < 12 && p.s.includes(" " + s)) sub.push(p); if (pre.length >= 12) break; }
  hits = pre.concat(sub).slice(0, 12); show();
});
q.addEventListener("keydown", async e => {
  if (e.key === "ArrowDown") { sel = Math.min(sel + 1, hits.length - 1); show(); e.preventDefault(); }
  else if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); show(); e.preventDefault(); }
  else if (e.key === "Enter") {
    if (hits.length) go(hits[sel]);
    else if (q.value.trim()) {   // anything else: OpenStreetMap's geocoder
      try {
        const r = await (await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=5&q=" + encodeURIComponent(q.value))).json();
        hits = r.map(x => ({ n: x.display_name.split(",").slice(0, 3).join(","), lat: +x.lat, lon: +x.lon, k: "OpenStreetMap" })); sel = 0;
        if (hits.length === 1) go(hits[0]); else show();
      } catch (err) { res.innerHTML = "<div>No match</div>"; }
    }
  } else if (e.key === "Escape") { res.innerHTML = ""; }
});
