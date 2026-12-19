// DriveKas — Main UI Controller, Navigation, Modals & Event Bindings
// =========================================================================
    // NAVIGATION
    // =========================================================================
    function switchTab(tab, opts = {}) {
      activeTab = tab;
      ['beranda', 'aktivitas', 'offline', 'keuangan', 'profil'].forEach(t => {
        document.getElementById('view-' + t).classList.toggle('hidden', t !== tab);
      });
      document.querySelectorAll('.nav-btn').forEach(btn => {
        const isActive = btn.dataset.nav === tab;
        btn.classList.toggle('text-navy-900', isActive);
        btn.classList.toggle('font-bold', isActive);
        btn.classList.toggle('text-slate-400', !isActive);
        btn.classList.toggle('font-medium', !isActive);
      });
      if (tab === 'keuangan' && opts.subtab) {
        activeKeuanganSub = opts.subtab;
      }
      if (tab === 'beranda') renderBeranda();
      if (tab === 'aktivitas') renderAktivitas();
      if (tab === 'keuangan') renderKeuangan();
      if (tab === 'offline') renderOfflineView();
      if (tab === 'profil') renderProfil();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      lucide.createIcons();
    }

    // =========================================================================
    // BERANDA
    // =========================================================================
    function renderBanner() {
      const m = getMetrics(selectedMonth);
      const lastSrv = state.services.slice().sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''))[0];
      const slides = [
        {
          eyebrow: `Pendapatan Bersih · ${fmtMonthLabel(selectedMonth)}`,
          title: fmtRp(m.net),
          desc: `Dari ${m.orders.length} order (${m.activeDays} hari onbid) · Margin bersih ${m.marginPct}% setelah biaya operasional.`,
          cta: 'Lihat Rincian',
          icon: 'wallet',
          action: () => document.getElementById('charts-section').scrollIntoView({ behavior: 'smooth' })
        },
        {
          eyebrow: `Efisiensi Jarak · ${fmtMonthLabel(selectedMonth)}`,
          title: fmtKm(m.totalKm),
          desc: `Rata-rata terima ${fmtRp(m.avgPerKm)}/km · Bersih ${fmtRp(m.netPerKm)}/km dari total ${m.orders.length} perjalanan.`,
          cta: 'Cek Aktivitas',
          icon: 'gauge',
          action: () => { orderMonthFilter = selectedMonth; switchTab('aktivitas'); }
        },
        {
          eyebrow: 'Pengingat Perawatan Kendaraan',
          title: lastSrv ? `Target ${Number(lastSrv.servisBerikutnya || 0).toLocaleString('id-ID')} KM` : 'Belum Ada Servis',
          desc: lastSrv ? `Terakhir: ${lastSrv.jenis} (${lastSrv.detail || lastSrv.bengkel}) pada ${Number(lastSrv.odometer || 0).toLocaleString('id-ID')} km · ${fmtRp(lastSrv.biaya)}.` : 'Catat servis berkala & ganti oli kendaraan di sini.',
          cta: 'Log Servis',
          icon: 'wrench',
          action: () => switchTab('keuangan', { subtab: 'servis' })
        }
      ];
      const s = slides[carouselIdx];
      document.getElementById('banner-eyebrow').textContent = s.eyebrow;
      document.getElementById('banner-title').textContent = s.title;
      document.getElementById('banner-desc').textContent = s.desc;
      document.getElementById('banner-cta').querySelector('span').textContent = s.cta;
      document.getElementById('banner-cta').onclick = s.action;
      document.getElementById('banner-icon').setAttribute('data-lucide', s.icon);

      document.querySelectorAll('#carousel-dots button').forEach((d, idx) => {
        d.className = idx === carouselIdx
          ? 'h-2 w-7 rounded-full bg-brand-500 transition-all'
          : 'h-2 w-2 rounded-full bg-navy-900/25 hover:bg-navy-900/50 transition-all';
      });
      lucide.createIcons();
    }

    function renderBeranda() {
      const m = getMetrics(selectedMonth);
      renderBanner();

      // KPI Grid
      document.getElementById('kpi-grid').innerHTML = `
        <div class="bg-white rounded-[22px] shadow-card p-4 sm:p-5">
          <div class="flex items-center justify-between mb-2">
            <span class="w-9 h-9 rounded-full bg-navy-50 text-navy-900 flex items-center justify-center"><i data-lucide="arrow-down-left" class="w-4 h-4"></i></span>
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Order</span>
          </div>
          <p class="text-[11px] font-medium text-slate-500">Penerimaan Order</p>
          <p class="text-base sm:text-xl font-extrabold text-navy-900 mt-0.5">${fmtRp(m.totalOrder)}</p>
        </div>
        <div class="bg-white rounded-[22px] shadow-card p-4 sm:p-5">
          <div class="flex items-center justify-between mb-2">
            <span class="w-9 h-9 rounded-full bg-brand-50 text-brand-500 flex items-center justify-center"><i data-lucide="fuel" class="w-4 h-4"></i></span>
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Harian</span>
          </div>
          <p class="text-[11px] font-medium text-slate-500">Pengeluaran Harian</p>
          <p class="text-base sm:text-xl font-extrabold text-navy-900 mt-0.5">${fmtRp(m.totalExp)}</p>
        </div>
        <div class="bg-white rounded-[22px] shadow-card p-4 sm:p-5">
          <div class="flex items-center justify-between mb-2">
            <span class="w-9 h-9 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center"><i data-lucide="wrench" class="w-4 h-4"></i></span>
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Servis</span>
          </div>
          <p class="text-[11px] font-medium text-slate-500">Biaya Perawatan</p>
          <p class="text-base sm:text-xl font-extrabold text-navy-900 mt-0.5">${fmtRp(m.totalSrv)}</p>
        </div>
        <div class="bg-white rounded-[22px] shadow-card p-4 sm:p-5 border border-emerald-100">
          <div class="flex items-center justify-between mb-2">
            <span class="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center"><i data-lucide="wallet" class="w-4 h-4"></i></span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${m.net >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}">${m.marginPct}%</span>
          </div>
          <p class="text-[11px] font-medium text-slate-500">Pendapatan Bersih</p>
          <p class="text-base sm:text-xl font-extrabold ${m.net >= 0 ? 'text-emerald-600' : 'text-red-600'} mt-0.5">${fmtRp(m.net)}</p>
        </div>
      `;

      // Efficiency Strip
      document.getElementById('efficiency-strip').innerHTML = `
        <div class="text-center pt-1 sm:pt-0">
          <p class="text-[11px] text-slate-500 font-medium">Total Hari (Onbid)</p>
          <p class="text-lg font-extrabold text-navy-900 mt-0.5">${m.activeDays} hari</p>
        </div>
        <div class="text-center pt-3 sm:pt-0">
          <p class="text-[11px] text-slate-500 font-medium">Total KM Order</p>
          <p class="text-lg font-extrabold text-navy-900 mt-0.5">${fmtKm(m.totalKm)}</p>
        </div>
        <div class="text-center pt-3 sm:pt-0">
          <p class="text-[11px] text-slate-500 font-medium">Jumlah Order</p>
          <p class="text-lg font-extrabold text-navy-900 mt-0.5">${m.orders.length}</p>
        </div>
        <div class="text-center pt-3 sm:pt-0">
          <p class="text-[11px] text-slate-500 font-medium">Bersih / KM</p>
          <p class="text-lg font-extrabold text-brand-500 mt-0.5">${fmtRp(m.netPerKm)}</p>
        </div>
      `;

      // Check anomaly 2016
      const hasAnomaly = state.orders.some(o => o.tanggal && o.tanggal.startsWith('2016-'));
      document.getElementById('anomaly-alert').classList.toggle('hidden', !hasAnomaly);

      // Render Charts
      renderCharts(m);

      // Top Destinations Arch Cards
      const destMap = {};
      m.orders.forEach(o => {
        const key = (o.catatan || '').trim().toUpperCase();
        if (!key) return;
        if (!destMap[key]) destMap[key] = { name: key, count: 0, total: 0, km: 0 };
        destMap[key].count += 1;
        destMap[key].total += orderTotal(o);
        destMap[key].km += Number(o.km) || 0;
      });
      const topDest = Object.values(destMap).sort((a, b) => b.total - a.total).slice(0, 4);
      const container = document.getElementById('top-destinations');
      if (topDest.length === 0) {
        container.innerHTML = `<div class="col-span-full bg-white rounded-2xl p-6 text-center text-sm text-slate-400">Belum ada catatan tujuan untuk periode ini.</div>`;
      } else {
        container.innerHTML = topDest.map((d, idx) => `
          <button type="button" data-dest="${escapeHtml(d.name)}" class="arch-card arch-bg-${idx % 4} relative overflow-hidden h-44 sm:h-52 p-4 flex flex-col justify-end text-left text-white shadow-card hover:scale-[1.02] active:scale-[0.98] transition group">
            <div class="absolute -top-6 -right-6 w-24 h-24 rounded-full bg-white/10 group-hover:scale-110 transition"></div>
            <div class="absolute top-6 left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-white/15 flex items-center justify-center">
              <i data-lucide="map-pin" class="w-5 h-5 text-white"></i>
            </div>
            <div class="relative z-10 text-center">
              <p class="text-[11px] text-white/80 font-medium">${d.count} trip · ${fmtKm(d.km)}</p>
              <p class="text-sm sm:text-base font-extrabold leading-tight mt-0.5 line-clamp-2">${escapeHtml(d.name)}</p>
              <p class="text-xs font-bold text-amber-300 mt-1">${fmtRp(d.total)}</p>
            </div>
          </button>
        `).join('');
        container.querySelectorAll('button[data-dest]').forEach(btn => {
          btn.addEventListener('click', () => {
            orderMonthFilter = selectedMonth;
            orderPlatformFilter = 'all';
            orderSearch = btn.dataset.dest;
            document.getElementById('order-search').value = orderSearch;
            switchTab('aktivitas');
          });
        });
      }
      lucide.createIcons();
    }

// =========================================================================
    // AKTIVITAS (ORDERS)
    // =========================================================================
    function renderAktivitas() {
      // Build quick date pills from active dates in selected month (or all)
      const dateSet = new Set();
      const matchMonth = d => orderMonthFilter === 'all' || (d && d.startsWith(orderMonthFilter));
      state.orders.forEach(o => { if (o.tanggal && matchMonth(o.tanggal)) dateSet.add(o.tanggal); });
      state.expenses.forEach(e => { if (e.tanggal && matchMonth(e.tanggal)) dateSet.add(e.tanggal); });
      state.services.forEach(s => { if (s.tanggal && matchMonth(s.tanggal)) dateSet.add(s.tanggal); });
      const availableDates = Array.from(dateSet).sort().reverse();

      const dateInput = document.getElementById('order-date-filter');
      if (dateInput) dateInput.value = orderDateFilter || '';

      const datePillsWrap = document.getElementById('date-filter-pills');
      if (datePillsWrap) {
        const allActive = !orderDateFilter;
        datePillsWrap.innerHTML =
          `<button type="button" data-dfilter="" class="px-3.5 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition ${allActive ? 'bg-brand-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">Semua Tgl</button>` +
          availableDates.slice(0, 31).map(dt => {
            const active = orderDateFilter === dt;
            const shortLbl = fmtDateShort(dt).replace(/\s\d{4}$/, '');
            return `<button type="button" data-dfilter="${dt}" class="px-3 py-1.5 rounded-full text-[11px] font-semibold shrink-0 transition ${active ? 'bg-brand-500 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${shortLbl}</button>`;
          }).join('');
        datePillsWrap.querySelectorAll('button[data-dfilter]').forEach(btn => {
          btn.addEventListener('click', () => {
            orderDateFilter = btn.dataset.dfilter;
            renderAktivitas();
          });
        });
      }

      const periodMatch = d => {
        if (orderDateFilter) return d === orderDateFilter;
        return matchMonth(d);
      };

      const q = orderSearch.trim().toLowerCase();
      const filtered = state.orders.filter(o => {
        if (!periodMatch(o.tanggal)) return false;
        if (orderPlatformFilter !== 'all' && o.platform !== orderPlatformFilter) return false;
        if (q) {
          const hay = `${o.platform} ${o.layanan} ${o.metode} ${o.catatan} ${o.rute} ${o.tanggal}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }).sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

      document.querySelectorAll('#platform-filter-pills button').forEach(btn => {
        const active = btn.dataset.pfilter === orderPlatformFilter;
        btn.className = active
          ? 'px-4 py-1.5 rounded-full text-xs font-semibold bg-navy-900 text-white shrink-0 transition'
          : 'px-4 py-1.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 shrink-0 transition';
      });

      const periodExpenses = state.expenses.filter(e => periodMatch(e.tanggal));
      const periodServices = state.services.filter(s => periodMatch(s.tanggal));
      const sumTotal = filtered.reduce((a, o) => a + orderTotal(o), 0);
      const sumExp = periodExpenses.reduce((a, e) => a + (Number(e.jumlah) || 0), 0);
      const sumSrv = periodServices.reduce((a, s) => a + (Number(s.biaya) || 0), 0);
      const sumCost = sumExp + sumSrv;
      const sumNet = sumTotal - sumCost;
      const sumKm = filtered.reduce((a, o) => a + (Number(o.km) || 0), 0);
      const periodLabel = orderDateFilter ? fmtDateShort(orderDateFilter) : fmtMonthLabel(orderMonthFilter);

      document.getElementById('aktivitas-header-sub').textContent = `${periodLabel} · ${filtered.length} order ditampilkan`;
      document.getElementById('orders-summary-bar').innerHTML = `
        <div class="flex items-center justify-between text-[11px] sm:text-xs text-slate-500">
          <span class="font-semibold text-navy-900">${periodLabel}</span>
          <span>${filtered.length} order · <strong class="text-navy-900">${fmtKm(sumKm)}</strong></span>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <div class="bg-emerald-50/80 border border-emerald-100 rounded-2xl p-2.5 text-center">
            <p class="text-[10px] font-semibold text-emerald-700">Penerimaan</p>
            <p class="text-xs sm:text-sm font-extrabold text-emerald-700 mt-0.5">${fmtRp(sumTotal)}</p>
          </div>
          <div class="bg-brand-50 border border-brand-100 rounded-2xl p-2.5 text-center">
            <p class="text-[10px] font-semibold text-brand-600">Pengeluaran${sumSrv > 0 ? ' + Servis' : ''}</p>
            <p class="text-xs sm:text-sm font-extrabold text-brand-600 mt-0.5">${fmtRp(sumCost)}</p>
          </div>
          <div class="${sumNet >= 0 ? 'bg-navy-50 border-navy-100' : 'bg-red-50 border-red-100'} border rounded-2xl p-2.5 text-center">
            <p class="text-[10px] font-semibold ${sumNet >= 0 ? 'text-navy-900' : 'text-red-700'}">Bersih</p>
            <p class="text-xs sm:text-sm font-extrabold ${sumNet >= 0 ? 'text-navy-900' : 'text-red-600'} mt-0.5">${fmtRp(sumNet)}</p>
          </div>
        </div>
      `;

      // Show itemized expenses/services when a specific single date is selected
      const expBox = document.getElementById('orders-daily-expenses');
      if (expBox) {
        if (orderDateFilter && (periodExpenses.length > 0 || periodServices.length > 0)) {
          expBox.classList.remove('hidden');
          const rows = [
            ...periodExpenses.map(e => ({ label: e.kategori + (e.keterangan ? ' · ' + e.keterangan : ''), amt: e.jumlah })),
            ...periodServices.map(s => ({ label: 'Servis: ' + s.jenis + (s.detail ? ' · ' + s.detail : ''), amt: s.biaya }))
          ];
          expBox.innerHTML = `
            <div class="bg-white rounded-[20px] shadow-card p-3.5 space-y-2 border border-brand-100">
              <div class="flex items-center justify-between">
                <p class="text-[11px] font-bold uppercase tracking-wide text-brand-600">Rincian Pengeluaran ${fmtDateShort(orderDateFilter)}</p>
                <span class="text-xs font-extrabold text-brand-600">${fmtRp(sumCost)}</span>
              </div>
              <div class="divide-y divide-slate-100 text-xs">
                ${rows.map(r => `
                  <div class="py-1.5 flex items-center justify-between gap-2">
                    <span class="text-slate-600 truncate">${escapeHtml(r.label)}</span>
                    <span class="font-bold text-navy-900 shrink-0">${fmtRp(r.amt)}</span>
                  </div>`).join('')}
              </div>
            </div>`;
        } else {
          expBox.classList.add('hidden');
          expBox.innerHTML = '';
        }
      }

      const list = document.getElementById('orders-list');
      if (filtered.length === 0) {
        list.innerHTML = `
          <div class="bg-white rounded-[24px] shadow-card p-10 text-center space-y-3">
            <div class="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <i data-lucide="clipboard-list" class="w-7 h-7"></i>
            </div>
            <h3 class="font-bold text-navy-900">Belum ada order cocok</h3>
            <p class="text-xs text-slate-500">Coba ubah filter pencarian atau tambahkan order baru.</p>
            <button type="button" data-quick="add-order" class="inline-flex items-center gap-1.5 border border-brand-500 text-brand-500 font-bold text-xs px-5 py-2.5 rounded-full hover:bg-brand-50 transition">
              <i data-lucide="plus" class="w-4 h-4"></i> Tambah Order
            </button>
          </div>`;
        list.querySelector('[data-quick="add-order"]').addEventListener('click', () => openEntryModal('order'));
        lucide.createIcons();
        return;
      }

      list.innerHTML = filtered.map(o => {
        const badgeCls = o.platform === 'GoCar'
          ? 'bg-emerald-50 text-emerald-700'
          : (o.platform === 'Grab' ? 'bg-green-50 text-green-700' : 'bg-navy-50 text-navy-900');
        const isOldYear = o.tanggal && o.tanggal.startsWith('2016-');
        return `
          <div class="bg-white rounded-[20px] shadow-card p-4 flex flex-col gap-2.5">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${badgeCls}">${escapeHtml(o.platform)}</span>
                  <span class="text-xs font-semibold text-navy-900">${escapeHtml(o.layanan)}</span>
                  ${isOldYear ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">Cek Tahun</span>' : ''}
                </div>
                <p class="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>${fmtDateShort(o.tanggal)}</span>
                  <span>•</span>
                  <span>${fmtKm(o.km)}</span>
                  <span>•</span>
                  <span>${escapeHtml(o.metode || '-')}</span>
                </p>
                ${o.catatan ? `<p class="text-xs font-semibold text-navy-900/80 mt-1 inline-flex items-center gap-1"><i data-lucide="map-pin" class="w-3.5 h-3.5 text-brand-500"></i>${escapeHtml(o.catatan)}</p>` : ''}
              </div>
              <div class="text-right shrink-0">
                <p class="text-sm sm:text-base font-extrabold text-emerald-600">${fmtRp(orderTotal(o))}</p>
                <p class="text-[10.5px] text-slate-400">Bruto ${fmtRp(o.bruto)}</p>
                ${o.potongan > 0 ? `<p class="text-[10.5px] text-red-500">Pot -${fmtRp(o.potongan)}</p>` : ''}
              </div>
            </div>
            <div class="flex items-center justify-between pt-2 border-t border-slate-50 text-[11px]">
              <span class="text-slate-400">${o.km > 0 ? fmtRp(orderTotal(o) / o.km) + ' / km' : 'Jarak 0 km'}</span>
              <div class="flex items-center gap-1.5">
                <button type="button" data-edit-order="${o.id}" class="px-3 py-1 rounded-full bg-slate-100 hover:bg-navy-50 text-navy-900 font-semibold transition">Edit</button>
                <button type="button" data-del-order="${o.id}" class="px-3 py-1 rounded-full bg-red-50 hover:bg-red-100 text-red-600 font-semibold transition">Hapus</button>
              </div>
            </div>
          </div>`;
      }).join('');

      list.querySelectorAll('[data-edit-order]').forEach(btn => {
        btn.addEventListener('click', () => openEntryModal('order', btn.dataset.editOrder));
      });
      list.querySelectorAll('[data-del-order]').forEach(btn => {
        btn.addEventListener('click', () => {
          openConfirm('Hapus Order?', 'Data perjalanan ini akan dihapus dari catatan.', () => {
            state.orders = state.orders.filter(x => x.id !== btn.dataset.delOrder);
            saveState();
            refreshMonthOptions();
            renderAktivitas();
            showToast('Order dihapus');
          });
        });
      });
      lucide.createIcons();
    }

    // =========================================================================
    // KEUANGAN (PENGELUARAN & SERVIS)
    // =========================================================================
    function renderKeuangan() {
      document.querySelectorAll('[data-subtab-btn]').forEach(btn => {
        const active = btn.dataset.subtabBtn === activeKeuanganSub;
        btn.className = active
          ? 'py-2.5 rounded-full text-xs sm:text-sm font-bold transition bg-navy-900 text-white'
          : 'py-2.5 rounded-full text-xs sm:text-sm font-bold transition text-slate-600 hover:text-navy-900';
      });
      document.getElementById('panel-pengeluaran').classList.toggle('hidden', activeKeuanganSub !== 'pengeluaran');
      document.getElementById('panel-servis').classList.toggle('hidden', activeKeuanganSub !== 'servis');

      if (activeKeuanganSub === 'pengeluaran') renderExpenses();
      else renderServices();
      lucide.createIcons();
    }

    function renderExpenses() {
      const pillWrap = document.getElementById('expense-category-pills');
      pillWrap.innerHTML = ['all', ...EXPENSE_CATS].map(cat => {
        const active = expenseCatFilter === cat;
        const label = cat === 'all' ? 'Semua' : (cat.startsWith('Makan') ? 'Makan/Minum' : cat);
        return `<button type="button" data-ecat="${escapeHtml(cat)}" class="px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition ${active ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${escapeHtml(label)}</button>`;
      }).join('');
      pillWrap.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => { expenseCatFilter = btn.dataset.ecat; renderExpenses(); });
      });

      const q = expenseSearch.trim().toLowerCase();
      const filtered = state.expenses.filter(e => {
        if (expenseMonthFilter !== 'all' && !(e.tanggal || '').startsWith(expenseMonthFilter)) return false;
        if (expenseCatFilter !== 'all' && e.kategori !== expenseCatFilter) return false;
        if (q) {
          const hay = `${e.kategori} ${e.keterangan} ${e.catatan} ${e.tanggal}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }).sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

      const sum = filtered.reduce((a, e) => a + (Number(e.jumlah) || 0), 0);
      document.getElementById('expenses-summary-bar').innerHTML = `
        <span class="text-slate-500 font-medium">${filtered.length} transaksi biaya</span>
        <span class="font-extrabold text-brand-600">${fmtRp(sum)}</span>
      `;

      const list = document.getElementById('expenses-list');
      if (filtered.length === 0) {
        list.innerHTML = `<div class="bg-white rounded-[22px] shadow-card p-8 text-center text-sm text-slate-400">Belum ada pengeluaran pada filter ini.</div>`;
        return;
      }

      list.innerHTML = filtered.map(e => `
        <div class="bg-white rounded-[20px] shadow-card p-4 flex items-center justify-between gap-3">
          <div class="flex items-start gap-3 min-w-0">
            <span class="w-10 h-10 rounded-full bg-brand-50 text-brand-500 flex items-center justify-center shrink-0">
              <i data-lucide="${e.kategori === 'BBM' ? 'fuel' : (e.kategori === 'Tol' ? 'milestone' : (e.kategori.startsWith('Makan') ? 'utensils' : 'receipt'))}" class="w-5 h-5"></i>
            </span>
            <div class="min-w-0">
              <p class="text-sm font-bold text-navy-900 truncate">${escapeHtml(e.kategori)}</p>
              <p class="text-xs text-slate-500 mt-0.5">${fmtDateShort(e.tanggal)}${e.keterangan ? ' · ' + escapeHtml(e.keterangan) : ''}${e.odometer ? ' · ' + Number(e.odometer).toLocaleString('id-ID') + ' km' : ''}</p>
              ${e.catatan ? `<p class="text-[11px] text-slate-400 mt-0.5">Catatan: ${escapeHtml(e.catatan)}</p>` : ''}
            </div>
          </div>
          <div class="text-right shrink-0">
            <p class="text-sm font-extrabold text-navy-900">${fmtRp(e.jumlah)}</p>
            <div class="flex items-center justify-end gap-1 mt-1.5">
              <button type="button" data-edit-exp="${e.id}" class="text-[11px] font-semibold text-navy-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-0.5 rounded-full">Edit</button>
              <button type="button" data-del-exp="${e.id}" class="text-[11px] font-semibold text-red-600 bg-red-50 hover:bg-red-100 px-2.5 py-0.5 rounded-full">Hapus</button>
            </div>
          </div>
        </div>
      `).join('');

      list.querySelectorAll('[data-edit-exp]').forEach(btn => btn.addEventListener('click', () => openEntryModal('expense', btn.dataset.editExp)));
      list.querySelectorAll('[data-del-exp]').forEach(btn => btn.addEventListener('click', () => {
        openConfirm('Hapus Pengeluaran?', 'Data biaya ini akan dihapus dari log.', () => {
          state.expenses = state.expenses.filter(x => x.id !== btn.dataset.delExp);
          saveState();
          refreshMonthOptions();
          renderExpenses();
          showToast('Pengeluaran dihapus');
        });
      }));
    }

    function renderServices() {
      const sorted = state.services.slice().sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
      const last = sorted[0];
      const hero = document.getElementById('service-hero-card');
      if (last) {
        const curOdo = Number(last.odometer) || 0;
        const nextOdo = Number(last.servisBerikutnya) || 0;
        const totalCost = sorted.reduce((a, s) => a + (Number(s.biaya) || 0), 0);
        hero.innerHTML = `
          <div class="peach-card rounded-[24px] shadow-card p-5 border border-white">
            <div class="flex items-start justify-between gap-3">
              <div>
                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold mb-2">Terjadwal</span>
                <h3 class="text-lg font-extrabold text-navy-900">${escapeHtml(last.jenis)}</h3>
                <p class="text-xs text-slate-600 mt-0.5">${escapeHtml(last.detail || '-')} · Bengkel ${escapeHtml(last.bengkel || '-')}</p>
              </div>
              <div class="w-12 h-12 rounded-2xl bg-white/80 text-brand-500 flex items-center justify-center shrink-0">
                <i data-lucide="wrench" class="w-6 h-6"></i>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-brand-100/70 text-center">
              <div>
                <p class="text-[10.5px] text-slate-500">Terakhir</p>
                <p class="text-sm font-extrabold text-navy-900">${curOdo.toLocaleString('id-ID')} km</p>
              </div>
              <div>
                <p class="text-[10.5px] text-slate-500">Berikutnya</p>
                <p class="text-sm font-extrabold text-brand-600">${nextOdo ? nextOdo.toLocaleString('id-ID') + ' km' : escapeHtml(last.servisBerikutnya || '-')}</p>
              </div>
              <div>
                <p class="text-[10.5px] text-slate-500">Total Servis</p>
                <p class="text-sm font-extrabold text-navy-900">${fmtRp(totalCost)}</p>
              </div>
            </div>
          </div>`;
      } else {
        hero.innerHTML = `<div class="peach-card rounded-[24px] p-5 text-center text-sm text-navy-900/75">Belum ada catatan servis kendaraan.</div>`;
      }

      const list = document.getElementById('services-list');
      if (sorted.length === 0) {
        list.innerHTML = `<div class="bg-white rounded-[22px] shadow-card p-8 text-center text-sm text-slate-400">Ketuk + Tambah untuk mencatat servis pertama.</div>`;
        return;
      }
      list.innerHTML = sorted.map(s => `
        <div class="bg-white rounded-[20px] shadow-card p-4 space-y-2">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="text-sm font-bold text-navy-900">${escapeHtml(s.jenis)}</p>
              <p class="text-xs text-slate-600 mt-0.5">${escapeHtml(s.detail || '-')}</p>
              <p class="text-xs text-slate-400 mt-1">${fmtDateShort(s.tanggal)} · ${escapeHtml(s.bengkel || '-')} · ${s.odometer ? Number(s.odometer).toLocaleString('id-ID') + ' km' : '-'}</p>
            </div>
            <p class="text-sm font-extrabold text-brand-600 shrink-0">${fmtRp(s.biaya)}</p>
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-slate-50 text-[11px]">
            <span class="text-slate-500">Servis berikutnya: <strong>${escapeHtml(s.servisBerikutnya || '-')}</strong></span>
            <div class="flex gap-1.5">
              <button type="button" data-edit-srv="${s.id}" class="px-3 py-1 rounded-full bg-slate-100 text-navy-900 font-semibold">Edit</button>
              <button type="button" data-del-srv="${s.id}" class="px-3 py-1 rounded-full bg-red-50 text-red-600 font-semibold">Hapus</button>
            </div>
          </div>
        </div>`).join('');

      list.querySelectorAll('[data-edit-srv]').forEach(btn => btn.addEventListener('click', () => openEntryModal('service', btn.dataset.editSrv)));
      list.querySelectorAll('[data-del-srv]').forEach(btn => btn.addEventListener('click', () => {
        openConfirm('Hapus Servis?', 'Riwayat servis ini akan dihapus.', () => {
          state.services = state.services.filter(x => x.id !== btn.dataset.delSrv);
          saveState();
          renderServices();
          showToast('Servis dihapus');
        });
      }));
    }

    // =========================================================================
    // PROFIL (CABINCLUB STYLE)
    // =========================================================================
    function renderProfil() {
      const m = getMetrics('all');
      const name = state.profile.name || 'Mitra Driver';
      const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'MD';
      document.getElementById('nav-avatar').textContent = initials;
      document.getElementById('profile-name').textContent = name;
      document.getElementById('profile-vehicle').textContent = state.profile.vehicle || 'Mobil Operasional';
      document.getElementById('profile-total-net').textContent = fmtRp(m.net);

      let tier = 'Bronze';
      if (m.net >= 10000000) tier = 'Platinum';
      else if (m.net >= 5000000) tier = 'Gold';
      else if (m.net >= 2000000) tier = 'Silver';
      document.getElementById('profile-tier').textContent = tier;

      document.getElementById('profile-stats').innerHTML = `
        <div class="bg-white rounded-[20px] shadow-card p-3.5 text-center">
          <p class="text-[11px] text-slate-400">Order</p>
          <p class="text-base sm:text-lg font-extrabold text-navy-900 mt-0.5">${m.orders.length}</p>
        </div>
        <div class="bg-white rounded-[20px] shadow-card p-3.5 text-center">
          <p class="text-[11px] text-slate-400">Total KM</p>
          <p class="text-base sm:text-lg font-extrabold text-navy-900 mt-0.5">${Math.round(m.totalKm).toLocaleString('id-ID')}</p>
        </div>
        <div class="bg-white rounded-[20px] shadow-card p-3.5 text-center">
          <p class="text-[11px] text-slate-400">Hari Onbid</p>
          <p class="text-base sm:text-lg font-extrabold text-navy-900 mt-0.5">${m.activeDays}</p>
        </div>
      `;
    }

    // =========================================================================
    // MODAL FORM (ADD / EDIT)
    // =========================================================================
    function setModalType(type) {
      document.getElementById('entry-type').value = type;
      ['order', 'expense', 'service'].forEach(t => {
        document.getElementById('fields-' + t).classList.toggle('hidden', t !== type);
      });
      document.querySelectorAll('#modal-type-tabs button').forEach(btn => {
        const active = btn.dataset.mtype === type;
        btn.className = active
          ? 'py-2 rounded-full text-xs font-bold bg-navy-900 text-white transition'
          : 'py-2 rounded-full text-xs font-bold text-slate-600 transition';
      });
    }

    function updateOrderPreview() {
      const km = parseFloat(document.getElementById('o-km').value) || 0;
      const bruto = parseFloat(document.getElementById('o-bruto').value) || 0;
      const pot = parseFloat(document.getElementById('o-potongan').value) || 0;
      const tip = parseFloat(document.getElementById('o-tip').value) || 0;
      const net = bruto - pot;
      const total = net + tip;
      document.getElementById('o-preview-net').textContent = 'Bersih: ' + fmtRp(net);
      document.getElementById('o-preview-total').textContent = fmtRp(total);
      document.getElementById('o-preview-km').textContent = km > 0 ? fmtRp(total / km) + ' / KM' : 'Rp 0 / KM';
    }

    function openEntryModal(type = 'order', editId = null) {
      const today = '2026-12-18';
      document.getElementById('entry-id').value = editId || '';
      document.getElementById('modal-type-tabs').classList.toggle('hidden', Boolean(editId));
      document.getElementById('modal-title').textContent = editId ? 'Edit Transaksi' : 'Catat Transaksi';
      setModalType(type);

      if (type === 'order') {
        const o = editId ? state.orders.find(x => x.id === editId) : null;
        document.getElementById('o-tanggal').value = o ? o.tanggal : today;
        document.getElementById('o-platform').value = o ? o.platform : 'GoCar';
        document.getElementById('o-layanan').value = o ? o.layanan : 'GoCar Standar';
        document.getElementById('o-metode').value = o ? (o.metode || 'Tunai') : 'Tunai';
        document.getElementById('o-km').value = o ? o.km : '';
        document.getElementById('o-bruto').value = o ? o.bruto : '';
        document.getElementById('o-potongan').value = o ? o.potongan : 0;
        document.getElementById('o-tip').value = o ? o.tip : 0;
        document.getElementById('o-catatan').value = o ? (o.catatan || '') : '';
        updateOrderPreview();
      } else if (type === 'expense') {
        const e = editId ? state.expenses.find(x => x.id === editId) : null;
        document.getElementById('e-tanggal').value = e ? e.tanggal : today;
        document.getElementById('e-kategori').value = e ? e.kategori : 'BBM';
        document.getElementById('e-jumlah').value = e ? e.jumlah : '';
        document.getElementById('e-metode').value = e ? (e.metode || 'Tunai') : 'Tunai';
        document.getElementById('e-keterangan').value = e ? (e.keterangan || '') : '';
        document.getElementById('e-odometer').value = e ? (e.odometer || '') : '';
        document.getElementById('e-catatan').value = e ? (e.catatan || '') : '';
      } else {
        const s = editId ? state.services.find(x => x.id === editId) : null;
        document.getElementById('s-tanggal').value = s ? s.tanggal : today;
        document.getElementById('s-jenis').value = s ? s.jenis : 'Ganti oli';
        document.getElementById('s-detail').value = s ? (s.detail || '') : '';
        document.getElementById('s-bengkel').value = s ? (s.bengkel || '') : '';
        document.getElementById('s-biaya').value = s ? s.biaya : '';
        document.getElementById('s-odometer').value = s ? (s.odometer || '') : '';
        document.getElementById('s-next').value = s ? (s.servisBerikutnya || '') : '';
        document.getElementById('s-catatan').value = s ? (s.catatan || '') : '';
      }
      document.getElementById('modal-entry').classList.remove('hidden');
      lucide.createIcons();
    }

    function closeEntryModal() {
      document.getElementById('modal-entry').classList.add('hidden');
    }

// =========================================================================
    // INIT & EVENT LISTENERS
    // =========================================================================
    function bindEvents() {
      document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.nav));
      });
      document.getElementById('fab-add').addEventListener('click', () => openEntryModal('order'));
      document.getElementById('month-select').addEventListener('change', e => {
        selectedMonth = e.target.value;
        renderBeranda();
      });

      document.querySelectorAll('[data-quick]').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = btn.dataset.quick;
          if (q === 'add-order') openEntryModal('order');
          else if (q === 'add-expense') openEntryModal('expense');
          else if (q === 'add-service') openEntryModal('service');
          else if (q === 'export-csv') exportCSV();
          else if (q === 'scroll-charts') document.getElementById('charts-section').scrollIntoView({ behavior: 'smooth' });
        });
      });

      document.querySelectorAll('[data-platform-jump]').forEach(btn => {
        btn.addEventListener('click', () => {
          orderMonthFilter = selectedMonth;
          orderPlatformFilter = btn.dataset.platformJump;
          switchTab('aktivitas');
        });
      });

      document.querySelectorAll('[data-tab-jump]').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tabJump, { subtab: btn.dataset.subtab }));
      });

      document.getElementById('btn-fix-anomaly').addEventListener('click', () => {
        orderMonthFilter = '2016-11';
        orderPlatformFilter = 'all';
        orderSearch = '';
        document.getElementById('order-search').value = '';
        switchTab('aktivitas');
      });

      // Carousel dots
      document.querySelectorAll('#carousel-dots button').forEach(dot => {
        dot.addEventListener('click', () => {
          carouselIdx = Number(dot.dataset.slide);
          renderBanner();
        });
      });
      clearInterval(carouselTimer);
      carouselTimer = setInterval(() => {
        if (activeTab === 'beranda') {
          carouselIdx = (carouselIdx + 1) % 3;
          renderBanner();
        }
      }, 6500);

      // Aktivitas filters
      document.getElementById('order-search').addEventListener('input', e => { orderSearch = e.target.value; renderAktivitas(); });
      document.getElementById('order-month-filter').addEventListener('change', e => {
        orderMonthFilter = e.target.value;
        if (orderDateFilter && orderMonthFilter !== 'all' && !orderDateFilter.startsWith(orderMonthFilter)) {
          orderDateFilter = '';
        }
        renderAktivitas();
      });
      const orderDateEl = document.getElementById('order-date-filter');
      if (orderDateEl) {
        orderDateEl.addEventListener('change', e => {
          orderDateFilter = e.target.value || '';
          if (orderDateFilter && orderDateFilter.length >= 7) {
            const ym = orderDateFilter.slice(0, 7);
            const mSel = document.getElementById('order-month-filter');
            if (Array.from(mSel.options).some(opt => opt.value === ym)) {
              orderMonthFilter = ym;
              mSel.value = ym;
            }
          }
          renderAktivitas();
        });
      }
      document.querySelectorAll('#platform-filter-pills button').forEach(btn => {
        btn.addEventListener('click', () => { orderPlatformFilter = btn.dataset.pfilter; renderAktivitas(); });
      });
      document.getElementById('btn-reset-order-filter').addEventListener('click', () => {
        orderSearch = '';
        orderMonthFilter = 'all';
        orderDateFilter = '';
        orderPlatformFilter = 'all';
        document.getElementById('order-search').value = '';
        document.getElementById('order-month-filter').value = 'all';
        const dEl = document.getElementById('order-date-filter');
        if (dEl) dEl.value = '';
        renderAktivitas();
        showToast('Filter direset');
      });

      // Keuangan subtabs & filters
      document.querySelectorAll('[data-subtab-btn]').forEach(btn => {
        btn.addEventListener('click', () => { activeKeuanganSub = btn.dataset.subtabBtn; renderKeuangan(); });
      });
      document.getElementById('btn-add-keuangan').addEventListener('click', () => openEntryModal(activeKeuanganSub === 'servis' ? 'service' : 'expense'));
      document.getElementById('expense-search').addEventListener('input', e => { expenseSearch = e.target.value; renderExpenses(); });
      document.getElementById('expense-month-filter').addEventListener('change', e => { expenseMonthFilter = e.target.value; renderExpenses(); });

      // Modal entry controls
      document.getElementById('btn-close-modal').addEventListener('click', closeEntryModal);
      document.getElementById('btn-cancel-modal').addEventListener('click', closeEntryModal);
      document.querySelectorAll('#modal-type-tabs button').forEach(btn => {
        btn.addEventListener('click', () => setModalType(btn.dataset.mtype));
      });
      ['o-km', 'o-bruto', 'o-potongan', 'o-tip'].forEach(id => {
        document.getElementById(id).addEventListener('input', updateOrderPreview);
      });
      document.getElementById('entry-form').addEventListener('submit', e => {
        e.preventDefault();
        const id = document.getElementById('entry-id').value;
        const type = document.getElementById('entry-type').value;

        if (type === 'order') {
          const item = {
            id: id || 'ord-' + Date.now(),
            tanggal: document.getElementById('o-tanggal').value,
            platform: document.getElementById('o-platform').value,
            layanan: document.getElementById('o-layanan').value,
            metode: document.getElementById('o-metode').value,
            km: parseFloat(document.getElementById('o-km').value) || 0,
            bruto: Math.round(parseFloat(document.getElementById('o-bruto').value) || 0),
            potongan: Math.round(parseFloat(document.getElementById('o-potongan').value) || 0),
            tip: Math.round(parseFloat(document.getElementById('o-tip').value) || 0),
            catatan: document.getElementById('o-catatan').value.trim(),
            ref: '',
            rute: ''
          };
          if (id) {
            const idx = state.orders.findIndex(x => x.id === id);
            if (idx >= 0) state.orders[idx] = { ...state.orders[idx], ...item };
          } else {
            state.orders.unshift(item);
          }
          showToast(id ? 'Order diperbarui' : 'Order berhasil ditambahkan');
        } else if (type === 'expense') {
          const item = {
            id: id || 'exp-' + Date.now(),
            tanggal: document.getElementById('e-tanggal').value,
            kategori: document.getElementById('e-kategori').value,
            jumlah: Math.round(parseFloat(document.getElementById('e-jumlah').value) || 0),
            metode: document.getElementById('e-metode').value,
            keterangan: document.getElementById('e-keterangan').value.trim(),
            odometer: document.getElementById('e-odometer').value ? Number(document.getElementById('e-odometer').value) : '',
            catatan: document.getElementById('e-catatan').value.trim()
          };
          if (id) {
            const idx = state.expenses.findIndex(x => x.id === id);
            if (idx >= 0) state.expenses[idx] = { ...state.expenses[idx], ...item };
          } else {
            state.expenses.unshift(item);
          }
          showToast(id ? 'Pengeluaran diperbarui' : 'Pengeluaran ditambahkan');
        } else {
          const item = {
            id: id || 'srv-' + Date.now(),
            tanggal: document.getElementById('s-tanggal').value,
            jenis: document.getElementById('s-jenis').value,
            detail: document.getElementById('s-detail').value.trim(),
            bengkel: document.getElementById('s-bengkel').value.trim(),
            biaya: Math.round(parseFloat(document.getElementById('s-biaya').value) || 0),
            odometer: document.getElementById('s-odometer').value ? Number(document.getElementById('s-odometer').value) : '',
            servisBerikutnya: document.getElementById('s-next').value.trim(),
            catatan: document.getElementById('s-catatan').value.trim()
          };
          if (id) {
            const idx = state.services.findIndex(x => x.id === id);
            if (idx >= 0) state.services[idx] = { ...state.services[idx], ...item };
          } else {
            state.services.unshift(item);
          }
          showToast(id ? 'Servis diperbarui' : 'Servis berhasil dicatat');
        }

        saveState();
        refreshMonthOptions();
        closeEntryModal();
        if (activeTab === 'beranda') renderBeranda();
        if (activeTab === 'aktivitas') renderAktivitas();
        if (activeTab === 'keuangan') renderKeuangan();
        if (activeTab === 'profil') renderProfil();
      });

      // Profile modal
      document.getElementById('btn-edit-profile').addEventListener('click', () => {
        document.getElementById('pf-name').value = state.profile.name || '';
        document.getElementById('pf-vehicle').value = state.profile.vehicle || '';
        document.getElementById('modal-profile').classList.remove('hidden');
      });
      document.getElementById('btn-close-profile').addEventListener('click', () => document.getElementById('modal-profile').classList.add('hidden'));
      document.getElementById('btn-cancel-profile').addEventListener('click', () => document.getElementById('modal-profile').classList.add('hidden'));
      document.getElementById('btn-save-profile').addEventListener('click', () => {
        state.profile.name = document.getElementById('pf-name').value.trim() || 'Mitra Driver';
        state.profile.vehicle = document.getElementById('pf-vehicle').value.trim() || 'Mobil Operasional';
        saveState();
        renderProfil();
        document.getElementById('modal-profile').classList.add('hidden');
        showToast('Profil diperbarui');
      });

      // Backup / Import / Reset
      document.getElementById('btn-backup-json').addEventListener('click', () => {
        downloadFile('DriveKas_Backup.json', JSON.stringify(state, null, 2), 'application/json');
        showToast('Backup JSON diunduh');
      });
      document.getElementById('input-import-json').addEventListener('change', e => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            if (!Array.isArray(parsed.orders) || !Array.isArray(parsed.expenses) || !Array.isArray(parsed.services)) {
              throw new Error('Format tidak sesuai');
            }
            state = parsed;
            if (!state.profile) state.profile = { name: 'Mitra Driver', vehicle: 'Mobil Operasional' };
            saveState();
            refreshMonthOptions();
            switchTab('beranda');
            showToast('Backup berhasil dipulihkan');
          } catch (err) {
            showToast('File JSON tidak valid');
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });
      document.getElementById('btn-reset-excel').addEventListener('click', () => {
        openConfirm('Reset ke Data Excel Awal?', 'Semua perubahan manual akan diganti kembali dengan data asli dari file Excel.', () => {
          state = {
            orders: deepClone(SEED_DATA.orders),
            expenses: deepClone(SEED_DATA.expenses),
            services: deepClone(SEED_DATA.services),
            profile: { name: 'Mitra Driver', vehicle: 'Mobil Operasional' }
          };
          saveState();
          refreshMonthOptions();
          selectedMonth = '2026-12';
          document.getElementById('month-select').value = '2026-12';
          switchTab('beranda');
          showToast('Data dikembalikan ke Excel awal');
        });
      });

      // Confirm modal
      document.getElementById('confirm-cancel').addEventListener('click', () => {
        document.getElementById('modal-confirm').classList.add('hidden');
        confirmCallback = null;
      });
      document.getElementById('confirm-ok').addEventListener('click', () => {
        document.getElementById('modal-confirm').classList.add('hidden');
        if (confirmCallback) confirmCallback();
        confirmCallback = null;
      });
    }

    window.addEventListener('DOMContentLoaded', () => {
      refreshMonthOptions();
      bindEvents();
      renderProfil();
      renderBeranda();
      lucide.createIcons();
    });
