/* ============================================================
   SiryuzerioN · Portofolio v2
   Interaksi: spotlight kursor, progress, tema, typing, counter,
   reveal, tilt, filter, terminal, heatmap aktivitas, konami.
   ============================================================ */

(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const USER = 'EruZerion';

  /* ---------- 1. Spotlight mengikuti kursor ---------- */
  const spotlight = $('#spotlight');
  if (spotlight && !reduceMotion) {
    window.addEventListener('mousemove', (e) => {
      spotlight.style.opacity = '1';
      spotlight.style.left = e.clientX + 'px';
      spotlight.style.top = e.clientY + 'px';
    });
    document.addEventListener('mouseleave', () => (spotlight.style.opacity = '0'));
  }

  /* ---------- 2. Progress scroll ---------- */
  const progress = $('#scrollProgress');
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
    if (progress) progress.style.width = pct + '%';
    highlightNav();
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- 3. Tema terang/gelap ---------- */
  const themeToggle = $('#themeToggle');
  const savedTheme = localStorage.getItem('siryuz-theme');
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;
  themeToggle?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('siryuz-theme', next);
    themeToggle.textContent = next === 'light' ? '☀' : '◐';
  });

  /* ---------- 4. Typing effect ---------- */
  const phrases = ['Web Developer', 'Bot Builder', 'Sistem Informasi', 'Gaming Content Creator'];
  const typing = $('#typing');
  if (typing) {
    if (reduceMotion) typing.textContent = phrases[0];
    else {
      let phrase = 0, char = 0, deleting = false;
      (function tick() {
        const text = phrases[phrase];
        typing.textContent = text.slice(0, char);
        if (!deleting && char < text.length) char++;
        else if (!deleting) { deleting = true; setTimeout(tick, 1500); return; }
        else if (char > 0) char--;
        else { deleting = false; phrase = (phrase + 1) % phrases.length; }
        setTimeout(tick, deleting ? 35 : 85);
      })();
    }
  }

  /* ---------- 5. Counter angka ---------- */
  function animateCounter(el, target) {
    const dur = 1200;
    const start = performance.now();
    (function step(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased).toLocaleString('id-ID');
      if (t < 1) requestAnimationFrame(step);
    })(start);
  }

  /* ---------- 6. Statistik langsung dari GitHub ---------- */
  async function loadStats() {
    try {
      const [profile, repos] = await Promise.all([
        fetch(`https://api.github.com/users/${USER}`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
        fetch(`https://api.github.com/users/${USER}/repos?per_page=100`).then((r) => (r.ok ? r.json() : [])),
      ]);
      const stars = Array.isArray(repos) ? repos.reduce((s, r) => s + (r.stargazers_count || 0), 0) : 0;
      const values = { repos: profile.public_repos, stars, followers: profile.followers, following: profile.following };
      $$('.counter').forEach((el) => {
        const v = values[el.dataset.stat];
        if (typeof v === 'number') animateCounter(el, v);
      });
    } catch (err) {
      $$('.counter').forEach((el) => (el.textContent = '–'));
    }
  }
  loadStats();

  /* ---------- 7. Reveal saat scroll ---------- */
  const revealTargets = $$('.reveal, .bar');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.15 });
    revealTargets.forEach((el) => io.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('in'));
  }

  /* ---------- 8. Tilt + shine pada kartu proyek ---------- */
  if (!reduceMotion) {
    $$('.tilt').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        card.style.transform = `perspective(700px) rotateX(${(0.5 - py) * 6}deg) rotateY(${(px - 0.5) * 8}deg) translateY(-3px)`;
        card.style.setProperty('--mx', px * 100 + '%');
        card.style.setProperty('--my', py * 100 + '%');
      });
      card.addEventListener('mouseleave', () => (card.style.transform = ''));
    });
  }

  /* ---------- 9. Filter proyek ---------- */
  const filter = $('#filter');
  const grid = $('#projectGrid');
  filter?.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    $$('.filter-btn', filter).forEach((b) => b.classList.toggle('active', b === btn));
    const wanted = btn.dataset.filter;
    $$('.project', grid).forEach((card) => {
      const tags = (card.dataset.tags || '').split(/\s+/);
      card.classList.toggle('hide', wanted !== 'all' && !tags.includes(wanted));
    });
  });

  /* ---------- 10. Terminal interaktif ---------- */
  const termBody = $('#terminalBody');
  const termForm = $('#terminalForm');
  const termInput = $('#terminalInput');

  const commands = {
    help: () => ['Perintah: help, whoami, skills, projects, contact, clear', 'Coba juga: sudo, game, haxx'],
    whoami: () => ['Muhammad Arfan Jordan Nalole (EruZerion)', 'Mahasiswa Sistem Informasi · UBSI · Bekasi, Indonesia', 'Web developer · bot builder · content creator'],
    skills: () => ['PHP/Laravel · Python · JavaScript/Node', 'MySQL/SQLite · Tailwind · Blender · Premiere'],
    projects: () => ['NEXTEAM  - SPK pembentukan tim (TOPSIS)', 'ZENITH   - bot Discord + WhatsApp', 'CarRental - rental mobil + Midtrans', 'WEBQURBAN - laporan data qurban'],
    contact: () => ['GitHub   : https://github.com/EruZerion', 'YouTube  : @Arfan-Jordan_Nalole', 'Instagram: @_arfan.jordan_nalole_'],
    sudo: () => ['<span class="warn">akses ditolak: kamu bukan root, Oni-chan~ (≧▽≦)</span>'],
    game: () => ['Monster Hunter · Honkai: Star Rail · ZZZ · WuWa · PGR · Genshin', 'Hunt or be hunted 🐉'],
    haxx: () => ['<span class="ok">Haxxor Prometheus: hack the problem, ignite the knowledge.</span>'],
  };

  function printLine(html, cls = '') {
    const div = document.createElement('div');
    div.className = 'line ' + cls;
    div.innerHTML = html;
    termBody.appendChild(div);
    termBody.scrollTop = termBody.scrollHeight;
  }

  function runCommand(raw) {
    const cmd = raw.trim().toLowerCase();
    printLine(`<span class="cmd">➜ ${escapeHtml(raw.trim())}</span>`);
    if (!cmd) return;
    if (cmd === 'clear') { termBody.innerHTML = ''; return; }
    const fn = commands[cmd];
    if (fn) fn().forEach((line) => printLine(line));
    else printLine(`<span class="warn">perintah tidak dikenal: ${escapeHtml(cmd)}</span> - coba "help"`, '');
  }

  function escapeHtml(t) {
    return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  termForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    runCommand(termInput.value);
    termInput.value = '';
  });

  // sambutan awal (diketik pelan)
  if (termBody) {
    const welcome = [
      'Selamat datang di terminal SiryuzerioN.',
      'Ketik "help" untuk melihat perintah yang tersedia.',
    ];
    welcome.forEach((line, i) => setTimeout(() => printLine(line), reduceMotion ? 0 : 400 + i * 450));
  }

  /* ---------- 11. Heatmap aktivitas + daftar event ---------- */
  const heatmap = $('#heatmap');
  const eventList = $('#eventList');

  async function loadActivity() {
    if (!heatmap) return;
    try {
      const res = await fetch(`https://api.github.com/users/${USER}/events/public?per_page=100`);
      const events = res.ok ? await res.json() : [];
      const days = 20;
      const counts = {};
      const today = new Date();
      for (let i = 0; i < days; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        counts[d.toISOString().slice(0, 10)] = 0;
      }
      events.forEach((ev) => {
        const key = (ev.created_at || '').slice(0, 10);
        if (key in counts) counts[key] += 1;
      });
      const max = Math.max(1, ...Object.values(counts));
      heatmap.innerHTML = '';
      Object.keys(counts).reverse().forEach((key) => {
        const level = Math.ceil((counts[key] / max) * 4);
        const cell = document.createElement('div');
        cell.className = 'heat-cell';
        cell.dataset.level = String(level);
        cell.title = `${key}: ${counts[key]} event`;
        heatmap.appendChild(cell);
      });

      if (eventList) {
        eventList.innerHTML = '';
        events.slice(0, 6).forEach((ev) => {
          const li = document.createElement('li');
          const type = (ev.type || '').replace(/Event$/, '').replace(/([A-Z])/g, ' $1').trim();
          const repo = ev.repo?.name || '-';
          const when = new Date(ev.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
          li.innerHTML = `<span class="ev-type">${escapeHtml(type)}</span><span class="ev-repo">${escapeHtml(repo)}</span><span>${when}</span>`;
          eventList.appendChild(li);
        });
        if (!events.length) eventList.innerHTML = '<li>Belum ada event publik terbaru.</li>';
      }
    } catch (err) {
      heatmap.innerHTML = '<p class="muted">Aktivitas tidak tersedia saat ini.</p>';
    }
  }
  loadActivity();

  /* ---------- 12. Navigasi aktif ---------- */
  const sections = $$('main section[id]');
  const navLinks = $$('[data-nav]');
  function highlightNav() {
    let current = sections[0]?.id;
    sections.forEach((sec) => {
      if (window.scrollY >= sec.offsetTop - 140) current = sec.id;
    });
    navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
  }
  highlightNav();

  /* ---------- 13. Tombol salin ---------- */
  $('#copyBtn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      btn.textContent = 'Tersalin! ✓';
    } catch (err) {
      btn.textContent = 'Gagal menyalin';
    }
    setTimeout(() => (btn.textContent = 'Salin link GitHub ⧉'), 1800);
  });

  /* ---------- 14. Easter egg konami ---------- */
  const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let pos = 0;
  const toast = $('#konamiToast');
  window.addEventListener('keydown', (e) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    pos = key === code[pos] ? pos + 1 : (key === code[0] ? 1 : 0);
    if (pos === code.length) {
      pos = 0;
      document.body.classList.toggle('party');
      if (toast) {
        toast.textContent = document.body.classList.contains('party') ? '🎮 Party mode ON!' : 'Party mode OFF';
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2500);
      }
    }
  });

  /* ---------- 16. Menu dock mobile ---------- */
  const dockToggle = $('#dockToggle');
  const dockLinks = $('#dockLinks');
  if (dockToggle && dockLinks) {
    const closeMenu = () => {
      dockLinks.classList.remove('open');
      dockToggle.setAttribute('aria-expanded', 'false');
      dockToggle.textContent = '☰';
    };
    dockToggle.addEventListener('click', () => {
      const open = dockLinks.classList.toggle('open');
      dockToggle.setAttribute('aria-expanded', String(open));
      dockToggle.textContent = open ? '✕' : '☰';
    });
    dockLinks.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMenu));
  }

  /* ---------- 15. Tahun ---------- */
  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  onScroll();
})();
