/* ============================================================
   SiryuzerioN · Portofolio
   Interaksi ringan: typing, menu mobile, filter proyek,
   reveal saat scroll, dan statistik langsung dari GitHub API.
   ============================================================ */

(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Efek mengetik di hero ---------- */
  const phrases = [
    'Web Developer',
    'Bot Builder',
    'Sistem Informasi',
    'Gaming Content Creator',
  ];
  const typing = document.getElementById('typing');

  if (typing) {
    if (reduceMotion) {
      typing.textContent = phrases[0];
    } else {
      let phrase = 0, char = 0, deleting = false;
      (function tick() {
        const text = phrases[phrase];
        typing.textContent = text.slice(0, char);
        if (!deleting && char < text.length) {
          char++;
        } else if (!deleting) {
          deleting = true;
          setTimeout(tick, 1400);
          return;
        } else if (char > 0) {
          char--;
        } else {
          deleting = false;
          phrase = (phrase + 1) % phrases.length;
        }
        setTimeout(tick, deleting ? 40 : 90);
      })();
    }
  }

  /* ---------- 2. Menu mobile ---------- */
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    links.addEventListener('click', (e) => {
      if (e.target.matches('a')) links.classList.remove('open');
    });
  }

  /* ---------- 3. Filter proyek ---------- */
  const filter = document.getElementById('filter');
  const grid = document.getElementById('projectGrid');
  if (filter && grid) {
    filter.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-btn');
      if (!btn) return;
      filter.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
      const wanted = btn.dataset.filter;
      grid.querySelectorAll('.project').forEach((card) => {
        const tags = (card.dataset.tags || '').split(/\s+/);
        const show = wanted === 'all' || tags.includes(wanted);
        card.classList.toggle('hide', !show);
      });
    });
  }

  /* ---------- 4. Reveal saat scroll ---------- */
  const targets = document.querySelectorAll('.section .card, .skill-card, .project, .timeline li, .section-title');
  if ('IntersectionObserver' in window && !reduceMotion) {
    targets.forEach((el) => el.classList.add('reveal'));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    targets.forEach((el) => io.observe(el));
  }

  /* ---------- 5. Statistik langsung dari GitHub ---------- */
  const live = document.getElementById('liveStats');
  const note = document.getElementById('liveNote');

  async function loadStats() {
    if (!live) return;
    const user = live.dataset.user || 'EruZerion';
    const set = (key, value) => {
      const el = live.querySelector(`[data-stat="${key}"]`);
      if (el) el.textContent = value;
    };
    try {
      const [profile, repos] = await Promise.all([
        fetch(`https://api.github.com/users/${user}`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
        fetch(`https://api.github.com/users/${user}/repos?per_page=100`).then((r) => (r.ok ? r.json() : [])),
      ]);
      const stars = Array.isArray(repos) ? repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0) : 0;
      set('repos', profile.public_repos ?? '–');
      set('stars', stars);
      set('followers', profile.followers ?? '–');
      set('following', profile.following ?? '–');
      if (note) note.textContent = 'Angka diperbarui langsung dari GitHub API.';
    } catch (err) {
      if (note) note.textContent = 'Statistik live sedang tidak tersedia (batas API).';
    }
  }
  loadStats();

  /* ---------- 6. Tahun footer ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
