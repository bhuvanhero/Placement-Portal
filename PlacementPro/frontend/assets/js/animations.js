/* ============================================================
   PlacementPro — Animations JS
   Particle engine, mouse glow, tilt cards, parallax
   ============================================================ */

// [MOUSE TRAILS DECOMMISSIONED FOR MINIMALIST AESTHETIC]

// ─── AMBIENT BREATHING BACKGROUND ───────────────────────────
class BreathingBackground {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.numParticles = 60;
    this.time = 0;

    this.resize();
    this.init();
    
    window.addEventListener('resize', () => this.resize());
    this.animate();
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  init() {
    for (let i = 0; i < this.numParticles; i++) {
        this.particles.push({
            x: Math.random() * this.canvas.width,
            y: Math.random() * this.canvas.height,
            size: Math.random() * 3 + 1,
            speedX: (Math.random() - 0.5) * 0.2,
            speedY: (Math.random() - 0.5) * 0.2,
            opacityOffset: Math.random() * Math.PI * 2,
            color: i % 2 === 0 ? '#8b5cf6' : '#2563eb'
        });
    }
  }

  animate() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.time += 0.01;

    this.particles.forEach(p => {
        p.x += p.speedX;
        p.y += p.speedY;

        // Wrap around
        if (p.x < 0) p.x = this.canvas.width;
        if (p.x > this.canvas.width) p.x = 0;
        if (p.y < 0) p.y = this.canvas.height;
        if (p.y > this.canvas.height) p.y = 0;

        // Breathing effect (opacity oscillation)
        const breathe = (Math.sin(this.time + p.opacityOffset) + 1) / 2;
        const currentOpacity = breathe * 0.15; // Subtle
        const currentSize = p.size * (0.8 + breathe * 0.4);

        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, currentSize, 0, Math.PI * 2);
        this.ctx.fillStyle = p.color;
        this.ctx.globalAlpha = currentOpacity;
        this.ctx.fill();
    });

    this.ctx.globalAlpha = 1.0;
    requestAnimationFrame(() => this.animate());
  }
}

// ─── ATLAS KINETIC INTRO ──────────────────────────────────────
class AtlasIntro {
  static init() {
    const heroWords = document.querySelectorAll('.hero-title-word');
    const heroSubtitle = document.querySelector('.hero-subtitle');
    const heroActions = document.querySelector('.hero-actions');
    const ticker = document.querySelector('.promo-ticker-wrapper');

    // Reset items
    [...heroWords, heroSubtitle, heroActions, ticker].forEach(el => {
      if (!el) return;
      el.style.opacity = '0';
      el.style.transform = 'translateY(40px) skewY(5deg)';
    });

    // Sequence start
    setTimeout(() => {
      heroWords.forEach((word, i) => {
        setTimeout(() => {
          word.style.transition = 'all 1.2s cubic-bezier(0.19, 1, 0.22, 1)';
          word.style.opacity = '1';
          word.style.transform = 'translateY(0) skewY(0deg)';
        }, i * 150);
      });

      setTimeout(() => {
        if (heroSubtitle) {
          heroSubtitle.style.transition = 'all 1.2s cubic-bezier(0.19, 1, 0.22, 1)';
          heroSubtitle.style.opacity = '1';
          heroSubtitle.style.transform = 'translateY(0)';
        }
      }, 600);

      setTimeout(() => {
        if (heroActions) {
          heroActions.style.transition = 'all 1s cubic-bezier(0.19, 1, 0.22, 1)';
          heroActions.style.opacity = '1';
          heroActions.style.transform = 'translateY(0)';
        }
      }, 900);

      setTimeout(() => {
        if (ticker) {
          ticker.style.transition = 'all 1.5s cubic-bezier(0.19, 1, 0.22, 1)';
          ticker.style.opacity = '1';
          ticker.style.transform = 'translateY(0) scale(1)';
        }
      }, 1200);
    }, 300);
  }
}

// ─── MOUSE GLOW FOLLOWER ──────────────────────────────────────
class MouseGlow {
  constructor() {
    this.el = document.querySelector('.mouse-glow');
    if (!this.el) { this.create(); }
    this.x = 0; this.y = 0;
    this.tx = 0; this.ty = 0;
    window.addEventListener('mousemove', (e) => { this.tx = e.clientX; this.ty = e.clientY; });
    this.animate();
  }
  create() {
    this.el = document.createElement('div');
    this.el.className = 'mouse-glow';
    document.body.appendChild(this.el);
  }
  animate() {
    this.x += (this.tx - this.x) * 0.08;
    this.y += (this.ty - this.y) * 0.08;
    this.el.style.left = this.x + 'px';
    this.el.style.top  = this.y + 'px';
    requestAnimationFrame(() => this.animate());
  }
}

// ─── 3D TILT EFFECT ───────────────────────────────────────────
function initTiltCards() {
  document.querySelectorAll('.tilt-card').forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rx = (e.clientY - cy) / (rect.height / 2) * -8;
      const ry = (e.clientX - cx) / (rect.width / 2) * 8;
      card.style.transform = `perspective(800px) rotateX(${rx}deg) rotateY(${ry}deg) scale(1.02)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = 'perspective(800px) rotateX(0) rotateY(0) scale(1)';
    });
  });
}

// ─── TYPEWRITER EFFECT ────────────────────────────────────────
function typeWriter(el, texts, speed = 80) {
  let textIdx = 0, charIdx = 0, deleting = false;

  function tick() {
    const current = texts[textIdx];
    if (!deleting) {
      el.textContent = current.slice(0, ++charIdx);
      if (charIdx === current.length) { deleting = true; setTimeout(tick, 2000); return; }
    } else {
      el.textContent = current.slice(0, --charIdx);
      if (charIdx === 0) { deleting = false; textIdx = (textIdx + 1) % texts.length; }
    }
    setTimeout(tick, deleting ? speed / 2 : speed);
  }
  tick();
}

// ─── HERO WORD ANIMATION ──────────────────────────────────────
function animateHeroWords() {
  const words = document.querySelectorAll('.hero-title-word');
  words.forEach((w, i) => {
    setTimeout(() => w.classList.add('visible'), 100 + i * 120);
  });
}

// ─── PARALLAX SCROLL ──────────────────────────────────────────
function initParallax() {
  const layers = document.querySelectorAll('[data-parallax]');
  window.addEventListener('scroll', () => {
    const scrolled = window.scrollY;
    layers.forEach(el => {
      const speed = parseFloat(el.dataset.parallax) || 0.3;
      el.style.transform = `translateY(${scrolled * speed}px)`;
    });
  });
}

// ─── COUNTER ANIMATION ────────────────────────────────────────
function initCounters() {
  const counters = document.querySelectorAll('[data-count]');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const target = parseInt(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      let start = 0;
      const duration = 1500;
      const t0 = performance.now();
      function step(now) {
        const progress = Math.min((now - t0) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.floor(eased * target).toLocaleString('en-IN') + suffix;
        if (progress < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
      observer.unobserve(el);
    });
  }, { threshold: 0.5 });
  counters.forEach(c => observer.observe(c));
}

// ─── CHART HELPERS (Chart.js) ─────────────────────────────────
const ChartDefaults = {
  defaults: {
    color: '#9ca3af',
    font: { family: 'Inter, sans-serif', size: 12 }
  },
  doughnutOptions: {
    cutout: '70%',
    plugins: {
      legend: { position: 'bottom', labels: { color: '#9ca3af', padding: 16 } }
    },
    animation: { animateScale: true, animateRotate: true }
  },
  lineOptions: {
    responsive: true,
    tension: 0.4,
    plugins: { legend: { labels: { color: '#9ca3af' } } },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#6b7280' } },
      y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#6b7280' } }
    }
  },
  barOptions: {
    responsive: true,
    plugins: { legend: { labels: { color: '#9ca3af' } } },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#6b7280' } },
      y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#6b7280' } }
    }
  }
};

function createGradient(ctx, color1, color2) {
  const grad = ctx.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, color1);
  grad.addColorStop(1, color2);
  return grad;
}

// ─── BOOT ─────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  // Background Breathing Effects
  if (document.getElementById('bg-breathing-canvas')) {
    new BreathingBackground('bg-breathing-canvas');
  }

  // Mouse Trail System Decommissioned (particle-canvas idle)
  if (document.getElementById('particle-canvas')) {
    const canvas = document.getElementById('particle-canvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height); // Ensure clean slate
    AtlasIntro.init();
  }
  new MouseGlow();
  initTiltCards();
  initParallax();
  initCounters();
  animateHeroWords();

  // Staggered reveals
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        if (e.target.classList.contains('stagger-children')) {
          [...e.target.children].forEach((child, i) => {
            setTimeout(() => child.classList.add('visible'), i * 100);
          });
        } else {
          e.target.classList.add('visible');
        }
        observer.unobserve(e.target);
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.fade-in-up, .fade-in, .scale-in, .stagger-children').forEach(el => observer.observe(el));

  // Typewriter
  const tw = document.querySelector('[data-typewriter]');
  if (tw) {
    const texts = tw.dataset.typewriter.split('|');
    typeWriter(tw, texts);
  }
});

// window.ParticleSystem assignment removed (class decommissioned)
window.typeWriter = typeWriter;
window.ChartDefaults = ChartDefaults;
window.createGradient = createGradient;
window.initTiltCards = initTiltCards;
