/* ============================================================
   PlacementPro — Main JS
   API helpers, auth, global UI, toast notifications
   ============================================================ */

const API_BASE = (typeof window !== 'undefined' && window.__API_BASE__) ? window.__API_BASE__ : 'http://localhost:5000/api';

// ─── AUTH HELPERS ─────────────────────────────────────────────
const Auth = {
  getToken: () => localStorage.getItem('pp_token'),
  getRole:  () => localStorage.getItem('pp_role'),
  getUser:  () => JSON.parse(localStorage.getItem('pp_user') || 'null'),
  isLoggedIn: () => !!localStorage.getItem('pp_token'),

  set: (token, role, user) => {
    localStorage.setItem('pp_token', token);
    localStorage.setItem('pp_role', role);
    if (user) localStorage.setItem('pp_user', JSON.stringify(user));
  },

  clear: () => {
    localStorage.removeItem('pp_token');
    localStorage.removeItem('pp_role');
    localStorage.removeItem('pp_user');
  },

  logout: () => {
    Auth.clear();
    window.location.href = '/login.html';
  },

  redirect: () => {
    if (!Auth.isLoggedIn()) { window.location.href = '/login.html'; return; }
    const role = Auth.getRole();
    const path = window.location.pathname;
    const isDashboard = path.includes('/dashboard/');
    if (!isDashboard) {
      window.location.href = `/dashboard/${role}.html`;
    }
  }
};

// ─── API FETCH WRAPPER ────────────────────────────────────────
const api = {
  async request(method, endpoint, data = null, isForm = false) {
    const token = Auth.getToken();
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (!isForm) headers['Content-Type'] = 'application/json';

    const opts = { method, headers };
    if (data) opts.body = isForm ? data : JSON.stringify(data);

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, opts);
      const json = await res.json();
      if (res.status === 401) { Auth.clear(); window.location.href = '/login.html'; return null; }
      return { ok: res.ok, status: res.status, data: json };
    } catch (err) {
      console.error('API Error:', err);
      return { ok: false, data: { success: false, message: 'Network error. Is the server running?' } };
    }
  },
  get:    (ep) => api.request('GET', ep),
  post:   (ep, d) => api.request('POST', ep, d),
  put:    (ep, d) => api.request('PUT', ep, d),
  delete: (ep)   => api.request('DELETE', ep),
  form:   (ep, fd) => api.request('POST', ep, fd, true)
};

// ─── TOAST NOTIFICATIONS ─────────────────────────────────────
const Toast = {
  container: null,
  init() {
    this.container = document.getElementById('toast-container');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'toast-container';
      this.container.id = 'toast-container';
      document.body.appendChild(this.container);
    }
  },
  show(message, type = 'info', duration = 4000) {
    if (!this.container) this.init();
    const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${icons[type]}</span><span>${message}</span>`;
    this.container.appendChild(toast);
    setTimeout(() => {
      toast.style.animation = 'none';
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },
  success: (msg) => Toast.show(msg, 'success'),
  error:   (msg) => Toast.show(msg, 'error'),
  info:    (msg) => Toast.show(msg, 'info'),
  warning: (msg) => Toast.show(msg, 'warning')
};

// ─── LOADING OVERLAY ──────────────────────────────────────────
const Loader = {
  show(msg = 'Loading...') {
    let el = document.getElementById('global-loader');
    if (!el) {
      el = document.createElement('div');
      el.id = 'global-loader';
      el.className = 'loading-overlay';
      el.innerHTML = `<div class="spinner"></div><p style="color:#9ca3af">${msg}</p>`;
      document.body.appendChild(el);
    } else {
      el.style.display = 'flex';
    }
  },
  hide() {
    const el = document.getElementById('global-loader');
    if (el) el.style.display = 'none';
  }
};

// ─── FORMAT HELPERS ───────────────────────────────────────────
const fmt = {
  currency: (amt) => amt ? `₹${(amt / 100000).toFixed(2)} LPA` : 'N/A',
  date: (d) => d ? new Date(d).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' }) : 'N/A',
  datetime: (d) => d ? new Date(d).toLocaleString('en-IN', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }) : 'N/A',
  time: (d) => d ? new Date(d).toLocaleTimeString('en-IN', { hour:'2-digit', minute:'2-digit' }) : 'N/A',
  relative: (d) => {
    const diff = Date.now() - new Date(d);
    const mins = Math.floor(diff / 60000);
    if (mins < 1)  return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  },
  initials: (name = '') => name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2),
  statusBadge: (status) => {
    const map = {
      applied:   ['badge-blue',   '📋 Applied'],
      aptitude:  ['badge-yellow', '📝 Aptitude'],
      technical: ['badge-cyan',   '💻 Technical'],
      hr:        ['badge-purple', '🤝 HR Round'],
      selected:  ['badge-green',  '🎉 Selected'],
      rejected:  ['badge-red',    '❌ Rejected'],
      active:      ['badge-green',  '🟢 Active'],
      upcoming:    ['badge-yellow', '📅 Upcoming'],
      completed:   ['badge-purple', '✅ Completed'],
      cancelled:   ['badge-red',    '🚫 Cancelled'],
      scheduled:   ['badge-blue',   '📅 Scheduled'],
      rescheduled: ['badge-yellow', '🔄 Rescheduled'],
      closed:      ['badge-red',    '🔴 Closed'],
      online:      ['badge-cyan',   '🌐 Online'],
      offline:     ['badge-purple', '🏢 Offline'],
      internship:  ['badge-blue',   '💼 Internship'],
      'full-time': ['badge-green',  '💼 Full-Time'],
      contract:    ['badge-yellow', '📄 Contract']
    };
    const [cls, label] = map[status] || ['badge-blue', status];
    return `<span class="badge ${cls}">${label}</span>`;
  }
};

// ─── DOM HELPERS ──────────────────────────────────────────────
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

const setHTML = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };
const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
const show = (el) => { if (typeof el === 'string') el = $(el); if (el) el.classList.remove('hidden'); };
const hide = (el) => { if (typeof el === 'string') el = $(el); if (el) el.classList.add('hidden'); };
const toggle = (el) => { if (typeof el === 'string') el = $(el); if (el) el.classList.toggle('hidden'); };

// ─── NAVBAR SCROLL ────────────────────────────────────────────
window.addEventListener('scroll', () => {
  const navbar = $('.navbar');
  if (navbar) navbar.classList.toggle('scrolled', window.scrollY > 50);
});

// ─── RIPPLE EFFECT ────────────────────────────────────────────
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.btn, .ripple');
  if (!btn) return;
  const rect = btn.getBoundingClientRect();
  const circle = document.createElement('div');
  circle.className = 'ripple-circle';
  const size = Math.max(rect.width, rect.height);
  circle.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX-rect.left-size/2}px;top:${e.clientY-rect.top-size/2}px`;
  btn.appendChild(circle);
  setTimeout(() => circle.remove(), 700);
});

// ─── MOBILE SIDEBAR TOGGLE ────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  Toast.init();

  const sidebarToggle = $('#sidebar-toggle');
  const sidebar = $('#sidebar');
  const sidebarOverlay = $('#sidebar-overlay');

  if (sidebarToggle && sidebar) {
    sidebarToggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      if (sidebarOverlay) sidebarOverlay.classList.toggle('open');
    });
  }
  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', () => {
      sidebar?.classList.remove('open');
      sidebarOverlay.classList.remove('open');
    });
  }

  // Logout
  const logoutBtns = $$('[data-logout]');
  logoutBtns.forEach(btn => btn.addEventListener('click', Auth.logout));

  // Update user info in sidebar
  const user = Auth.getUser();
  if (user) {
    setText('.user-name', user.name || user.email?.split('@')[0] || 'User');
    setText('.user-role', (Auth.getRole() || 'user').toUpperCase());
    setText('.user-avatar', fmt.initials(user.name || user.email));
  }

  // Smooth Scroll Initialization
  const scroller = new SmoothScroll();
});

// ─── SMOOTH SCROLL ────────────────────────────────────────────
class SmoothScroll {
  constructor() {
    this.target = 0;
    this.current = 0;
    this.ease = 0.075;
    this.init();
  }
  init() {
    // Only apply to desktop to avoid interfering with mobile touch
    if (window.innerWidth < 1024) return;
    
    // We'll use a virtual scroll approach if needed, 
    // but for now, let's stick to a CSS smooth scroll + native event intercept
    document.documentElement.style.scrollBehavior = 'smooth';
    
    // Adding inertia to internal links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.querySelector(anchor.getAttribute('href'));
        if (target) {
          target.scrollIntoView({ behavior: 'smooth' });
        }
      });
    });
  }
}

// ─── INTERSECTION OBSERVER ANIMATIONS ────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } });
  }, { threshold: 0.1 });

  $$('.fade-in-up, .fade-in, .slide-in-left, .slide-in-right, .scale-in, .stagger-children, .chart-container').forEach(el => observer.observe(el));
});

// ─── ANIMATED COUNTER ─────────────────────────────────────────
function animateCounter(el, target, duration = 1500) {
  let start = 0;
  const step = (timestamp) => {
    if (!start) start = timestamp;
    const progress = Math.min((timestamp - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(eased * target).toLocaleString('en-IN');
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ─── MODAL UTILITY ────────────────────────────────────────────
const Modal = {
  open:  (id) => { const m = $(`#${id}`); if (m) { m.classList.add('open'); document.body.style.overflow = 'hidden'; } },
  close: (id) => { const m = $(`#${id}`); if (m) { m.classList.remove('open'); document.body.style.overflow = ''; } },
  closeAll: () => { $$('.modal-overlay').forEach(m => m.classList.remove('open')); document.body.style.overflow = ''; }
};
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) Modal.closeAll();
  if (e.target.closest('.modal-close')) Modal.closeAll();
  if (e.target.dataset.modal) Modal.open(e.target.dataset.modal);
});

window.api = api; window.Auth = Auth; window.Toast = Toast; window.Loader = Loader;
window.fmt = fmt; window.$ = $; window.$$ = $$; window.Modal = Modal;
window.setHTML = setHTML; window.setText = setText; window.show = show; window.hide = hide;
window.animateCounter = animateCounter;
