// DriveKas — Order Offline (Peta Satelit ArcGIS, Rute OSRM, Tol Gol. I & Rp 7.500/KM)
const offState = {
      activePoint: 'start',
      distMode: 'total',
      selectedTolls: new Set(),
      points: { start: null, pickup: null, dropoff: null },
      leg1Km: 0, leg1Min: 0,
      leg2Km: 0, leg2Min: 0,
      routeSource: ''
    };

    let offlineMap = null;
    let satLayer = null;
    let labelLayer = null;
    let streetLayer = null;
    let offMarkers = { start: null, pickup: null, dropoff: null };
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
        setOfflinePoint(offState.activePoint, e.latlng.lat, e.latlng.lng, `${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`, true);
        reverseGeocodeLabel(offState.activePoint, e.latlng.lat, e.latlng.lng);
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
      offState.activePoint = key;
      const meta = {
        start: { label: 'Ketuk peta untuk set Titik Mulai', color: 'bg-navy-900', border: 'border-navy-900 bg-navy-50/60' },
        pickup: { label: 'Ketuk peta untuk set Titik Jemput', color: 'bg-emerald-600', border: 'border-emerald-600 bg-emerald-50/60' },
        dropoff: { label: 'Ketuk peta untuk set Titik Tujuan', color: 'bg-brand-500', border: 'border-brand-500 bg-brand-50/60' }
      }[key];
      document.getElementById('off-active-badge').className = `w-2.5 h-2.5 rounded-full ${meta.color}`;
      document.getElementById('off-map-hint').textContent = meta.label;
      document.querySelectorAll('.point-row').forEach(row => {
        const isAct = row.dataset.pointRow === key;
        row.className = `point-row rounded-2xl p-3 cursor-pointer transition ${isAct ? 'border-2 ' + meta.border : 'border border-slate-200 bg-slate-50/60'}`;
      });
    }

    function setOfflinePoint(key, lat, lng, label, autoAdvance = false) {
      offState.points[key] = { lat, lng, label };
      document.getElementById(`off-${key}-label`).value = label;

      if (offlineMap) {
        const style = key === 'start' ? ['M', '#0D254F'] : (key === 'pickup' ? ['J', '#059669'] : ['T', '#F06A14']);
        if (offMarkers[key]) {
          offMarkers[key].setLatLng([lat, lng]);
        } else {
          offMarkers[key] = L.marker([lat, lng], { icon: createPinIcon(style[0], style[1]), draggable: true }).addTo(offlineMap);
          offMarkers[key].on('dragend', () => {
            const p = offMarkers[key].getLatLng();
            offState.points[key] = { lat: p.lat, lng: p.lng, label: `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` };
            document.getElementById(`off-${key}-label`).value = offState.points[key].label;
            reverseGeocodeLabel(key, p.lat, p.lng);
            calculateOfflineRoute();
          });
        }
      }

      if (autoAdvance) {
        if (key === 'start' && !offState.points.pickup) setActivePoint('pickup');
        else if (key === 'pickup' && !offState.points.dropoff) setActivePoint('dropoff');
      }
      calculateOfflineRoute();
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
            document.getElementById(`off-${key}-label`).value = shortName;
          }
        }
      } catch (e) {}
    }

    function parseCoordsOrGoogleMapsLink(raw) {
      const s = raw.trim();
      // Pattern 1: raw "lat, lng" (e.g. -6.071832, 106.679008)
      const direct = s.match(/^(-?\d{1,2}\.\d{3,})\s*[,\s]+\s*(-?\d{1,3}\.\d{3,})$/);
      if (direct) return { lat: parseFloat(direct[1]), lng: parseFloat(direct[2]) };
      // Pattern 2: Google Maps URL with @lat,lng
      const atMatch = s.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
      if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
      // Pattern 3: Google Maps URL with ?q=lat,lng or ll=lat,lng or query=lat,lng
      const qMatch = s.match(/[?&](?:q|ll|query|destination)=(-?\d{1,2}\.\d+)(?:%2C|,)\s*(-?\d{1,3}\.\d+)/i);
      if (qMatch) return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };
      // Pattern 4: Google Maps URL !3d<lat>!4d<lng>
      const dMatch = s.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
      if (dMatch) return { lat: parseFloat(dMatch[1]), lng: parseFloat(dMatch[2]) };
      return null;
    }

    async function searchOfflinePlace() {
      const q = document.getElementById('off-search-input').value.trim();
      const box = document.getElementById('off-search-results');
      if (!q) { box.classList.add('hidden'); return; }

      // Instant support for pasted coordinates or Google Maps links
      const parsed = parseCoordsOrGoogleMapsLink(q);
      if (parsed && parsed.lat >= -12 && parsed.lat <= 7 && parsed.lng >= 94 && parsed.lng <= 142) {
        setOfflinePoint(offState.activePoint, parsed.lat, parsed.lng, `${parsed.lat.toFixed(5)}, ${parsed.lng.toFixed(5)}`, true);
        if (offlineMap) offlineMap.setView([parsed.lat, parsed.lng], 17);
        reverseGeocodeLabel(offState.activePoint, parsed.lat, parsed.lng);
        box.classList.add('hidden');
        showToast('Titik dipasang dari koordinat / link Google Maps!');
        return;
      }

      // Detect short Google Maps links (maps.app.goo.gl / goo.gl/maps) that hide coords behind an HTTP redirect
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

      // Parallel multi-source search with Jabodetabek/Banten bias for faster & more complete local hits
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
          const title = parts.slice(0, 2).join(', ').trim();
          pushItem(title, it.display_name, parseFloat(it.lat), parseFloat(it.lon), 'OSM');
        });
      }

      // Secondary fallback: try nationwide Nominatim without viewbox if local search was empty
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
            <p class="text-[11px]">Cari di Google Maps, lalu salin link/koordinatnya dan tempel kembali di kotak pencarian ini — atau ketuk titiknya langsung di peta satelit.</p>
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

    async function calculateOfflineRoute() {
      const { start, pickup, dropoff } = offState.points;
      clearRouteLayers();
      const statusEl = document.getElementById('off-route-status').firstElementChild;
      const modeEl = document.getElementById('off-route-mode');

      if (!start && !pickup && !dropoff) {
        offState.leg1Km = offState.leg1Min = offState.leg2Km = offState.leg2Min = 0;
        statusEl.textContent = 'Pilih ketiga titik untuk menghitung rute otomatis.';
        modeEl.textContent = '';
        updateOfflinePricing();
        return;
      }

      const activePts = [start, pickup, dropoff].filter(Boolean);
      if (offlineMap && activePts.length >= 2) {
        offlineMap.fitBounds(L.latLngBounds(activePts.map(p => [p.lat, p.lng])), { padding: [45, 45], maxZoom: 15 });
      }

      let usedFallback = false;
      offState.leg1Km = 0; offState.leg1Min = 0;
      offState.leg2Km = 0; offState.leg2Min = 0;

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

      if (pickup && dropoff) {
        try {
          const r2 = await fetchOsrmLeg(pickup, dropoff);
          offState.leg2Km = r2.km; offState.leg2Min = r2.min;
          offRouteLayers.push(L.polyline(r2.coords, { color: '#F06A14', weight: 6, opacity: 0.95 }).addTo(offlineMap));
        } catch (e) {
          usedFallback = true;
          offState.leg2Km = haversineKm(pickup, dropoff) * 1.25;
          offState.leg2Min = (offState.leg2Km / 30) * 60;
          offRouteLayers.push(L.polyline([[pickup.lat, pickup.lng], [dropoff.lat, dropoff.lng]], { color: '#F06A14', weight: 4, dashArray: '6, 6' }).addTo(offlineMap));
        }
      } else if (start && dropoff && !pickup) {
        try {
          const r2 = await fetchOsrmLeg(start, dropoff);
          offState.leg2Km = r2.km; offState.leg2Min = r2.min;
          offRouteLayers.push(L.polyline(r2.coords, { color: '#F06A14', weight: 6, opacity: 0.95 }).addTo(offlineMap));
        } catch (e) {
          usedFallback = true;
          offState.leg2Km = haversineKm(start, dropoff) * 1.25;
          offState.leg2Min = (offState.leg2Km / 30) * 60;
          offRouteLayers.push(L.polyline([[start.lat, start.lng], [dropoff.lat, dropoff.lng]], { color: '#F06A14', weight: 4, dashArray: '6, 6' }).addTo(offlineMap));
        }
      }

      offState.routeSource = usedFallback ? 'Estimasi Lurus ×1,25' : 'Rute Jalan OSRM';
      statusEl.textContent = usedFallback
        ? 'Rute jalan tidak terjangkau; memakai estimasi jarak lurus ×1,25.'
        : 'Rute jalan berhasil dihitung otomatis.';
      modeEl.textContent = offState.routeSource;
      updateOfflinePricing();
    }

    function getOfflinePricing() {
      const rate = Math.max(0, Number(document.getElementById('off-rate-km').value) || 0);
      const tollManual = Math.max(0, Number(document.getElementById('off-toll-manual').value) || 0);
      const extraFee = Math.max(0, Number(document.getElementById('off-extra-fee').value) || 0);
      const tollChecked = TOLL_RATES_2026.filter(t => offState.selectedTolls.has(t.id)).reduce((a, t) => a + t.price, 0);
      const totalToll = tollChecked + tollManual;

      const billKm = offState.distMode === 'total' ? (offState.leg1Km + offState.leg2Km) : offState.leg2Km;
      const billMin = offState.distMode === 'total' ? (offState.leg1Min + offState.leg2Min) : offState.leg2Min;
      const fareDist = Math.round(billKm * rate);
      const total = fareDist + totalToll + extraFee;
      return { rate, billKm, billMin, fareDist, totalToll, extraFee, total };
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
      document.getElementById('off-total-price').textContent = fmtRp(p.total);
    }

    function bindOfflineEvents() {
      if (offlineInitialized) return;
      offlineInitialized = true;

      document.querySelectorAll('.point-row').forEach(row => {
        row.addEventListener('click', () => setActivePoint(row.dataset.pointRow));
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

      document.getElementById('btn-gps-start').addEventListener('click', e => {
        e.stopPropagation();
        if (!navigator.geolocation) { showToast('GPS tidak didukung di browser ini'); return; }
        showToast('Mencari lokasi GPS...');
        navigator.geolocation.getCurrentPosition(pos => {
          const { latitude, longitude } = pos.coords;
          setOfflinePoint('start', latitude, longitude, `GPS Saya (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`, true);
          if (offlineMap) offlineMap.setView([latitude, longitude], 15);
          reverseGeocodeLabel('start', latitude, longitude);
          showToast('Titik mulai diset dari GPS');
        }, () => {
          showToast('Izin GPS ditolak — ketuk peta untuk pilih Titik Mulai');
        }, { enableHighAccuracy: true, timeout: 8000 });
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

      ['off-rate-km', 'off-toll-manual', 'off-extra-fee'].forEach(id => {
        document.getElementById(id).addEventListener('input', updateOfflinePricing);
      });

      document.getElementById('btn-clear-tolls').addEventListener('click', () => {
        offState.selectedTolls.clear();
        document.getElementById('off-toll-manual').value = 0;
        renderTollCheckboxes();
        updateOfflinePricing();
      });

      document.getElementById('btn-offline-reset').addEventListener('click', () => {
        ['start', 'pickup', 'dropoff'].forEach(k => {
          offState.points[k] = null;
          document.getElementById(`off-${k}-label`).value = '';
          if (offMarkers[k] && offlineMap) { offlineMap.removeLayer(offMarkers[k]); offMarkers[k] = null; }
        });
        offState.selectedTolls.clear();
        document.getElementById('off-toll-manual').value = 0;
        document.getElementById('off-extra-fee').value = 0;
        document.getElementById('off-cust-name').value = '';
        renderTollCheckboxes();
        setActivePoint('start');
        calculateOfflineRoute();
        showToast('Titik & tol direset');
      });

      document.getElementById('btn-off-gmaps').addEventListener('click', () => {
        const { start, pickup, dropoff } = offState.points;
        const origin = start || pickup;
        const dest = dropoff || pickup;
        if (!origin || !dest) { showToast('Pilih minimal 2 titik terlebih dahulu'); return; }
        const wp = (start && pickup && dropoff) ? `&waypoints=${pickup.lat},${pickup.lng}` : '';
        const url = `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}${wp}&destination=${dest.lat},${dest.lng}&travelmode=driving&layer=traffic`;
        window.open(url, '_blank', 'noopener');
      });

      document.getElementById('btn-off-jpg').addEventListener('click', exportOfflineJPG);

      document.getElementById('btn-off-copy').addEventListener('click', () => {
        const p = getOfflinePricing();
        const cust = document.getElementById('off-cust-name').value.trim();
        const tollNames = TOLL_RATES_2026.filter(t => offState.selectedTolls.has(t.id)).map(t => t.name).join(', ');
        const msg = [
          `*Estimasi Tarif Antar Offline — DriveKas*`,
          cust ? `Pelanggan: ${cust}` : '',
          `Mulai: ${offState.points.start ? offState.points.start.label : '-'}`,
          `Jemput: ${offState.points.pickup ? offState.points.pickup.label : '-'}`,
          `Tujuan: ${offState.points.dropoff ? offState.points.dropoff.label : '-'}`,
          `Jarak dihitung: ${fmtKm(p.billKm)} (${offState.distMode === 'total' ? 'Jemput + Antar' : 'Antar Saja'})`,
          `Biaya Jarak (${fmtRp(p.rate)}/km): ${fmtRp(p.fareDist)}`,
          `Estimasi Tol (Gol. I): ${fmtRp(p.totalToll)}${tollNames ? ' [' + tollNames + ']' : ''}`,
          p.extraFee > 0 ? `Parkir / Lainnya: ${fmtRp(p.extraFee)}` : '',
          `*Total Estimasi: ${fmtRp(p.total)}*`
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
        const destLabel = offState.points.dropoff ? offState.points.dropoff.label : (offState.points.pickup ? offState.points.pickup.label : 'Offline');
        const pickLabel = offState.points.pickup ? offState.points.pickup.label : '';
        const newOrder = {
          id: 'ord-' + Date.now(),
          tanggal: '2026-12-18',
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
        orderMonthFilter = '2026-12';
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
      if (!offState.points.start && !offState.points.pickup && !offState.points.dropoff) {
        // Pre-fill a helpful default demo route? Better: keep clean empty OR set start to Aloha PIK 2 so satellite map immediately looks alive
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

      const W = 1080, H = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      // Background
      ctx.fillStyle = '#F4F6FA';
      ctx.fillRect(0, 0, W, H);

      // Navy Header Gradient (BookCabin signature)
      const hdrGrad = ctx.createLinearGradient(0, 0, 0, 340);
      hdrGrad.addColorStop(0, '#0A2044');
      hdrGrad.addColorStop(1, '#163B74');
      ctx.fillStyle = hdrGrad;
      ctx.fillRect(0, 0, W, 310);

      // Subtle decorative arcs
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

      // Header text
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.font = '800 44px Inter, sans-serif';
      ctx.fillText('Go Exspress Sangkura', 206, 118);
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = '600 24px Inter, sans-serif';
      ctx.fillText('ESTIMASI TARIF ANTAR OFFLINE', 206, 160);

      // Date & Quote ID pill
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
      drawRoundRect(ctx, 56, 338, W - 112, 900, 36);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      let y = 398;
      const cust = document.getElementById('off-cust-name').value.trim();
      if (cust) {
        drawRoundRect(ctx, 96, y - 34, W - 192, 64, 18);
        ctx.fillStyle = '#FFF5EC';
        ctx.fill();
        ctx.fillStyle = '#D9580A';
        ctx.font = '700 20px Inter, sans-serif';
        ctx.fillText('PELANGGAN:', 124, y + 6);
        ctx.fillStyle = '#0D254F';
        ctx.font = '700 24px Inter, sans-serif';
        ctx.fillText(cust.slice(0, 36), 278, y + 6);
        y += 74;
      }

      // Section 1: Route points
      ctx.fillStyle = '#64748B';
      ctx.font = '700 20px Inter, sans-serif';
      ctx.fillText('RINCIAN RUTE PERJALANAN', 96, y);
      y += 38;

      const pts = [
        { badge: 'M', color: '#0D254F', title: 'Titik Mulai', val: offState.points.start ? offState.points.start.label : '-' },
        { badge: 'J', color: '#059669', title: 'Titik Jemput', val: offState.points.pickup ? offState.points.pickup.label : '-' },
        { badge: 'T', color: '#F06A14', title: 'Titik Tujuan', val: offState.points.dropoff ? offState.points.dropoff.label : '-' }
      ];

      pts.forEach((pt, idx) => {
        if (idx < 2) {
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.moveTo(122, y + 26); ctx.lineTo(122, y + 102); ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.beginPath(); ctx.arc(122, y + 18, 24, 0, Math.PI * 2);
        ctx.fillStyle = pt.color; ctx.fill();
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
        const wrapped = wrapCanvasText(ctx, pt.val, 790, 2);
        wrapped.forEach((ln, li) => ctx.fillText(ln, 168, y + 36 + li * 30));
        y += wrapped.length > 1 ? 116 : 96;
      });

      // Divider
      y += 8;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(96, y); ctx.lineTo(W - 96, y); ctx.stroke();
      y += 38;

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

      // Fare breakdown
      ctx.fillStyle = '#64748B';
      ctx.font = '700 20px Inter, sans-serif';
      ctx.fillText('RINCIAN BIAYA', 96, y);
      y += 40;

      const tollNames = TOLL_RATES_2026.filter(t => offState.selectedTolls.has(t.id)).map(t => t.name.replace(/\s*\(.*?\)/, ''));
      const rows = [
        { k: `Biaya Jarak (${fmtKm(p.billKm)} × ${fmtRp(p.rate)})`, v: fmtRp(p.fareDist) },
        { k: `Estimasi Tol Gol. I${tollNames.length ? ' (' + tollNames.slice(0, 2).join(', ') + (tollNames.length > 2 ? ', +' + (tollNames.length - 2) : '') + ')' : ''}`, v: fmtRp(p.totalToll) }
      ];
      if (p.extraFee > 0) rows.push({ k: 'Parkir / Biaya Lainnya', v: fmtRp(p.extraFee) });

      rows.forEach(r => {
        ctx.fillStyle = '#334155';
        ctx.font = '600 23px Inter, sans-serif';
        ctx.fillText(r.k.length > 44 ? r.k.slice(0, 43) + '…' : r.k, 96, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#0D254F';
        ctx.font = '700 25px Inter, sans-serif';
        ctx.fillText(r.v, W - 96, y);
        ctx.textAlign = 'left';
        y += 48;
      });

      // Total Orange Banner Card
      const totalY = Math.max(y + 18, 1046);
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

      // Footer note
      ctx.textAlign = 'center';
      ctx.fillStyle = '#64748B';
      ctx.font = '500 19px Inter, sans-serif';
      ctx.fillText('Tarif merupakan estimasi rute & tol Gol. I. Biaya akhir menyesuaikan rute/tol aktual.', W / 2, 1280);
      ctx.fillStyle = '#0D254F';
      ctx.font = '700 20px Inter, sans-serif';
      ctx.fillText('Terima kasih telah menggunakan Go Exspress Sangkura · DriveKas', W / 2, 1314);

      // Export JPG
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `Quote_GoExspress_Sangkura_${now.toISOString().slice(0, 10)}.jpg`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => document.body.removeChild(a), 150);
      showToast('Struk JPG berhasil disimpan!');
    }
