/* ============================================================
   Neo City Command Center — script.js
   动态时间 · 数字滚动 · 假数据刷新 · 图表动画 · 警报切换
   ============================================================ */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  initClock();
  initNavbar();
  initReveal();
  initCounters();
  initBars('energyBars', 14, 'energy');
  initBars('airSpark', 16, 'air');
  initGauges();
  initAiChart();
  initAlerts();
  initDistricts();
  initParticles();
  startLiveRefresh();
});

/* ---------- 1. 动态时间显示 ---------- */
function initClock() {
  const pad = (n) => String(n).padStart(2, '0');
  const navClock = document.getElementById('navClock');
  const footClock = document.getElementById('footerClock');
  const tick = () => {
    const d = new Date();
    const t = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    if (navClock) navClock.textContent = t;
    if (footClock) {
      const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      footClock.textContent = `${dateStr} ${t}`;
    }
  };
  tick();
  setInterval(tick, 1000);
}

/* ---------- 2. 导航栏 ---------- */
function initNavbar() {
  const navbar = document.getElementById('navbar');
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');

  window.addEventListener('scroll', () => {
    navbar.classList.toggle('is-scrolled', window.scrollY > 30);
  }, { passive: true });

  toggle.addEventListener('click', () => {
    links.classList.toggle('is-open');
    toggle.classList.toggle('is-open');
  });
  links.querySelectorAll('a').forEach((a) =>
    a.addEventListener('click', () => {
      links.classList.remove('is-open');
      toggle.classList.remove('is-open');
    })
  );
}

/* ---------- 3. 滚动揭示动画 ---------- */
function initReveal() {
  const els = document.querySelectorAll('.reveal');
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  els.forEach((el) => io.observe(el));
}

/* ---------- 4. 数字滚动效果 ---------- */
function animateValue(el) {
  const target = parseFloat(el.dataset.count);
  const decimals = parseInt(el.dataset.decimals || '0', 10);
  const suffix = el.dataset.suffix || '';
  const duration = 1600;
  const start = performance.now();

  const format = (v) => {
    let s;
    if (decimals > 0) s = v.toFixed(decimals);
    else s = Math.round(v).toLocaleString('en-US');
    return s + suffix;
  };
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  function step(now) {
    const p = Math.min((now - start) / duration, 1);
    el.textContent = format(target * ease(p));
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = format(target);
  }
  requestAnimationFrame(step);
}

function initCounters() {
  const nums = document.querySelectorAll('[data-count]');
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          animateValue(e.target);
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.5 }
  );
  nums.forEach((n) => io.observe(n));
}

/* ---------- 5. 柱状图 / sparkline ---------- */
const barStore = {};
function initBars(id, count, key) {
  const wrap = document.getElementById(id);
  if (!wrap) return;
  const frag = document.createDocumentFragment();
  const heights = [];
  for (let i = 0; i < count; i++) {
    const span = document.createElement('span');
    const h = key === 'air' ? rand(25, 70) : rand(35, 100);
    heights.push(h);
    span.style.height = '6px';
    frag.appendChild(span);
  }
  wrap.appendChild(frag);
  barStore[key] = { wrap, heights };
  // animate in once visible
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        paintBars(key);
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.4 });
  io.observe(wrap);
}
function paintBars(key) {
  const store = barStore[key];
  if (!store) return;
  [...store.wrap.children].forEach((span, i) => {
    span.style.height = store.heights[i] + '%';
  });
}
function refreshBars(key) {
  const store = barStore[key];
  if (!store) return;
  store.heights = store.heights.map(() => (key === 'air' ? rand(25, 70) : rand(35, 100)));
  paintBars(key);
}

/* ---------- 6. 环形仪表盘 ---------- */
const CIRC = 2 * Math.PI * 50; // r = 50
const gaugeRefs = [];
function setGauge(id, percent) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.strokeDashoffset = CIRC * (1 - percent / 100);
}
function initGauges() {
  gaugeRefs.push(
    { id: 'trafficGauge', pct: 34 },
    { id: 'safetyGauge', pct: 96 },
    { id: 'confGauge', pct: 94 }
  );
  const targets = document.querySelectorAll('.gauge, .conf-ring, .safety__ring');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        gaugeRefs.forEach((g) => setGauge(g.id, g.pct));
        io.disconnect();
      }
    });
  }, { threshold: 0.3 });
  if (targets.length) io.observe(targets[0]);
}

/* ---------- 7. AI 折线图 ---------- */
const W = 600, H = 240;
function buildPath(values, max) {
  const stepX = W / (values.length - 1);
  return values.map((v, i) => {
    const x = i * stepX;
    const y = H - (v / max) * (H - 20) - 10;
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}
function initAiChart() {
  const grid = document.getElementById('chartGrid');
  if (grid) {
    let g = '';
    for (let i = 1; i < 5; i++) {
      const y = (H / 5) * i;
      g += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"></line>`;
    }
    grid.innerHTML = g;
  }
  drawChart();
  const svg = document.getElementById('aiChart');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        document.getElementById('chartLine').classList.add('is-in');
        document.getElementById('chartLineAlt').classList.add('is-in');
        document.getElementById('chartArea').classList.add('is-in');
        io.disconnect();
      }
    });
  }, { threshold: 0.3 });
  if (svg) io.observe(svg);
}
function drawChart() {
  const predicted = [];
  const actual = [];
  for (let i = 0; i < 12; i++) {
    const base = 50 + Math.sin(i / 1.8) * 25 + rand(-6, 6);
    predicted.push(clamp(base, 10, 95));
    actual.push(clamp(base + rand(-10, 8), 10, 95));
  }
  const max = 100;
  const line = buildPath(predicted, max);
  const area = `${line} L${W},${H} L0,${H} Z`;
  document.getElementById('chartLine').setAttribute('d', line);
  document.getElementById('chartArea').setAttribute('d', area);
  document.getElementById('chartLineAlt').setAttribute('d', buildPath(actual, max));
}

/* ---------- 8. 系统警报列表 ---------- */
const ALERT_POOL = [
  { lv: 'critical', icon: '!', title: '中央变电站 #07 负载逼近阈值', zone: '能源网格 · 北区' },
  { lv: 'warning', icon: '⚠', title: '环城高架 G2 段车流密度上升', zone: '交通中枢 · 东环' },
  { lv: 'info', icon: 'i', title: 'AI 引擎完成第 4 次模型自更新', zone: '神经核心 · 中央' },
  { lv: 'warning', icon: '⚠', title: '滨海风电场风速波动，发电下降 6%', zone: '能源网格 · 滨海' },
  { lv: 'info', icon: 'i', title: '无人机巡检编队完成夜间任务', zone: '安防网络 · 全域' },
  { lv: 'critical', icon: '!', title: '地下管廊 B3 温度异常报警', zone: '基础设施 · 西区' },
  { lv: 'info', icon: 'i', title: '空气净化塔群进入高效运行模式', zone: '环境系统 · 南区' },
  { lv: 'warning', icon: '⚠', title: '智慧停车场可用车位低于 12%', zone: '交通中枢 · 商业区' },
  { lv: 'info', icon: 'i', title: '城市数据中台同步延迟恢复正常', zone: '数据平台 · 中央' },
  { lv: 'critical', icon: '!', title: '安防摄像头集群 #14 失联自愈中', zone: '安防网络 · 东区' },
];
const TAG_TEXT = { critical: '紧急', warning: '警告', info: '信息' };
let alertFilter = 'all';
let alertData = [];

function seedAlerts() {
  const now = Date.now();
  alertData = ALERT_POOL.map((a, i) => ({
    ...a,
    time: new Date(now - i * rand(60, 600) * 1000),
  }));
}
function timeAgo(date) {
  const s = Math.floor((Date.now() - date.getTime()) / 1000);
  if (s < 60) return `${s} 秒前`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} 分钟前`;
  return `${Math.floor(m / 60)} 小时前`;
}
function renderAlerts() {
  const list = document.getElementById('alertList');
  const count = document.getElementById('alertCount');
  if (!list) return;
  const items = alertData.filter((a) => alertFilter === 'all' || a.lv === alertFilter);
  list.innerHTML = items.map((a) => `
    <li class="alert-item lv-${a.lv}">
      <span class="alert-item__ico">${a.icon}</span>
      <div class="alert-item__body">
        <div class="alert-item__title">${a.title}</div>
        <div class="alert-item__meta">${a.zone}</div>
      </div>
      <span class="alert-item__tag">${TAG_TEXT[a.lv]}</span>
      <span class="alert-item__time">${timeAgo(a.time)}</span>
    </li>`).join('');
  if (count) count.textContent = `共 ${items.length} 条事件 · 实时更新`;
}
function initAlerts() {
  seedAlerts();
  renderAlerts();
  const tabs = document.getElementById('alertTabs');
  tabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.alert-tab');
    if (!btn) return;
    tabs.querySelectorAll('.alert-tab').forEach((t) => t.classList.remove('is-active'));
    btn.classList.add('is-active');
    alertFilter = btn.dataset.filter;
    renderAlerts();
  });
  // refresh relative times
  setInterval(renderAlerts, 15000);
}
function pushRandomAlert() {
  const template = ALERT_POOL[rand(0, ALERT_POOL.length - 1)];
  alertData.unshift({ ...template, time: new Date() });
  if (alertData.length > 12) alertData.pop();
  renderAlerts();
}

/* ---------- 9. 城市区域状态 ---------- */
const DISTRICTS = [
  { name: '中央 CBD', code: 'CENTRAL' },
  { name: '滨海科技园', code: 'HARBOR' },
  { name: '北部能源区', code: 'NORTH' },
  { name: '东部生态城', code: 'EAST' },
  { name: '南部物流港', code: 'SOUTH' },
  { name: '西部智造谷', code: 'WEST' },
];
function districtStatus(load) {
  if (load > 80) return { cls: 'st-alert', text: '高负荷' };
  if (load > 55) return { cls: 'st-busy', text: '繁忙' };
  return { cls: 'st-normal', text: '正常' };
}
function renderDistricts() {
  const grid = document.getElementById('districtGrid');
  if (!grid) return;
  grid.innerHTML = DISTRICTS.map((d, i) => {
    const energy = rand(40, 95);
    const traffic = rand(20, 90);
    const safety = rand(70, 99);
    const st = districtStatus(Math.max(energy, traffic));
    return `
    <article class="glass district-card reveal is-in" style="transition-delay:${i * 40}ms">
      <div class="district-card__head">
        <div>
          <div class="district-card__name">${d.name}</div>
          <small style="color:var(--ink-faint);font-size:11px;letter-spacing:1px">${d.code}</small>
        </div>
        <span class="district-card__status ${st.cls}">${st.text}</span>
      </div>
      <div class="district-card__rows">
        ${row('能源负载', energy, 'fill--purple')}
        ${row('交通流量', traffic, 'fill--cyan')}
        ${row('安全指数', safety, 'fill--green')}
      </div>
    </article>`;
  }).join('');
  // trigger bar fills
  requestAnimationFrame(() => {
    grid.querySelectorAll('.d-bar__fill').forEach((f) => {
      f.style.width = f.dataset.w + '%';
    });
  });
}
function row(label, val, fill) {
  return `
    <div class="d-row">
      <div class="d-row__top"><span>${label}</span><b>${val}%</b></div>
      <div class="d-bar"><div class="d-bar__fill ${fill}" data-w="${val}"></div></div>
    </div>`;
}
function initDistricts() {
  renderDistricts();
}

/* ---------- 10. 背景粒子 ---------- */
function initParticles() {
  const canvas = document.getElementById('particles');
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  let particles = [];
  let w, h;

  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
    const count = Math.min(70, Math.floor((w * h) / 24000));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 1.8 + 0.6,
    }));
  }
  resize();
  window.addEventListener('resize', resize);

  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(120,160,255,0.55)';
      ctx.fill();
      // link nearby
      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dx = p.x - q.x, dy = p.y - q.y;
        const dist = dx * dx + dy * dy;
        if (dist < 14000) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(99,102,241,${0.12 * (1 - dist / 14000)})`;
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(draw);
  }
  draw();
}

/* ---------- 11. 实时假数据刷新 ---------- */
function startLiveRefresh() {
  // 数字微抖动 — overview & metrics
  setInterval(() => {
    document.querySelectorAll('[data-count]').forEach((el) => {
      if (el.dataset.static === '1') return;
      const base = parseFloat(el.dataset.count);
      if (isNaN(base)) return;
      const decimals = parseInt(el.dataset.decimals || '0', 10);
      const suffix = el.dataset.suffix || '';
      const jitter = base * (rand(-15, 15) / 1000); // ±1.5%
      let v = base + jitter;
      let s = decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString('en-US');
      el.textContent = s + suffix;
    });
  }, 3000);

  // 仪表盘 + 图表刷新
  setInterval(() => {
    gaugeRefs.forEach((g) => {
      g.pct = clamp(g.pct + rand(-4, 4), 20, 99);
      setGauge(g.id, g.pct);
      const valEl = document.getElementById(g.id.replace('Gauge', 'Val'));
      if (valEl) {
        const suffix = valEl.dataset.suffix || '';
        valEl.textContent = Math.round(g.pct) + suffix;
      }
    });
    drawChart();
    refreshBars('energy');
    refreshBars('air');
  }, 5000);

  // 区域状态刷新
  setInterval(renderDistricts, 8000);

  // 随机新增警报
  setInterval(() => {
    if (Math.random() > 0.4) pushRandomAlert();
  }, 7000);
}

/* ---------- utils ---------- */
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
