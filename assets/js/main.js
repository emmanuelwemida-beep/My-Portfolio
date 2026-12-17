/* Wemida Emmanuel Omoniyi — portfolio behaviour. No framework, no build step. */

const EMAIL = 'darewemida@gmail.com';

/* ---------- Header border on scroll ---------- */
const header = document.querySelector('.site-header');
const onScroll = () => header?.classList.toggle('is-scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- Footer year ---------- */
document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

/* ---------- Portrait: show initials until a photo exists ---------- */
const frame = document.querySelector('.portrait-frame');
const photo = frame?.querySelector('img');
if (frame && photo) {
  const fail = () => frame.classList.add('no-photo');
  if (photo.complete && photo.naturalWidth === 0) fail();
  photo.addEventListener('error', fail);
}

/* ---------- CV button: only shown once /resume.pdf is uploaded ---------- */
const cvLinks = document.querySelectorAll('[data-cv]');
if (cvLinks.length) {
  fetch('/resume.pdf', { method: 'HEAD' })
    .then((r) => {
      const type = r.headers.get('content-type') || '';
      if (r.ok && type.includes('pdf')) cvLinks.forEach((a) => { a.hidden = false; });
    })
    .catch(() => {});
}

/* ---------- Copy email ---------- */
document.querySelectorAll('[data-copy-email]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const label = btn.textContent;
    try {
      await navigator.clipboard.writeText(EMAIL);
      btn.textContent = 'Email copied';
    } catch {
      btn.textContent = EMAIL;
    }
    setTimeout(() => { btn.textContent = label; }, 2200);
  });
});

/* ---------- Live status of deployed services ----------
   Each service is checked through /api/status (server-side). Render's free
   tier sleeps when idle, so a slow first answer means "waking", and we retry
   for about a minute and a half before calling it down. */
const MAX_ATTEMPTS = 12;
const RETRY_MS = 7000;
// Status rows on the homepage board, and status badges on project pages.
const rows = [...new Set([...document.querySelectorAll('[data-service], [data-service-badge]')].map((el) => el.dataset.service || el.dataset.serviceBadge))];
const checkedLabel = document.querySelector('[data-checked]');
const recheckBtn = document.querySelector('[data-recheck]');
let lastChecked = null;
let inFlight = 0;

const STATE_TEXT = {
  checking: 'Checking…',
  up: 'Responding',
  waking: 'Waking up from sleep',
  down: 'Not responding',
  unavailable: 'Hosted on Render',
};

function setState(id, state, ms) {
  document.querySelectorAll(`[data-service="${id}"], [data-service-badge="${id}"]`).forEach((el) => {
    el.dataset.state = state;
    const text = el.querySelector('[data-state-text]');
    if (text) text.textContent = STATE_TEXT[state];
    const time = el.querySelector('[data-time]');
    if (time) time.textContent = state === 'up' && ms != null ? `${ms.toLocaleString()} ms` : '—';
  });
}

// Without the /api functions (a static preview, or opening the file locally) the board can't
// ping anything, so it shows where each project runs instead of an empty live check.
const board = document.querySelector('.status-board');
function staticMode() {
  if (!board || board.classList.contains('is-static')) return;
  board.classList.add('is-static');
  const intro = board.querySelector('.status-head p');
  if (intro) intro.textContent = 'Where my projects run. Live response times appear on the published site.';
  recheckBtn?.remove();
}

function updateCheckedLabel() {
  if (!checkedLabel) return;
  if (board?.classList.contains('is-static')) { checkedLabel.textContent = 'APIs on Render, websites on Vercel'; return; }
  if (inFlight > 0) { checkedLabel.textContent = 'Checking now'; return; }
  if (!lastChecked) return;
  const s = Math.round((Date.now() - lastChecked) / 1000);
  checkedLabel.textContent = s < 5 ? 'Checked just now' : s < 60 ? `Checked ${s}s ago` : `Checked ${Math.round(s / 60)} min ago`;
}

async function check(id, attempt = 1) {
  if (attempt === 1) { inFlight += 1; setState(id, 'checking'); updateCheckedLabel(); }
  try {
    const r = await fetch(`/api/status?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.includes('json')) throw new Error('no-api');
    const { services } = await r.json();
    const s = services[0];

    if (s.state === 'waking' && attempt < MAX_ATTEMPTS) {
      setState(id, 'waking');
      setTimeout(() => check(id, attempt + 1), RETRY_MS);
      return;
    }
    setState(id, s.state === 'waking' ? 'down' : s.state, s.ms);
  } catch {
    setState(id, 'unavailable');
    staticMode();
  }
  inFlight -= 1;
  lastChecked = Date.now();
  updateCheckedLabel();
  if (recheckBtn) recheckBtn.disabled = inFlight > 0;
}

function checkAll() {
  if (!rows.length) return;
  if (recheckBtn) recheckBtn.disabled = true;
  rows.forEach((id) => check(id));
}

recheckBtn?.addEventListener('click', checkAll);
setInterval(updateCheckedLabel, 5000);
checkAll();

/* ---------- More on GitHub (auto-listed public repos) ---------- */
const repoSection = document.querySelector('[data-repos]');
const repoList = repoSection?.querySelector('ul');
if (repoSection && repoList) {
  const featured = new Set(
    [...document.querySelectorAll('[data-repo]')].map((el) => el.dataset.repo.toLowerCase())
  );
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const ago = (iso) => {
    const days = Math.round((new Date(iso) - Date.now()) / 86400000);
    if (Math.abs(days) < 1) return 'today';
    if (Math.abs(days) < 31) return rtf.format(days, 'day');
    if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30), 'month');
    return rtf.format(Math.round(days / 365), 'year');
  };

  fetch('/api/repos')
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then(({ repos }) => {
      const list = repos
        .filter((repo) => !featured.has(repo.name.toLowerCase()))
        .filter((repo) => !/^(portfolio|wemida-portfolio)$/i.test(repo.name))
        .filter((repo) => repo.name.toLowerCase() !== 'emmanuelwemida-beep')
        .slice(0, 6);
      if (!list.length) return;

      list.forEach((repo) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = repo.url;
        a.textContent = repo.name;
        a.rel = 'noopener';
        const desc = document.createElement('p');
        desc.className = 'repo-desc';
        desc.textContent = repo.description || 'No description yet.';
        const meta = document.createElement('span');
        meta.className = 'repo-meta';
        meta.textContent = [repo.language, `updated ${ago(repo.pushedAt)}`].filter(Boolean).join(', ');
        li.append(a, desc, meta);
        repoList.append(li);
      });
      repoSection.hidden = false;
    })
    .catch(() => {});
}

/* ---------- Contact form ---------- */
const form = document.querySelector('[data-contact-form]');
if (form) {
  const status = form.querySelector('[data-form-status]');
  const submit = form.querySelector('button[type="submit"]');

  const setFieldError = (name, message) => {
    const field = form.querySelector(`[data-field="${name}"]`);
    if (!field) return;
    const error = field.querySelector('.field-error');
    if (message) field.setAttribute('data-invalid', '');
    else field.removeAttribute('data-invalid');
    if (error) error.textContent = message || '';
  };

  const openMail = (data) => {
    const subject = encodeURIComponent(`Hello from ${data.name || 'your portfolio'}`);
    const body = encodeURIComponent(`${data.message}\n\n${data.name}\n${data.email}`);
    window.location.href = `mailto:${EMAIL}?subject=${subject}&body=${body}`;
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    ['name', 'email', 'message'].forEach((f) => setFieldError(f, ''));
    status.textContent = '';
    status.removeAttribute('data-tone');

    submit.disabled = true;
    submit.textContent = 'Sending…';
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await r.json().catch(() => ({}));

      if (r.ok) {
        form.reset();
        status.dataset.tone = 'ok';
        status.textContent = `Message sent. I'll reply to ${data.email}.`;
      } else if (r.status === 422 && json.fields) {
        Object.entries(json.fields).forEach(([f, msg]) => setFieldError(f, msg));
        status.dataset.tone = 'error';
        status.textContent = json.error;
      } else if (json.fallback === 'mailto' || r.status === 404) {
        status.textContent = 'Opening your email app with your message filled in.';
        openMail(data);
      } else {
        status.dataset.tone = 'error';
        status.textContent = json.error || 'The message could not be sent. Email me directly instead.';
      }
    } catch {
      status.textContent = 'Opening your email app with your message filled in.';
      openMail(data);
    } finally {
      submit.disabled = false;
      submit.textContent = 'Send message';
    }
  });
}
