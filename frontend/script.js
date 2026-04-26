// ── CONFIG ──────────────────────────────────────────────
let webhookUrl = localStorage.getItem('n8n_webhook') || '';
let loading = false;
let firstMsg = true;

document.getElementById('webhookUrl').value = webhookUrl;

if (!webhookUrl) {
  document.getElementById('configPanel').classList.add('open');
  setStatus('Not configured', false);
}

function toggleConfig() {
  document.getElementById('configPanel').classList.toggle('open');
}

function saveConfig() {
  webhookUrl = document.getElementById('webhookUrl').value.trim();
  localStorage.setItem('n8n_webhook', webhookUrl);
  document.getElementById('configPanel').classList.remove('open');
  setStatus('Connected', true);
  toast('Webhook saved!');
}

function setStatus(label, ok) {
  document.getElementById('dotLabel').textContent = label;
  document.getElementById('dot').style.background = ok ? '#4caf50' : '#f97316';
}

function toast(msg) {
  const t = document.createElement('div');
  t.style.cssText =
    'position:fixed;bottom:76px;left:50%;transform:translateX(-50%);background:#2d5a3d;color:#fff;padding:7px 18px;border-radius:20px;font-size:13px;z-index:999;opacity:0;transition:opacity 0.2s;pointer-events:none;';
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => {
    t.style.opacity = '1';
  });
  setTimeout(() => {
    t.style.opacity = '0';
    setTimeout(() => t.remove(), 250);
  }, 2000);
}

// ── INPUT HELPERS ────────────────────────────────────────
function resize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

function handleKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    send();
  }
}

function useStarter(el) {
  document.getElementById('inp').value = el.textContent;
  send();
}

// ── MESSAGES ─────────────────────────────────────────────
function addUser(text) {
  const row = document.createElement('div');
  row.className = 'msg-row user';
  row.innerHTML = `
    <div class="avatar user">You</div>
    <div>
      <div class="bubble user">${esc(text)}</div>
      <div class="msg-time">${now()}</div>
    </div>`;
  document.getElementById('messages').appendChild(row);
  scrollDown();
}

function showTyping() {
  const row = document.createElement('div');
  row.className = 'msg-row';
  row.id = 'typingRow';
  row.innerHTML = `
    <div class="avatar bot">AI</div>
    <div class="typing"><span></span><span></span><span></span></div>`;
  document.getElementById('messages').appendChild(row);
  scrollDown();
}

function removeTyping() {
  const t = document.getElementById('typingRow');
  if (t) t.remove();
}

function addBot(text, suggestions = []) {
  const row = document.createElement('div');
  row.className = 'msg-row';

  let suggHtml = '';
  if (suggestions && suggestions.length) {
    suggHtml = `<div class="suggestions">
      <span class="sugg-label">You might also ask:</span>
      ${suggestions
        .map(s => `<div class="chip" onclick="useStarter(this)">${esc(s)}</div>`)
        .join('')}
    </div>`;
  }

  row.innerHTML = `
    <div class="avatar bot">AI</div>
    <div>
      <div class="bubble bot">${fmt(text)}${suggHtml}</div>
      <div class="msg-time">${now()}</div>
    </div>`;

  document.getElementById('messages').appendChild(row);
  scrollDown();
}

function addError(msg, suggestions = []) {
  const row = document.createElement('div');
  row.className = 'msg-row';

  let suggHtml = '';
  if (suggestions && suggestions.length) {
    suggHtml = `<div class="suggestions">
      <span class="sugg-label">Try this:</span>
      ${suggestions
        .map(s => `<div class="chip" onclick="useStarter(this)">${esc(s)}</div>`)
        .join('')}
    </div>`;
  }

  row.innerHTML = `
    <div class="avatar bot">AI</div>
    <div>
      <div class="bubble bot">
        <div class="error-bubble">${esc(msg)}</div>
        ${suggHtml}
      </div>
      <div class="msg-time">${now()}</div>
    </div>`;

  document.getElementById('messages').appendChild(row);
  scrollDown();
}

function fmt(text) {
  let h = esc(text || '');

  h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  h = h.replace(/^#{1,3} (.+)$/gm, '<h3>$1</h3>');
  h = h.replace(/^\d+\.\s(.+)$/gm, '<li>$1</li>');
  h = h.replace(/^[-•]\s(.+)$/gm, '<li>$1</li>');
  h = h.replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>');
  h = h.replace(/<\/ul>\s*<ul>/g, '');
  h = h.replace(/\n\n+/g, '</p><p>').replace(/\n/g, '<br>');
  h = '<p>' + h + '</p>';
  h = h.replace(/<p>\s*<\/p>/g, '');
  h = h.replace(/<p>(<h3>)/g, '$1').replace(/(<\/h3>)<\/p>/g, '$1');
  h = h.replace(/<p>(<ul>)/g, '$1').replace(/(<\/ul>)<\/p>/g, '$1');

  return h;
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function now() {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function scrollDown() {
  setTimeout(() => {
    document.getElementById('scrollAnchor').scrollIntoView({
      behavior: 'smooth'
    });
  }, 50);
}

// ── SEND ─────────────────────────────────────────────────
async function send() {
  if (loading) return;

  const inp = document.getElementById('inp');
  const msg = inp.value.trim();

  if (!msg) return;

  if (!webhookUrl) {
    document.getElementById('configPanel').classList.add('open');
    toast('Please set your webhook URL first');
    return;
  }

  if (firstMsg) {
    firstMsg = false;
    const wc = document.getElementById('welcomeCard');
    if (wc) {
      wc.style.transition = 'opacity 0.25s';
      wc.style.opacity = '0';
      setTimeout(() => wc.remove(), 260);
    }
  }

  inp.value = '';
  inp.style.height = 'auto';

  addUser(msg);

  loading = true;
  document.getElementById('sendBtn').disabled = true;
  showTyping();
  setStatus('Thinking…', true);

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: msg
      })
    });

    // ✅ IMPORTANT FIX:
    // Always read JSON body even if HTTP status is 400
    let data = null;

    try {
      data = await res.json();
    } catch (jsonError) {
      data = null;
    }

    removeTyping();

    if (data && data.response) {
      if (data.type === 'error' || data.success === false) {
        addError(data.response, data.suggestions || []);
      } else {
        addBot(data.response, data.suggestions || []);
      }

      setStatus('Online', true);
    } else {
      addError('Something went wrong. Please try again.');
      setStatus('Error', false);
    }
  } catch (err) {
    removeTyping();

    addError(
      'Cannot reach n8n webhook. Check the webhook URL and make sure n8n is running.'
    );

    setStatus('Error', false);
  }

  loading = false;
  document.getElementById('sendBtn').disabled = false;
  inp.focus();
}