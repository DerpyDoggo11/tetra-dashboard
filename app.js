// Tetra DRL dashboard — polls progress.json + videos.json, draws charts, machine telemetry, videos.
const C = { nord3:'#4c566a', frost:'#88c0d0', green:'#a3be8c', grid:'rgba(216,222,233,.08)', txt:'#d8dee9' };
Chart.defaults.color = C.txt;
Chart.defaults.borderColor = C.grid;

function mkChart(id, color) {
  return new Chart(document.getElementById(id), {
    type: 'line',
    data: { datasets: [{ data: [], borderColor: color, backgroundColor: color + '22',
                         borderWidth: 2, pointRadius: 0, tension: .25, fill: true }] },
    options: { animation: false, responsive: true, maintainAspectRatio: false,
      scales: { x: { type: 'linear', ticks: { maxTicksLimit: 6,
                     callback: v => v >= 1e6 ? (v/1e6)+'M' : v >= 1e3 ? (v/1e3)+'k' : v } },
                y: { grid: { color: C.grid } } },
      plugins: { legend: { display: false } } } });
}
const rewardChart = mkChart('rewardChart', C.frost);
const progressChart = mkChart('progressChart', C.green);

const stat = (k, v) => `<div><span class="k">${k}</span><b>${v}</b></div>`;
const fmt = n => n == null ? '—' : n >= 1e6 ? (n/1e6).toFixed(2)+'M' : n >= 1e3 ? (n/1e3).toFixed(0)+'k' : n;
const bar = (cls, pct, label) =>
  `<div class="meter"><div class="lab"><span>${cls.toUpperCase()}</span><span>${label}</span></div>
   <div class="bar"><span class="${cls}" style="width:${Math.max(0,Math.min(100,pct))}%"></span></div></div>`;

function renderMachine(m) {
  const host = document.getElementById('host');
  const box = document.getElementById('machine');
  if (!m) { box.textContent = 'no machine data yet'; return; }
  host.textContent = m.host ? '· ' + m.host : '';
  let html = '';
  (m.gpus || []).forEach(g => {
    const memPct = g.mem_total ? 100 * g.mem_used / g.mem_total : 0;
    const powPct = g.power_max ? 100 * g.power / g.power_max : 0;
    html += `<div class="gpu">
      <div class="top"><b>GPU${g.i} ${g.name || ''}</b><span>${g.temp ?? '—'}°C · ${g.power ?? '—'}/${g.power_max ?? '—'} W</span></div>
      <div class="meters">
        ${bar('util', g.util ?? 0, (g.util ?? '—') + '%')}
        ${bar('mem', memPct, `${g.mem_used ?? '—'}/${g.mem_total ?? '—'} MiB`)}
        ${bar('temp', (g.temp ?? 0) / 95 * 100, (g.temp ?? '—') + '°C')}
        ${bar('pow', powPct, (powPct ? powPct.toFixed(0) : '—') + '%')}
      </div></div>`;
  });
  const cpu = m.cpu || {}, ram = m.ram || {}, tr = m.train || {};
  html += `<div class="sysrow">
    ${stat('CPU', (cpu.pct != null ? cpu.pct + '%' : '—') + (cpu.cores ? ' /' + cpu.cores + 'c' : ''))}
    ${stat('load', cpu.load1 ?? '—')}
    ${stat('RAM', ram.total_gb ? `${ram.used_gb}/${ram.total_gb} GB` : '—')}
    ${stat('uptime', m.uptime_h != null ? m.uptime_h + ' h' : '—')}
    ${stat('steps/min', fmt(tr.steps_per_min))}
    ${stat('env steps', fmt(tr.steps))}
  </div>`;
  box.innerHTML = html;
}

let currentVids = '';
async function refresh() {
  try {
    const p = await (await fetch('progress.json?' + Date.now())).json();
    document.getElementById('live').classList.add('on');
    const L = p.latest || {};
    const tgt = p.target ? '[' + p.target.map(x => (+x).toFixed(2)).join(', ') + ']' : '—';
    document.getElementById('stats').innerHTML =
      stat('step', fmt(L.steps)) + stat('reward', L.reward != null ? L.reward.toFixed(1) : '—') +
      stat('closed (m)', L.progress_m != null ? L.progress_m.toFixed(3) : '—') +
      stat('minutes', L.minutes != null ? L.minutes.toFixed(0) : '—') +
      stat('nodes', p.nodes ?? '—') + stat('target', tgt);
    const H = p.history || [];
    rewardChart.data.datasets[0].data = H.map(r => ({ x: r.steps, y: r.reward }));
    progressChart.data.datasets[0].data = H.map(r => ({ x: r.steps, y: r.progress_m }));
    rewardChart.update(); progressChart.update();
    renderMachine(p.machine);
    document.getElementById('updated').textContent = 'updated ' + (p.updated || '');
  } catch (e) { document.getElementById('live').classList.remove('on'); }

  try {
    const vids = await (await fetch('videos.json?' + Date.now())).json();
    const key = vids.join('|');
    if (key !== currentVids && vids.length) {
      currentVids = key;
      const main = document.getElementById('video');
      if (main.getAttribute('data-src') !== vids[0]) { main.src = vids[0] + '?' + Date.now(); main.setAttribute('data-src', vids[0]); }
      const strip = document.getElementById('thumbs'); strip.innerHTML = '';
      vids.forEach((v, i) => {
        const t = document.createElement('video');
        t.src = v; t.muted = true; t.loop = true; t.autoplay = true; t.playsInline = true;
        if (i === 0) t.classList.add('sel');
        t.onclick = () => { main.src = v + '?' + Date.now(); main.setAttribute('data-src', v);
          strip.querySelectorAll('video').forEach(x => x.classList.remove('sel')); t.classList.add('sel'); };
        strip.appendChild(t);
      });
    }
  } catch (e) {}
}
refresh();
setInterval(refresh, 15000);
