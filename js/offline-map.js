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

    async function searchOfflinePlace() {
      const q = document.getElementById('off-search-input').value.trim();
      const box = document.getElementById('off-search-results');
      if (!q) { box.classList.add('hidden'); return; }
      box.classList.remove('hidden');
      box.innerHTML = `<div class="p-3 text-slate-500">Mencari "${escapeHtml(q)}"...</div>`;
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=5&q=${encodeURIComponent(q)}`);
        const items = await res.json();
        if (!Array.isArray(items) || items.length === 0) {
          box.innerHTML = `<div class="p-3 text-slate-500">Lokasi tidak ditemukan. Coba ketuk langsung di peta satelit.</div>`;
          return;
        }
        box.innerHTML = items.map((it, idx) => `
          <button type="button" data-res-idx="${idx}" class="w-full text-left px-3.5 py-2.5 hover:bg-brand-50 transition">
            <p class="font-semibold text-navy-900 line-clamp-1">${escapeHtml(it.display_name.split(',').slice(0, 2).join(', '))}</p>
            <p class="text-[10.5px] text-slate-500 line-clamp-1">${escapeHtml(it.display_name)}</p>
          </button>`).join('');
        box.querySelectorAll('button[data-res-idx]').forEach(btn => {
          btn.addEventListener('click', () => {
            const it = items[Number(btn.dataset.resIdx)];
            const lat = parseFloat(it.lat), lng = parseFloat(it.lon);
            const label = it.display_name.split(',').slice(0, 3).join(', ');
            setOfflinePoint(offState.activePoint, lat, lng, label, true);
            if (offlineMap) offlineMap.setView([lat, lng], 15);
            box.classList.add('hidden');
          });
        });
      } catch (e) {
        box.innerHTML = `<div class="p-3 text-amber-700">Pencarian alamat tidak dapat dijangkau. Ketuk peta atau pakai tombol Cepat.</div>`;
      }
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
