// DriveKas — Chart.js Visualizations (Tren Harian, Layanan, Pengeluaran)
function renderCharts(m) {
      if (typeof Chart === 'undefined') return;

      // 1. Daily Trend Chart
      const dayMap = {};
      m.orders.forEach(o => {
        if (!o.tanggal) return;
        dayMap[o.tanggal] = dayMap[o.tanggal] || { rev: 0, cost: 0 };
        dayMap[o.tanggal].rev += orderTotal(o);
      });
      m.expenses.forEach(e => {
        if (!e.tanggal) return;
        dayMap[e.tanggal] = dayMap[e.tanggal] || { rev: 0, cost: 0 };
        dayMap[e.tanggal].cost += Number(e.jumlah) || 0;
      });
      m.services.forEach(s => {
        if (!s.tanggal) return;
        dayMap[s.tanggal] = dayMap[s.tanggal] || { rev: 0, cost: 0 };
        dayMap[s.tanggal].cost += Number(s.biaya) || 0;
      });
      const days = Object.keys(dayMap).sort();
      const labels = days.map(d => selectedMonth === 'all' ? d.slice(5) : d.slice(8));
      const revData = days.map(d => dayMap[d].rev);
      const costData = days.map(d => dayMap[d].cost);
      const netData = days.map(d => dayMap[d].rev - dayMap[d].cost);

      document.getElementById('trend-subtitle').textContent = `${fmtMonthLabel(selectedMonth)} · ${days.length} tanggal aktif`;

      if (charts.daily) charts.daily.destroy();
      charts.daily = new Chart(document.getElementById('chart-daily'), {
        type: 'bar',
        data: {
          labels: labels.length ? labels : ['-'],
          datasets: [
            { label: 'Penerimaan', data: revData.length ? revData : [0], backgroundColor: '#0D254F', borderRadius: 6, maxBarThickness: 20 },
            { label: 'Pengeluaran + Servis', data: costData.length ? costData : [0], backgroundColor: '#F06A14', borderRadius: 6, maxBarThickness: 20 },
            { type: 'line', label: 'Bersih', data: netData.length ? netData : [0], borderColor: '#10B981', backgroundColor: '#10B981', borderWidth: 2.5, pointRadius: 3, tension: 0.35 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${fmtRp(ctx.raw)}` } }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: '#64748B', font: { size: 11 } } },
            y: {
              border: { display: false },
              grid: { color: '#F1F5F9' },
              ticks: {
                color: '#64748B',
                font: { size: 10 },
                callback: v => v === 0 ? '0' : (Math.abs(v) >= 1000000 ? (v / 1000000).toFixed(1) + 'jt' : (v / 1000).toFixed(0) + 'rb')
              }
            }
          }
        }
      });

      // 2. Service Doughnut Chart
      const svcTotals = SERVICE_LIST.map(name => ({
        name,
        count: m.orders.filter(o => o.layanan === name).length,
        total: m.orders.filter(o => o.layanan === name).reduce((a, o) => a + orderTotal(o), 0)
      })).filter(x => x.total > 0);
      const svcColors = ['#0D254F', '#F06A14', '#10B981', '#2563EB', '#F59E0B', '#64748B'];

      if (charts.services) charts.services.destroy();
      charts.services = new Chart(document.getElementById('chart-services'), {
        type: 'doughnut',
        data: {
          labels: svcTotals.length ? svcTotals.map(s => s.name) : ['Kosong'],
          datasets: [{
            data: svcTotals.length ? svcTotals.map(s => s.total) : [1],
            backgroundColor: svcTotals.length ? svcColors.slice(0, svcTotals.length) : ['#E2E8F0'],
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 }, color: '#334155' } },
            tooltip: { callbacks: { label: ctx => `${ctx.label}: ${fmtRp(ctx.raw)}` } }
          }
        }
      });

      document.getElementById('service-breakdown-list').innerHTML = svcTotals.map((s, idx) => `
        <div class="flex items-center justify-between py-1 border-b border-slate-50 last:border-0">
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full" style="background:${svcColors[idx % svcColors.length]}"></span>
            <span class="font-semibold text-navy-900">${escapeHtml(s.name)}</span>
            <span class="text-slate-400">(${s.count})</span>
          </div>
          <span class="font-bold text-navy-900">${fmtRp(s.total)}</span>
        </div>
      `).join('');

      // 3. Expense Horizontal Bar Chart
      const expTotals = EXPENSE_CATS.map(cat => ({
        cat,
        total: m.expenses.filter(e => e.kategori === cat).reduce((a, e) => a + (Number(e.jumlah) || 0), 0)
      })).filter(x => x.total > 0).sort((a, b) => b.total - a.total);

      if (charts.expenses) charts.expenses.destroy();
      charts.expenses = new Chart(document.getElementById('chart-expenses'), {
        type: 'bar',
        data: {
          labels: expTotals.length ? expTotals.map(e => e.cat.length > 18 ? e.cat.slice(0, 18) + '…' : e.cat) : ['Kosong'],
          datasets: [{
            data: expTotals.length ? expTotals.map(e => e.total) : [0],
            backgroundColor: '#F06A14',
            borderRadius: 6,
            maxBarThickness: 22
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: ctx => fmtRp(ctx.raw) } }
          },
          scales: {
            x: {
              grid: { color: '#F1F5F9' },
              border: { display: false },
              ticks: {
                color: '#64748B',
                font: { size: 10 },
                callback: v => v === 0 ? '0' : (v >= 1000000 ? (v / 1000000).toFixed(1) + 'jt' : (v / 1000).toFixed(0) + 'rb')
              }
            },
            y: { grid: { display: false }, ticks: { color: '#334155', font: { size: 11 } } }
          }
        }
      });

      document.getElementById('expense-breakdown-list').innerHTML = expTotals.map(e => `
        <div class="flex items-center justify-between py-1 border-b border-slate-50 last:border-0">
          <span class="font-semibold text-navy-900">${escapeHtml(e.cat)}</span>
          <span class="font-bold text-brand-600">${fmtRp(e.total)}</span>
        </div>
      `).join('');
    }
