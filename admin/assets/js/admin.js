/* Shared admin shell: auth guard, API helper, sidebar, toast */
const BASE = location.protocol === 'file:' ? 'http://localhost:3000/api' : '/api';
const TK = 'twg_admin_token';
const Admin = {
  token: () => localStorage.getItem(TK),
  async api(path, { method = 'GET', body, form } = {}) {
    const headers = { Authorization: 'Bearer ' + Admin.token() };
    if (!form) headers['Content-Type'] = 'application/json';
    const res = await fetch(BASE + path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) { localStorage.removeItem(TK); location.href = '/admin/'; throw new Error(data.error); }
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  },
  esc: (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  money: (n) => 'Rs. ' + Math.round(Number(n) || 0).toLocaleString('en-PK'),
  date: (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
  img: (p) => (p && /^https?:/.test(p) ? p : '../' + encodeURI(p || '')),
  toast(msg, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3000); },
  menu(open) { const s = document.getElementById('side'); if (s) s.classList.toggle('open', open === undefined ? !s.classList.contains('open') : open); },
  logout() { localStorage.removeItem(TK); location.href = '/admin/'; },
  async init(active, title, subtitle, actionHtml = '') {
    if (!Admin.token()) { location.href = '/admin/'; return; }
    const links = [['dashboard', 'fa-th-large', 'Dashboard'], ['orders', 'fa-shopping-bag', 'Orders'], ['quotes', 'fa-file-signature', 'Quotes'], ['products', 'fa-box', 'Products'], ['categories', 'fa-tags', 'Categories'], ['customers', 'fa-users', 'Customers'], ['coupons', 'fa-ticket-alt', 'Coupons'], ['reviews', 'fa-star', 'Reviews'], ['messages', 'fa-envelope', 'Messages'], ['subscribers', 'fa-bell', 'Subscribers'], ['appearance', 'fa-palette', 'Appearance'], ['contact', 'fa-headset', 'Contact & FAQ'], ['about', 'fa-info-circle', 'About Us'], ['policies', 'fa-file-contract', 'Policies'], ['site', 'fa-window-maximize', 'Site & Footer'], ['links', 'fa-link', 'Short links'], ['settings', 'fa-cog', 'Settings']];
    document.body.innerHTML = `<div class="shell">
      <aside class="sidebar" id="side">
        <div class="brand"><div style="cursor:pointer" title="Refresh" onclick="location.reload()"><img class="brand-mark" src="/img/brand/logo-mark-dark.webp" alt="ZamZam Collections"><small>Admin Panel</small></div><button type="button" class="side-x" aria-label="Close menu" onclick="Admin.menu(false)">&times;</button></div>
        <nav class="nav">${links.map(([k, ic, l]) => `<a href="/admin/${k}" class="${k === active ? 'active' : ''}"><i class="fas ${ic}"></i>${l}${k === 'messages' || k === 'quotes' ? `<span class="count" id="${k}Count" hidden></span>` : ''}</a>`).join('')}</nav>
        <div class="side-foot"><a href="/" target="_blank"><i class="fas fa-external-link-alt"></i> View store</a><a href="#" onclick="Admin.logout()"><i class="fas fa-sign-out-alt"></i> Sign out</a></div>
      </aside>
      <div class="side-back" onclick="Admin.menu(false)"></div>
      <main class="main"><div class="topbar"><div style="display:flex;gap:.8rem;align-items:center"><button class="menu-btn" onclick="Admin.menu()" aria-label="Open menu"><i class="fas fa-bars"></i></button><div><h1>${title}</h1><p>${subtitle}</p></div></div><div>${actionHtml}</div></div><div id="page"></div></main></div>`;
    [['messages', '/messages/unread'], ['quotes', '/quotes/new']].forEach(([k, url]) => Admin.api(url).then(({ count }) => { if (count) { const c = document.getElementById(k + 'Count'); c.hidden = false; c.textContent = count; } }).catch(() => {}));
    const side = document.getElementById('side');
    side.addEventListener('click', e => { if (e.target.closest('a')) Admin.menu(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') Admin.menu(false); });
    return document.getElementById('page');
  },
};
