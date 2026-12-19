// DriveKas — Order Offline (Peta Satelit ArcGIS, Rute OSRM Multi-Stop, Tol Gol. I & Rp 7.500/KM)
const POINT_DEFS = [
  { key: 'start', badge: 'M', hex: '#0D254F', title: 'Titik Mulai', hint: 'Ketuk peta untuk set Titik Mulai', border: 'border-navy-900 bg-navy-50/60', dot: 'bg-navy-900', optional: false },
  { key: 'pickup', badge: 'J', hex: '#059669', title: 'Titik Jemput', hint: 'Ketuk peta untuk set Titik Jemput', border: 'border-emerald-600 bg-emerald-50/60', dot: 'bg-emerald-600', optional: false },
  { key: 'stop1', badge: '1', hex: '#2563EB', title: 'Titik Tujuan Pertama', hint: 'Ketuk peta untuk set Titik Tujuan Pertama', border: 'border-blue-600 bg-blue-50/60', dot: 'bg-blue-600', optional: true },
  { key: 'stop2', badge: '2', hex: '#4F46E5', title: 'Titik Tujuan Kedua', hint: 'Ketuk peta untuk set Titik Tujuan Kedua', border: 'border-indigo-600 bg-indigo-50/60', dot: 'bg-indigo-600', optional: true },
  { key: 'stop3', badge: '3', hex: '#7C3AED', title: 'Titik Tujuan Ketiga', hint: 'Ketuk peta untuk set Titik Tujuan Ketiga', border: 'border-violet-600 bg-violet-50/60', dot: 'bg-violet-600', optional: true },
  { key: 'stop4', badge: '4', hex: '#E11D48', title: 'Titik Tujuan Keempat', hint: 'Ketuk peta untuk set Titik Tujuan Keempat', border: 'border-rose-600 bg-rose-50/60', dot: 'bg-rose-600', optional: true },
  { key: 'dropoff', badge: 'T', hex: '#F06A14', title: 'Titik Tujuan Akhir', hint: 'Ketuk peta untuk set Titik Tujuan Akhir', border: 'border-brand-500 bg-brand-50/60', dot: 'bg-brand-500', optional: false }
];

const POINT_META = Object.fromEntries(POINT_DEFS.map(d => [d.key, d]));
const DROP_KEYS = ['stop1', 'stop2', 'stop3', 'stop4', 'dropoff'];

const offState = {
  activePoint: 'start',
  distMode: 'total',
  selectedTolls: new Set(),
  points: { start: null, pickup: null, stop1: null, stop2: null, stop3: null, stop4: null, dropoff: null },
  leg1Km: 0, leg1Min: 0,
  leg2Km: 0, leg2Min: 0,
  routeSource: ''
};

let offlineMap = null;
let satLayer = null;
let labelLayer = null;
let streetLayer = null;
let offMarkers = { start: null, pickup: null, stop1: null, stop2: null, stop3: null, stop4: null, dropoff: null };
let offRouteLayers = [];
let offlineInitialized = false;

function haversineKm(a, b) {
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const lat1 = a.lat * Math.PI / 180;
  const lat2 = b.lat * Math.PI / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function createPinIcon(letter, bg) {
  return L.divIcon({
    className: '',
    html: `<div class="custom-pin" style="background:${bg}">${letter}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15]
  });
}

function initOfflineMap() {
  if (offlineMap || typeof L === 'undefined') return;
  offlineMap = L.map('offline-map', { zoomControl: true }).setView([-6.105, 106.668], 12);

  satLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: 'Imagery &copy; Esri'
  }).addTo(offlineMap);

  labelLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19
  }).addTo(offlineMap);

  streetLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: '&copy; Esri'
  });

  offlineMap.on('click', e => {
    const key = offState.activePoint;
    setOfflinePoint(key, e.latlng.lat, e.latlng.lng, `${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`, true);
    reverseGeocodeLabel(key, e.latlng.lat, e.latlng.lng);
  });
}

function renderTollCheckboxes() {
  const wrap = document.getElementById('off-toll-list');
  if (!wrap) return;
  wrap.innerHTML = TOLL_RATES_2026.map(t => {
    const checked = offState.selectedTolls.has(t.id);
    return `
      <label class="flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition text-xs ${checked ? 'border-brand-500 bg-brand-50/70' : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100'}">
        <span class="flex items-center gap-2 min-w-0">
          <input type="checkbox" data-toll-id="${t.id}" ${checked ? 'checked' : ''} class="accent-brand-500 w-4 h-4 shrink-0" />
          <span class="font-semibold text-navy-900 truncate">${escapeHtml(t.name)}</span>
        </span>
        <span class="font-bold text-brand-600 shrink-0">${fmtRp(t.price)}</span>
      </label>`;
  }).join('');
  wrap.querySelectorAll('input[data-toll-id]').forEach(cb => {
    cb.addEventListener('change', () => {
      if (cb.checked) offState.selectedTolls.add(cb.dataset.tollId);
      else offState.selectedTolls.delete(cb.dataset.tollId);
      renderTollCheckboxes();
      updateOfflinePricing();
    });
  });
}

function setActivePoint(key) {
  const meta = POINT_META[key] || POINT_META.start;
  offState.activePoint = meta.key;
  document.getElementById('off-active-badge').className = `w-2.5 h-2.5 rounded-full ${meta.dot}`;
  document.getElementById('off-map-hint').textContent = meta.hint;
  document.querySelectorAll('.point-row').forEach(row => {
    const isAct = row.dataset.pointRow === meta.key;
    row.className = `point-row rounded-2xl p-2.5 sm:p-3 cursor-pointer transition ${isAct ? 'border-2 ' + meta.border : 'border border-slate-200 bg-slate-50/60'}`;
  });
}

function setOfflinePoint(key, lat, lng, label, autoAdvance = false) {
  const meta = POINT_META[key];
  if (!meta) return;
  offState.points[key] = { lat, lng, label };
  const inp = document.getElementById(`off-${key}-label`);
  if (inp) inp.value = label;

  if (offlineMap) {
    if (offMarkers[key]) {
      offMarkers[key].setLatLng([lat, lng]);
    } else {
      offMarkers[key] = L.marker([lat, lng], { icon: createPinIcon(meta.badge, meta.hex), draggable: true }).addTo(offlineMap);
      offMarkers[key].on('dragend', () => {
        const p = offMarkers[key].getLatLng();
        offState.points[key] = { lat: p.lat, lng: p.lng, label: `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` };
        const iEl = document.getElementById(`off-${key}-label`);
        if (iEl) iEl.value = offState.points[key].label;
        reverseGeocodeLabel(key, p.lat, p.lng);
        calculateOfflineRoute();
      });
    }
  }

  if (autoAdvance) {
    if (key === 'start' && !offState.points.pickup) setActivePoint('pickup');
    else if (key === 'pickup' && !offState.points.dropoff) setActivePoint('dropoff');
    else if (key.startsWith('stop') && !offState.points.dropoff) setActivePoint('dropoff');
  }
  calculateOfflineRoute();
}

function clearOfflinePoint(key) {
  offState.points[key] = null;
  const inp = document.getElementById(`off-${key}-label`);
  if (inp) inp.value = '';
  if (offMarkers[key] && offlineMap) {
    offlineMap.removeLayer(offMarkers[key]);
    offMarkers[key] = null;
  }
  calculateOfflineRoute();
}

function useGpsForPoint(key) {
  if (!navigator.geolocation) {
    showToast('GPS tidak didukung di browser ini');
    return;
  }
  const meta = POINT_META[key] || POINT_META.start;
  showToast(`Mencari GPS untuk ${meta.title}...`);
  navigator.geolocation.getCurrentPosition(pos => {
    const { latitude, longitude } = pos.coords;
    setOfflinePoint(key, latitude, longitude, `GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`, true);
    if (offlineMap) offlineMap.setView([latitude, longitude], 15);
    reverseGeocodeLabel(key, latitude, longitude);
    showToast(`${meta.title} diset dari GPS`);
  }, () => {
    showToast(`Izin GPS ditolak — ketuk peta untuk pilih ${meta.title}`);
  }, { enableHighAccuracy: true, timeout: 9000 });
}

async function reverseGeocodeLabel(key, lat, lng) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=17`);
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.display_name) {
      const shortName = data.display_name.split(',').slice(0, 3).join(', ');
      if (offState.points[key]) {
        offState.points[key].label = shortName;
        const inp = document.getElementById(`off-${key}-label`);
        if (inp) inp.value = shortName;
      }
    }
  } catch (e) {}
}

function parseCoordsOrGoogleMapsLink(raw) {
  const s = raw.trim();
  const direct = s.match(/^(-?\d{1,2}\.\d{3,})\s*[,\s]+\s*(-?\d{1,3}\.\d{3,})$/);
  if (direct) return { lat: parseFloat(direct[1]), lng: parseFloat(direct[2]) };
  const atMatch = s.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
  if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
  const qMatch = s.match(/[?&](?:q|ll|query|destination)=(-?\d{1,2}\.\d+)(?:%2C|,)\s*(-?\d{1,3}\.\d+)/i);
  if (qMatch) return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };
  const dMatch = s.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
  if (dMatch) return { lat: parseFloat(dMatch[1]), lng: parseFloat(dMatch[2]) };
  return null;
}

async function searchOfflinePlace() {
  const q = document.getElementById('off-search-input').value.trim();
  const box = document.getElementById('off-search-results');
  if (!q) { box.classList.add('hidden'); return; }

  const parsed = parseCoordsOrGoogleMapsLink(q);
  if (parsed && parsed.lat >= -12 && parsed.lat <= 7 && parsed.lng >= 94 && parsed.lng <= 142) {
    setOfflinePoint(offState.activePoint, parsed.lat, parsed.lng, `${parsed.lat.toFixed(5)}, ${parsed.lng.toFixed(5)}`, true);
    if (offlineMap) offlineMap.setView([parsed.lat, parsed.lng], 17);
    reverseGeocodeLabel(offState.activePoint, parsed.lat, parsed.lng);
    box.classList.add('hidden');
    showToast('Titik dipasang dari koordinat / link Google Maps!');
    return;
  }

  // Detect short Google Maps links (maps.app.goo.gl / goo.gl/maps)
  if (/^https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(q)) {
    const safeUrl = q.replace(/"/g, '&quot;');
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="p-3.5 space-y-2.5 bg-amber-50/80 text-navy-900">
        <p class="font-bold text-xs text-amber-900">Link pendek Google Maps terdeteksi</p>
        <p class="text-[11px] text-amber-800 leading-relaxed">
          Koordinat tersembunyi di balik link pendek. Ketuk <strong>Buka Link</strong> di bawah, tunggu terbuka penuh di Chrome, lalu salin <strong>URL panjang</strong> dari kolom alamat (atau tekan tahan pin merah untuk menyalin koordinat) dan tempel kembali di kotak ini.
        </p>
        <div class="flex flex-wrap gap-2">
          <a href="${safeUrl}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 bg-brand-500 hover:bg-brand-600 text-white text-[11px] font-bold px-3.5 py-2 rounded-full transition">Buka Link Google Maps ↗</a>
          <button type="button" id="btn-clear-shortlink" class="bg-white border border-amber-300 text-amber-900 text-[11px] font-semibold px-3.5 py-2 rounded-full hover:bg-amber-100 transition">Hapus & Tempel Ulang</button>
        </div>
      </div>`;
    const clrBtn = document.getElementById('btn-clear-shortlink');
    if (clrBtn) {
      clrBtn.addEventListener('click', () => {
        const inp = document.getElementById('off-search-input');
        inp.value = '';
        inp.focus();
        box.classList.add('hidden');
      });
    }
    return;
  }

  box.classList.remove('hidden');
  box.innerHTML = `<div class="p-3 text-slate-500">Mencari "${escapeHtml(q)}" di Photon & OpenStreetMap...</div>`;

  const refLat = (offState.points.start && offState.points.start.lat) || -6.12;
  const refLng = (offState.points.start && offState.points.start.lng) || 106.68;
  const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${refLat}&lon=${refLng}&limit=8`;
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&addressdetails=1&limit=8&viewbox=106.25,-5.85,107.25,-6.85&q=${encodeURIComponent(q)}`;

  const [photonRes, nomRes] = await Promise.allSettled([
    fetch(photonUrl).then(r => r.ok ? r.json() : null),
    fetch(nomUrl).then(r => r.ok ? r.json() : null)
  ]);

  const merged = [];
  const seen = new Set();
  function pushItem(title, subtitle, lat, lng, source) {
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (seen.has(key)) return;
    seen.add(key);
    merged.push({ title, subtitle, lat, lng, source });
  }

  if (photonRes.status === 'fulfilled' && photonRes.value && Array.isArray(photonRes.value.features)) {
    photonRes.value.features.forEach(f => {
      const p = f.properties || {};
      const [lng, lat] = (f.geometry && f.geometry.coordinates) || [null, null];
      if (lat === null || lng === null) return;
      if (p.countrycode && p.countrycode.toUpperCase() !== 'ID') return;
      const title = p.name || p.street || p.city || q;
      const sub = [p.street, p.district, p.city, p.state].filter(Boolean).join(', ');
      pushItem(title, sub || title, lat, lng, 'Photon');
    });
  }

  if (nomRes.status === 'fulfilled' && Array.isArray(nomRes.value)) {
    nomRes.value.forEach(it => {
      const parts = (it.display_name || '').split(',');
      pushItem(parts.slice(0, 2).join(', ').trim(), it.display_name, parseFloat(it.lat), parseFloat(it.lon), 'OSM');
    });
  }

  if (merged.length === 0) {
    try {
      const fbRes = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=8&q=${encodeURIComponent(q)}`);
      if (fbRes.ok) {
        const fbItems = await fbRes.json();
        if (Array.isArray(fbItems)) {
          fbItems.forEach(it => {
            const parts = (it.display_name || '').split(',');
            pushItem(parts.slice(0, 2).join(', ').trim(), it.display_name, parseFloat(it.lat), parseFloat(it.lon), 'OSM');
          });
        }
      }
    } catch (e) {}
  }

  if (merged.length === 0) {
    const gmSearch = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
    box.innerHTML = `
      <div class="p-3.5 space-y-2 text-slate-600">
        <p class="font-semibold text-navy-900">Tempat "${escapeHtml(q)}" belum terdaftar di peta gratis (OSM/Photon).</p>
        <p class="text-[11px]">Cari di Google Maps, lalu salin link panjang/koordinatnya dan tempel kembali di kotak pencarian ini — atau ketuk titiknya langsung di peta satelit.</p>
        <a href="${gmSearch}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 bg-brand-500 text-white text-[11px] font-bold px-3.5 py-1.5 rounded-full">Cari di Google Maps ↗</a>
      </div>`;
    return;
  }

  box.innerHTML = merged.slice(0, 10).map((it, idx) => `
    <button type="button" data-res-idx="${idx}" class="w-full text-left px-3.5 py-2.5 hover:bg-brand-50 transition flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="font-semibold text-navy-900 line-clamp-1">${escapeHtml(it.title)}</p>
        <p class="text-[10.5px] text-slate-500 line-clamp-1">${escapeHtml(it.subtitle)}</p>
      </div>
      <span class="shrink-0 text-[9.5px] font-bold px-2 py-0.5 rounded-full ${it.source === 'Photon' ? 'bg-sky-50 text-sky-700' : 'bg-emerald-50 text-emerald-700'}">${it.source}</span>
    </button>`).join('');

  box.querySelectorAll('button[data-res-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const it = merged[Number(btn.dataset.resIdx)];
      setOfflinePoint(offState.activePoint, it.lat, it.lng, it.title, true);
      if (offlineMap) offlineMap.setView([it.lat, it.lng], 16);
      box.classList.add('hidden');
    });
  });
}

function clearRouteLayers() {
  if (!offlineMap) return;
  offRouteLayers.forEach(l => offlineMap.removeLayer(l));
  offRouteLayers = [];
}

async function fetchOsrmLeg(a, b) {
  const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('OSRM failed');
  const data = await res.json();
  if (!data.routes || !data.routes[0]) throw new Error('No route');
  const r = data.routes[0];
  return {
    km: r.distance / 1000,
    min: r.duration / 60,
    coords: r.geometry.coordinates.map(c => [c[1], c[0]])
  };
}

function getFilledTripChain() {
  const dropSeq = DROP_KEYS.map(k => offState.points[k]).filter(Boolean);
  const allPts = [offState.points.start, offState.points.pickup, ...dropSeq].filter(Boolean);
  return { dropSeq, allPts };
}

async function calculateOfflineRoute() {
  const { start, pickup } = offState.points;
  const { dropSeq, allPts } = getFilledTripChain();
  clearRouteLayers();
  const statusEl = document.getElementById('off-route-status').firstElementChild;
  const modeEl = document.getElementById('off-route-mode');

  if (allPts.length === 0) {
    offState.leg1Km = offState.leg1Min = offState.leg2Km = offState.leg2Min = 0;
    statusEl.textContent = 'Pilih minimal 2 titik untuk menghitung rute otomatis.';
    modeEl.textContent = '';
    updateOfflinePricing();
    return;
  }

  if (offlineMap && allPts.length >= 2) {
    offlineMap.fitBounds(L.latLngBounds(allPts.map(p => [p.lat, p.lng])), { padding: [45, 45], maxZoom: 15 });
  }

  let usedFallback = false;
  offState.leg1Km = 0; offState.leg1Min = 0;
  offState.leg2Km = 0; offState.leg2Min = 0;

  // Leg 1: Mulai -> Jemput (dashed sky blue)
  if (start && pickup) {
    try {
      const r1 = await fetchOsrmLeg(start, pickup);
      offState.leg1Km = r1.km; offState.leg1Min = r1.min;
      offRouteLayers.push(L.polyline(r1.coords, { color: '#38BDF8', weight: 4.5, dashArray: '8, 7', opacity: 0.95 }).addTo(offlineMap));
    } catch (e) {
      usedFallback = true;
      offState.leg1Km = haversineKm(start, pickup) * 1.25;
      offState.leg1Min = (offState.leg1Km / 30) * 60;
      offRouteLayers.push(L.polyline([[start.lat, start.lng], [pickup.lat, pickup.lng]], { color: '#38BDF8', weight: 3.5, dashArray: '6, 8' }).addTo(offlineMap));
    }
  }

  // Leg 2: Multi-stop delivery chain (Jemput -> Tujuan 1 -> 2 -> 3 -> 4 -> Tujuan Akhir)
  const deliverOrigin = pickup || start;
  const deliverStops = deliverOrigin ? [deliverOrigin, ...dropSeq] : dropSeq;
  for (let i = 0; i < deliverStops.length - 1; i++) {
    const a = deliverStops[i], b = deliverStops[i + 1];
    try {
      const r = await fetchOsrmLeg(a, b);
      offState.leg2Km += r.km;
      offState.leg2Min += r.min;
      offRouteLayers.push(L.polyline(r.coords, { color: '#F06A14', weight: 6, opacity: 0.95 }).addTo(offlineMap));
    } catch (e) {
      usedFallback = true;
      const d = haversineKm(a, b) * 1.25;
      offState.leg2Km += d;
      offState.leg2Min += (d / 30) * 60;
      offRouteLayers.push(L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { color: '#F06A14', weight: 4, dashArray: '6, 6' }).addTo(offlineMap));
    }
  }

  const stopCount = dropSeq.length;
  offState.routeSource = usedFallback ? 'Estimasi Lurus ×1,25' : 'Rute Jalan OSRM';
  statusEl.textContent = usedFallback
    ? `Estimasi lurus ×1,25 (${stopCount} titik tujuan aktif).`
    : `Rute otomatis dihitung (${stopCount} titik tujuan aktif).`;
  modeEl.textContent = offState.routeSource;
  updateOfflinePricing();
}

function getOfflinePricing() {
  const rate = Math.max(0, Number(document.getElementById('off-rate-km').value) || 0);
  const tollManual = Math.max(0, Number(document.getElementById('off-toll-manual').value) || 0);
  const extraFee = Math.max(0, Number(document.getElementById('off-extra-fee').value) || 0);
  const waitEl = document.getElementById('off-wait-fee');
  const waitFee = Math.max(0, Number(waitEl ? waitEl.value : 0) || 0);
  const tollChecked = TOLL_RATES_2026.filter(t => offState.selectedTolls.has(t.id)).reduce((a, t) => a + t.price, 0);
  const totalToll = tollChecked + tollManual;

  const billKm = offState.distMode === 'total' ? (offState.leg1Km + offState.leg2Km) : offState.leg2Km;
  const billMin = offState.distMode === 'total' ? (offState.leg1Min + offState.leg2Min) : offState.leg2Min;
  const fareDist = Math.round(billKm * rate);
  const total = fareDist + totalToll + extraFee + waitFee;
  return { rate, billKm, billMin, fareDist, totalToll, extraFee, waitFee, total };
}

function updateOfflinePricing() {
  const p = getOfflinePricing();
  document.getElementById('off-leg1-km').textContent = fmtKm(offState.leg1Km);
  document.getElementById('off-leg1-min').textContent = offState.leg1Min ? `${Math.round(offState.leg1Min)} mnt` : '– mnt';
  document.getElementById('off-leg2-km').textContent = fmtKm(offState.leg2Km);
  document.getElementById('off-leg2-min').textContent = offState.leg2Min ? `${Math.round(offState.leg2Min)} mnt` : '– mnt';
  document.getElementById('off-bill-km').textContent = fmtKm(p.billKm);
  document.getElementById('off-bill-min').textContent = p.billMin ? `${Math.round(p.billMin)} mnt` : '– mnt';

  document.getElementById('off-fare-dist').textContent = fmtRp(p.fareDist);
  document.getElementById('off-fare-toll').textContent = fmtRp(p.totalToll);
  document.getElementById('off-fare-extra').textContent = fmtRp(p.extraFee);
  const waitOut = document.getElementById('off-fare-wait');
  if (waitOut) waitOut.textContent = fmtRp(p.waitFee);
  document.getElementById('off-total-price').textContent = fmtRp(p.total);
}

function bindOfflineEvents() {
  if (offlineInitialized) return;
  offlineInitialized = true;

  document.querySelectorAll('.point-row').forEach(row => {
    row.addEventListener('click', () => setActivePoint(row.dataset.pointRow));
  });

  document.querySelectorAll('[data-gps-point]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      useGpsForPoint(btn.dataset.gpsPoint);
    });
  });

  document.querySelectorAll('[data-clear-point]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      clearOfflinePoint(btn.dataset.clearPoint);
    });
  });

  document.getElementById('btn-off-search').addEventListener('click', searchOfflinePlace);
  document.getElementById('off-search-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); searchOfflinePlace(); }
  });

  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = VERIFIED_PRESETS[btn.dataset.preset];
      if (!p) return;
      setOfflinePoint(offState.activePoint, p.lat, p.lng, p.label, true);
      if (offlineMap) offlineMap.setView([p.lat, p.lng], 14);
    });
  });

  document.getElementById('btn-layer-sat').addEventListener('click', () => {
    if (!offlineMap) return;
    offlineMap.removeLayer(streetLayer);
    satLayer.addTo(offlineMap);
    labelLayer.addTo(offlineMap);
    document.getElementById('btn-layer-sat').className = 'px-3 py-1 rounded-full bg-navy-900 text-white transition';
    document.getElementById('btn-layer-str').className = 'px-3 py-1 rounded-full text-slate-600 transition';
  });
  document.getElementById('btn-layer-str').addEventListener('click', () => {
    if (!offlineMap) return;
    offlineMap.removeLayer(satLayer);
    offlineMap.removeLayer(labelLayer);
    streetLayer.addTo(offlineMap);
    document.getElementById('btn-layer-str').className = 'px-3 py-1 rounded-full bg-navy-900 text-white transition';
    document.getElementById('btn-layer-sat').className = 'px-3 py-1 rounded-full text-slate-600 transition';
  });

  document.querySelectorAll('[data-distmode]').forEach(btn => {
    btn.addEventListener('click', () => {
      offState.distMode = btn.dataset.distmode;
      document.querySelectorAll('[data-distmode]').forEach(b => {
        b.className = b.dataset.distmode === offState.distMode
          ? 'px-3 py-1.5 rounded-full bg-navy-900 text-white transition'
          : 'px-3 py-1.5 rounded-full text-slate-600 transition';
      });
      updateOfflinePricing();
    });
  });

  ['off-rate-km', 'off-toll-manual', 'off-extra-fee', 'off-wait-fee'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updateOfflinePricing);
  });

  document.getElementById('btn-clear-tolls').addEventListener('click', () => {
    offState.selectedTolls.clear();
    document.getElementById('off-toll-manual').value = 0;
    renderTollCheckboxes();
    updateOfflinePricing();
  });

  document.getElementById('btn-offline-reset').addEventListener('click', () => {
    POINT_DEFS.forEach(d => clearOfflinePoint(d.key));
    offState.selectedTolls.clear();
    document.getElementById('off-toll-manual').value = 0;
    document.getElementById('off-extra-fee').value = 0;
    const wf = document.getElementById('off-wait-fee'); if (wf) wf.value = 0;
    document.getElementById('off-cust-name').value = '';
    const cp = document.getElementById('off-cust-phone'); if (cp) cp.value = '';
    renderTollCheckboxes();
    setActivePoint('start');
    showToast('Semua titik & biaya direset');
  });

  document.getElementById('btn-off-gmaps').addEventListener('click', () => {
    const { allPts } = getFilledTripChain();
    if (allPts.length < 2) { showToast('Pilih minimal 2 titik terlebih dahulu'); return; }
    const origin = allPts[0];
    const dest = allPts[allPts.length - 1];
    const mids = allPts.slice(1, -1);
    const wp = mids.length ? `&waypoints=${mids.map(m => `${m.lat},${m.lng}`).join('|')}` : '';
    const url = `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}${wp}&destination=${dest.lat},${dest.lng}&travelmode=driving&layer=traffic`;
    window.open(url, '_blank', 'noopener');
  });

  document.getElementById('btn-off-jpg').addEventListener('click', exportOfflineJPG);

  document.getElementById('btn-off-copy').addEventListener('click', () => {
    const p = getOfflinePricing();
    const cust = document.getElementById('off-cust-name').value.trim();
    const phone = (document.getElementById('off-cust-phone') ? document.getElementById('off-cust-phone').value.trim() : '');
    const activeRows = POINT_DEFS.filter(d => !d.optional || offState.points[d.key]);
    const msg = [
      `*Estimasi Tarif Antar Offline — Go Exspress Sangkura*`,
      cust ? `Pelanggan: ${cust}` : '',
      phone ? `No. Telepon: ${phone}` : '',
      ...activeRows.map(d => `${d.title}: ${offState.points[d.key] ? offState.points[d.key].label : '-'}`),
      `Jarak dihitung: ${fmtKm(p.billKm)} (${offState.distMode === 'total' ? 'Jemput + Antar' : 'Antar Saja'})`,
      `Biaya Perjalanan: ${fmtRp(p.fareDist)}`,
      `Biaya Tol: ${fmtRp(p.totalToll)}`,
      `Biaya Parkir: ${fmtRp(p.extraFee)}`,
      `Biaya Tunggu: ${fmtRp(p.waitFee)}`,
      `*Total Estimasi: ${fmtRp(p.total)}*`,
      `Driver: Abdul Hadi Saputra | 081298352951`
    ].filter(Boolean).join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(msg).then(() => showToast('Quote WhatsApp disalin!')).catch(() => fallbackCopy(msg));
    } else {
      fallbackCopy(msg);
    }
  });

  document.getElementById('btn-off-save').addEventListener('click', () => {
    const p = getOfflinePricing();
    if (p.billKm <= 0 && p.total <= 0) {
      showToast('Tentukan titik rute terlebih dahulu');
      return;
    }
    const cust = document.getElementById('off-cust-name').value.trim();
    const { dropSeq } = getFilledTripChain();
    const destLabel = dropSeq.length ? dropSeq.map(d => d.label).join(' → ') : (offState.points.pickup ? offState.points.pickup.label : 'Offline');
    const pickLabel = offState.points.pickup ? offState.points.pickup.label : '';
    const newOrder = {
      id: 'ord-' + Date.now(),
      tanggal: new Date().toISOString().slice(0, 10),
      platform: 'Offline',
      layanan: 'Offline',
      metode: 'Tunai',
      km: Math.round(p.billKm * 100) / 100,
      bruto: p.total,
      potongan: 0,
      tip: 0,
      rute: pickLabel ? `${pickLabel} → ${destLabel}` : destLabel,
      catatan: [cust ? `Cust: ${cust}` : '', destLabel, p.totalToll > 0 ? `Tol ${fmtRp(p.totalToll)}` : ''].filter(Boolean).join(' · '),
      ref: ''
    };
    state.orders.unshift(newOrder);
    saveState();
    refreshMonthOptions();
    showToast('Order Offline tersimpan ke Aktivitas!');
    orderMonthFilter = newOrder.tanggal.slice(0, 7);
    orderPlatformFilter = 'Offline';
    switchTab('aktivitas');
  });

  renderTollCheckboxes();
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); showToast('Quote WhatsApp disalin!'); } catch (e) { showToast('Gagal menyalin teks'); }
  document.body.removeChild(ta);
}

function renderOfflineView() {
  initOfflineMap();
  bindOfflineEvents();
  setTimeout(() => {
    if (offlineMap) offlineMap.invalidateSize();
  }, 150);
  const anySet = POINT_DEFS.some(d => Boolean(offState.points[d.key]));
  if (!anySet) {
    setOfflinePoint('start', VERIFIED_PRESETS.aloha.lat, VERIFIED_PRESETS.aloha.lng, VERIFIED_PRESETS.aloha.label, false);
    setActivePoint('pickup');
  }
  updateOfflinePricing();
  lucide.createIcons();
}

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text || '-').split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  const restIdx = lines.reduce((acc, l) => acc + l.split(/\s+/).length, 0);
  const remaining = words.slice(restIdx).join(' ');
  if (remaining) {
    let last = remaining;
    while (ctx.measureText(last).width > maxWidth && last.length > 4) {
      last = last.slice(0, -2) + '…';
    }
    lines.push(last);
  }
  return lines.slice(0, maxLines);
}

function loadImageSafe(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function exportOfflineJPG() {
  const p = getOfflinePricing();
  if (p.billKm <= 0 && p.total <= 0) {
    showToast('Lengkapi titik rute terlebih dahulu sebelum simpan JPG');
    return;
  }
  showToast('Membuat gambar struk JPG...');

  const activePts = POINT_DEFS.filter(d => !d.optional || offState.points[d.key]);
  const extraStops = Math.max(0, activePts.length - 3);
  const cust = document.getElementById('off-cust-name').value.trim();
  const phone = (document.getElementById('off-cust-phone') ? document.getElementById('off-cust-phone').value.trim() : '');
  const hasCustBox = Boolean(cust || phone);

  const W = 1080;
  const H = 1396 + extraStops * 98 + (hasCustBox ? (cust && phone ? 104 : 74) : 0);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#F4F6FA';
  ctx.fillRect(0, 0, W, H);

  // Navy Header Gradient
  const hdrGrad = ctx.createLinearGradient(0, 0, 0, 320);
  hdrGrad.addColorStop(0, '#0A2044');
  hdrGrad.addColorStop(1, '#163B74');
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(0, 0, W, 310);

  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(W - 90, 40, 220, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(W - 90, 40, 320, 0, Math.PI * 2); ctx.stroke();

  // Brand logo
  const logoImg = await loadImageSafe('assets/img/logo-192.png');
  ctx.save();
  ctx.beginPath(); ctx.arc(118, 128, 62, 0, Math.PI * 2); ctx.closePath();
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  if (logoImg) {
    ctx.clip();
    ctx.drawImage(logoImg, 58, 68, 120, 120);
  } else {
    ctx.fillStyle = '#F06A14';
    ctx.font = '800 44px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('G', 118, 144);
  }
  ctx.restore();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.font = '800 44px Inter, sans-serif';
  ctx.fillText('Go Exspress Sangkura', 206, 118);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '600 24px Inter, sans-serif';
  ctx.fillText('ESTIMASI TARIF ANTAR OFFLINE', 206, 160);

  const now = new Date();
  const tglStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  const jamStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const kode = 'GES-' + String(now.getTime()).slice(-5);
  drawRoundRect(ctx, 64, 212, 952, 62, 31);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 22px Inter, sans-serif';
  ctx.fillText(`Tanggal: ${tglStr} · ${jamStr} WIB`, 96, 251);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFD3B0';
  ctx.font = '700 22px Inter, sans-serif';
  ctx.fillText(`No. ${kode}`, 984, 251);
  ctx.textAlign = 'left';

  // Main white card
  const cardH = H - 338 - 134;
  drawRoundRect(ctx, 56, 338, W - 112, cardH, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  let y = 398;
  if (hasCustBox) {
    const bh = (cust && phone) ? 94 : 64;
    drawRoundRect(ctx, 96, y - 34, W - 192, bh, 18);
    ctx.fillStyle = '#FFF5EC';
    ctx.fill();
    let cy = y + 4;
    if (cust) {
      ctx.fillStyle = '#D9580A';
      ctx.font = '700 19px Inter, sans-serif';
      ctx.fillText('PELANGGAN', 124, cy);
      ctx.fillStyle = '#0D254F';
      ctx.font = '700 24px Inter, sans-serif';
      ctx.fillText(cust.slice(0, 38), 286, cy);
      cy += 34;
    }
    if (phone) {
      ctx.fillStyle = '#D9580A';
      ctx.font = '700 19px Inter, sans-serif';
      ctx.fillText('NO. TELEPON', 124, cy);
      ctx.fillStyle = '#0D254F';
      ctx.font = '700 23px Inter, sans-serif';
      ctx.fillText(phone.slice(0, 30), 286, cy);
    }
    y += bh + 18;
  }

  // Section 1: Route points
  ctx.fillStyle = '#64748B';
  ctx.font = '700 20px Inter, sans-serif';
  ctx.fillText('RINCIAN RUTE PERJALANAN', 96, y);
  y += 38;

  activePts.forEach((pt, idx) => {
    const val = offState.points[pt.key] ? offState.points[pt.key].label : '-';
    if (idx < activePts.length - 1) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(122, y + 26); ctx.lineTo(122, y + 96); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.beginPath(); ctx.arc(122, y + 18, 24, 0, Math.PI * 2);
    ctx.fillStyle = pt.hex; ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 22px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pt.badge, 122, y + 26);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#64748B';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.fillText(pt.title, 168, y + 6);
    ctx.fillStyle = '#0D254F';
    ctx.font = '700 24px Inter, sans-serif';
    const wrapped = wrapCanvasText(ctx, val, 790, 2);
    wrapped.forEach((ln, li) => ctx.fillText(ln, 168, y + 36 + li * 28));
    y += wrapped.length > 1 ? 108 : 92;
  });

  // Divider
  y += 8;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(96, y); ctx.lineTo(W - 96, y); ctx.stroke();
  y += 36;

  // Distance summary boxes
  const boxW = (W - 192 - 32) / 3;
  const distBoxes = [
    { lbl: 'Mulai → Jemput', val: fmtKm(offState.leg1Km), sub: offState.leg1Min ? `${Math.round(offState.leg1Min)} mnt` : '–' },
    { lbl: 'Jemput → Tujuan', val: fmtKm(offState.leg2Km), sub: offState.leg2Min ? `${Math.round(offState.leg2Min)} mnt` : '–' },
    { lbl: offState.distMode === 'total' ? 'Total Dihitung' : 'Antar Saja', val: fmtKm(p.billKm), sub: p.billMin ? `${Math.round(p.billMin)} mnt` : '–', hl: true }
  ];
  distBoxes.forEach((b, i) => {
    const bx = 96 + i * (boxW + 16);
    drawRoundRect(ctx, bx, y, boxW, 108, 20);
    ctx.fillStyle = b.hl ? '#FFF5EC' : '#F8FAFC';
    ctx.fill();
    if (b.hl) { ctx.strokeStyle = '#FDBA74'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.textAlign = 'center';
    ctx.fillStyle = b.hl ? '#D9580A' : '#64748B';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.fillText(b.lbl, bx + boxW / 2, y + 32);
    ctx.fillStyle = b.hl ? '#F06A14' : '#0D254F';
    ctx.font = '800 30px Inter, sans-serif';
    ctx.fillText(b.val, bx + boxW / 2, y + 70);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 17px Inter, sans-serif';
    ctx.fillText(b.sub, bx + boxW / 2, y + 95);
  });
  ctx.textAlign = 'left';
  y += 148;

  // Fare breakdown (clean 4 requested labels)
  ctx.fillStyle = '#64748B';
  ctx.font = '700 20px Inter, sans-serif';
  ctx.fillText('RINCIAN BIAYA', 96, y);
  y += 40;

  const rows = [
    { k: 'Biaya Perjalanan', v: fmtRp(p.fareDist) },
    { k: 'Biaya Tol', v: fmtRp(p.totalToll) },
    { k: 'Biaya Parkir', v: fmtRp(p.extraFee) },
    { k: 'Biaya Tunggu', v: fmtRp(p.waitFee) }
  ];
  rows.forEach(r => {
    ctx.fillStyle = '#334155';
    ctx.font = '600 23px Inter, sans-serif';
    ctx.fillText(r.k, 96, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0D254F';
    ctx.font = '700 25px Inter, sans-serif';
    ctx.fillText(r.v, W - 96, y);
    ctx.textAlign = 'left';
    y += 42;
  });

  // Total Orange Banner Card
  const totalY = y + 18;
  const totGrad = ctx.createLinearGradient(96, totalY, W - 96, totalY + 136);
  totGrad.addColorStop(0, '#F58A28');
  totGrad.addColorStop(1, '#DC5309');
  drawRoundRect(ctx, 96, totalY, W - 192, 136, 28);
  ctx.fillStyle = totGrad;
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '700 21px Inter, sans-serif';
  ctx.fillText('TOTAL ESTIMASI TARIF OFFLINE', 132, totalY + 48);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 56px Inter, sans-serif';
  ctx.fillText(fmtRp(p.total), 132, totalY + 106);

  // Footer note + Driver identity
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px Inter, sans-serif';
  ctx.fillText('Tarif merupakan estimasi rute & tol Gol. I. Biaya akhir menyesuaikan rute/tol aktual.', W / 2, H - 96);
  ctx.fillStyle = '#0D254F';
  ctx.font = '700 20px Inter, sans-serif';
  ctx.fillText('Terima kasih telah menggunakan Go Exspress Sangkura · DriveKas', W / 2, H - 64);
  ctx.fillStyle = '#D9580A';
  ctx.font = '800 22px Inter, sans-serif';
  ctx.fillText('Abdul Hadi Saputra | 081298352951', W / 2, H - 28);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `Quote_GoExspress_Sangkura_${now.toISOString().slice(0, 10)}.jpg`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => document.body.removeChild(a), 150);
  showToast('Struk JPG berhasil disimpan!');
}
