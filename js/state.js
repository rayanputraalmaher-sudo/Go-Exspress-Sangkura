// DriveKas — State Management, Formatters, Metrics & Export
let state = loadState();
    let activeTab = 'beranda';
    let activeKeuanganSub = 'pengeluaran';
    let selectedMonth = '2026-12';
    let orderMonthFilter = 'all';
let orderDateFilter = '';
    let orderPlatformFilter = 'all';
    let orderSearch = '';
    let expenseMonthFilter = 'all';
    let expenseCatFilter = 'all';
    let expenseSearch = '';
    let carouselIdx = 0;
    let carouselTimer = null;
    let confirmCallback = null;
    let charts = { daily: null, services: null, expenses: null };

    function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.expenses) && Array.isArray(parsed.services)) {
            return {
              orders: parsed.orders,
              expenses: parsed.expenses,
              services: parsed.services,
              profile: parsed.profile || { name: 'Mitra Driver', vehicle: 'Mobil Operasional' }
            };
          }
        }
      } catch (e) {}
      return {
        orders: deepClone(SEED_DATA.orders),
        expenses: deepClone(SEED_DATA.expenses),
        services: deepClone(SEED_DATA.services),
        profile: { name: 'Mitra Driver', vehicle: 'Mobil Operasional' }
      };
    }

    function saveState() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {}
    }

    function fmtRp(n) {
      const val = Math.round(Number(n) || 0);
      const sign = val < 0 ? '-' : '';
      return sign + 'Rp ' + Math.abs(val).toLocaleString('id-ID');
    }

    function fmtKm(n) {
      return (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' km';
    }

    function fmtMonthLabel(ym) {
      if (ym === 'all') return 'Semua Bulan';
      const [y, m] = ym.split('-');
      return `${MONTH_NAMES[m] || m} ${y}`;
    }

    function fmtDateShort(iso) {
      if (!iso) return '-';
      const parts = iso.split('-');
      if (parts.length !== 3) return iso;
      return `${Number(parts[2])} ${(MONTH_NAMES[parts[1]] || '').slice(0, 3)} ${parts[0]}`;
    }

    function orderNet(o) { return (Number(o.bruto) || 0) - (Number(o.potongan) || 0); }
    function orderTotal(o) { return orderNet(o) + (Number(o.tip) || 0); }

    function escapeHtml(str) {
      return String(str || '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
    }

    function showToast(msg) {
      const t = document.getElementById('toast');
      document.getElementById('toast-msg').textContent = msg;
      t.classList.remove('hidden');
      lucide.createIcons();
      clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
    }

    function openConfirm(title, desc, cb) {
      document.getElementById('confirm-title').textContent = title;
      document.getElementById('confirm-desc').textContent = desc;
      confirmCallback = cb;
      document.getElementById('modal-confirm').classList.remove('hidden');
    }

    function refreshMonthOptions() {
      const monthsSet = new Set(['2026-12', '2026-11']);
      state.orders.forEach(o => { if (o.tanggal && o.tanggal.length >= 7) monthsSet.add(o.tanggal.slice(0, 7)); });
      state.expenses.forEach(e => { if (e.tanggal && e.tanggal.length >= 7) monthsSet.add(e.tanggal.slice(0, 7)); });
      state.services.forEach(s => { if (s.tanggal && s.tanggal.length >= 7) monthsSet.add(s.tanggal.slice(0, 7)); });
      const sorted = Array.from(monthsSet).sort().reverse();

      const heroSel = document.getElementById('month-select');
      const curHero = selectedMonth;
      heroSel.innerHTML = sorted.map(m => `<option value="${m}" class="text-navy-900">${fmtMonthLabel(m)}</option>`).join('') + `<option value="all" class="text-navy-900">Semua Bulan</option>`;
      heroSel.value = sorted.includes(curHero) || curHero === 'all' ? curHero : sorted[0];

      const ordSel = document.getElementById('order-month-filter');
      ordSel.innerHTML = `<option value="all">Semua Bulan</option>` + sorted.map(m => `<option value="${m}">${fmtMonthLabel(m)}</option>`).join('');
      ordSel.value = sorted.includes(orderMonthFilter) || orderMonthFilter === 'all' ? orderMonthFilter : 'all';

      const expSel = document.getElementById('expense-month-filter');
      expSel.innerHTML = `<option value="all">Semua Bulan</option>` + sorted.map(m => `<option value="${m}">${fmtMonthLabel(m)}</option>`).join('');
      expSel.value = sorted.includes(expenseMonthFilter) || expenseMonthFilter === 'all' ? expenseMonthFilter : 'all';
    }

    function getMetrics(month) {
      const match = d => month === 'all' || (d && d.startsWith(month));
      const orders = state.orders.filter(o => match(o.tanggal));
      const expenses = state.expenses.filter(e => match(e.tanggal));
      const services = state.services.filter(s => match(s.tanggal));

      const totalOrder = orders.reduce((a, o) => a + orderTotal(o), 0);
      const totalBruto = orders.reduce((a, o) => a + (Number(o.bruto) || 0), 0);
      const totalPotongan = orders.reduce((a, o) => a + (Number(o.potongan) || 0), 0);
      const totalExp = expenses.reduce((a, e) => a + (Number(e.jumlah) || 0), 0);
      const totalSrv = services.reduce((a, s) => a + (Number(s.biaya) || 0), 0);
      const net = totalOrder - totalExp - totalSrv;
      const totalKm = orders.reduce((a, o) => a + (Number(o.km) || 0), 0);
      const activeDays = new Set(orders.map(o => o.tanggal).filter(Boolean)).size;
      const avgPerKm = totalKm > 0 ? totalOrder / totalKm : 0;
      const netPerKm = totalKm > 0 ? net / totalKm : 0;
      const marginPct = totalOrder > 0 ? Math.round((net / totalOrder) * 100) : 0;

      return { orders, expenses, services, totalOrder, totalBruto, totalPotongan, totalExp, totalSrv, net, totalKm, activeDays, avgPerKm, netPerKm, marginPct };
    }

// =========================================================================
    // EXPORT / BACKUP
    // =========================================================================
    function downloadFile(filename, content, mime) {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
    }

    function exportCSV() {
      const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [
        'Tipe,Tanggal,Platform/Kategori,Layanan/Detail,KM/Odometer,Bruto/Biaya,Potongan,Tip,Bersih/Total,Metode,Catatan'
      ];
      state.orders.forEach(o => {
        lines.push(['Order', o.tanggal, o.platform, o.layanan, o.km, o.bruto, o.potongan, o.tip, orderTotal(o), o.metode, o.catatan].map(esc).join(','));
      });
      state.expenses.forEach(e => {
        lines.push(['Pengeluaran', e.tanggal, e.kategori, e.keterangan, e.odometer, e.jumlah, 0, 0, e.jumlah, e.metode, e.catatan].map(esc).join(','));
      });
      state.services.forEach(s => {
        lines.push(['Servis', s.tanggal, s.jenis, s.detail + (s.bengkel ? ' (' + s.bengkel + ')' : ''), s.odometer, s.biaya, 0, 0, s.biaya, '', s.servisBerikutnya].map(esc).join(','));
      });
      downloadFile('DriveKas_Rekap_Keuangan.csv', '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8;');
      showToast('CSV berhasil diunduh');
    }
