const byId = id => document.getElementById(id);
const paths = {
  plus:'M12 5v14M5 12h14', close:'M6 6l12 12M6 18L18 6',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  menu:'M3 4h18v16H3zM9 4v16', send:'M12 20V4m-7 7 7-7 7 7',
  chat:'M4 18V5h16v13H9l-5 3z', chart:'M4 20V10m8 10V4m8 16v-7',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  arrow:'M6 18 18 6M7 6h11v11',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h5',
  building:'M2 21h20M5 21V4h10v17m0-12h5v12M9 8h2m-2 4h2m-2 4h2',
  database:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0'
};
function icon(key) {
  return `<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));

const starters = [
  ['building','Workplace utilisation','Which floors were below 50% utilisation last month?'],
  ['chart','Rental costs','How does monthly rent compare across buildings?'],
  ['file','Lease terms','What are the rent review terms for LEASE-5001?'],
  ['clock','Data freshness','When were our lease and occupancy records last updated?']
].map(([symbol,title,query]) => ({symbol,title,query}));
const libraryDialog = byId('prompts');
function draft(query) {
  libraryDialog.close();
  closeNav();
  inputEl.value = query;
  resizeInput();
  inputEl.focus();
}
function renderWelcomeMessage() {
  messagesEl.innerHTML = `<section class="home">
    <div class="hero">
      <div class="eyebrow">WORKPLACE &amp; LEASING</div>
      <h1>What would you<br>like to explore?</h1>
      <p>Ask Northstar about your portfolio.</p>
    </div>
    <div class="sectionTitle"><h2>Suggested questions</h2><button id="allPrompts">View all ${icon('arrow')}</button></div>
    <div class="starters"></div>
  </section>`;
  byId('allPrompts').onclick = openLibrary;
  for (const item of starters) {
    const btn = document.createElement('button');
    btn.innerHTML = `<span>${icon(item.symbol)}</span><div><b>${item.title}</b><p>${item.query}</p></div>${icon('arrow')}`;
    btn.onclick = () => draft(item.query);
    messagesEl.querySelector('.starters').append(btn);
  }
}
function showPrompts() {
  const filter = byId('search').value.toLowerCase().trim();
  const results = byId('results');
  results.replaceChildren();
  for (const item of [...starters, ...PROMPT_SUGGESTIONS]) {
    if (!(item.title+' '+item.query).toLowerCase().includes(filter)) continue;
    const row = document.createElement('button');
    row.innerHTML = `<b>${item.sec ? 'Policy test · ' : ''}${escapeHtml(item.title)}</b>${escapeHtml(item.query)}`;
    row.onclick = () => draft(item.query);
    results.append(row);
  }
  if (!results.children.length) results.textContent = 'No matches. Try “rent” or “lease”.';
  results.scrollTop = 0;
}
function openLibrary() {
  closeNav();
  byId('search').value = '';
  showPrompts();
  libraryDialog.showModal();
  byId('search').focus();
}
byId('library').onclick = byId('browse').onclick = openLibrary;
byId('dismiss').onclick = () => libraryDialog.close();
byId('search').oninput = showPrompts;

const narrow = matchMedia('(max-width: 650px)');
const fullHint = inputEl.placeholder;
function adaptHint() {
  inputEl.placeholder = narrow.matches ? 'Ask Northstar a question…' : fullHint;
  resizeInput();
}
narrow.addEventListener('change', adaptHint);
adaptHint();
const mobile = matchMedia('(max-width: 820px)');
function closeNav() { document.body.classList.remove('open'); }
byId('menu').onclick = () => document.body.classList.toggle(mobile.matches ? 'open' : 'compact');
byId('veil').onclick = closeNav;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeNav(); });
[auditBtn,feedbackBtn,metricsBtn].forEach(btn => btn.addEventListener('click',closeNav));

let activeChat = null;
const chats = [];
function renderHistory() {
  const list = byId('historyList');
  list.replaceChildren();
  if (!chats.length) list.textContent = 'Chats will appear here during this session.';
  for (const chat of chats) {
    const btn = document.createElement('button');
    btn.innerHTML = icon('chat') + '<span></span>';
    btn.querySelector('span').textContent = btn.title = chat.title;
    btn.classList.toggle('selected',chat === activeChat);
    btn.onclick = () => {
      if (sendBtn.disabled) return;
      activeChat = chat;
      setThread(chat.id);
      messagesEl.replaceChildren(...chat.nodes);
      messagesEl.scrollTop = messagesEl.scrollHeight;
      inputEl.value = '';
      resizeInput();
      renderHistory();
      closeNav();
    };
    list.append(btn);
  }
}
function beginQuestion(question) {
  if (!activeChat) {
    messagesEl.replaceChildren();
    activeChat = {title: question, nodes: [], id:null};
    chats.unshift(activeChat);
    if (chats.length > 12) chats.pop();
    renderHistory();
  }
}
function resizeInput() {
  inputEl.style.height = 'auto';
  inputEl.style.height = inputEl.scrollHeight + 'px';
}
inputEl.addEventListener('input',resizeInput);
function setBusy(busy) {
  sendBtn.disabled = roleSelect.disabled = byId('newChatBtn').disabled = busy;
  byId('historyList').inert = busy;
  resizeInput();
  if (!busy) {
    activeChat.nodes = [...messagesEl.children];
    activeChat.id = currentThreadId;
  }
}
function resetChat() {
  setThread(null);
  activeChat = null;
  inputEl.value = '';
  resizeInput();
  closeNav();
  renderWelcomeMessage();
  renderHistory();
}
byId('newChatBtn').onclick = resetChat;
roleSelect.addEventListener('change', () => {
  chats.length = 0;
  cachedTraces = [];
  traceList.replaceChildren();
  feedbackList.replaceChildren();
  modalBody.replaceChildren();

  hideCiteTooltip();
  Object.keys(citeRegistry).forEach(key => delete citeRegistry[key]);
  resetChat();
  updateAuditVisibility();
});
function addAnswerActions(wrap,text,meta) {
  const badges = wrap.querySelector('.badges');
  if (badges && badges.children.length > 1) {
    for (const status of badges.querySelectorAll('.warn, .err')) badges.before(status);
    const details = document.createElement('details');
    details.innerHTML = '<summary>Answer details</summary>';
    badges.before(details);
    details.append(badges);
  }
  const btn = document.createElement('button');
  btn.className = 'answerAction';
  if (meta?.answer_status === 'ERROR') {
    const question = messagesEl.lastElementChild?.querySelector('.msg-body')?.textContent;
    btn.textContent = 'Edit and retry';
    btn.onclick = () => draft(question || '');
  } else {
    btn.textContent = 'Copy answer';
    btn.onclick = async () => {
      try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; }
      catch { btn.textContent = 'Clipboard unavailable'; }
      setTimeout(() => btn.textContent = 'Copy answer',2000);
    };
  }
  (wrap.querySelector('.fb-row') || wrap).append(btn);
}
resetChat();
fetch('/health').then(r => r.json()).then(h => {
  roleMetadata = h.roles || [];
  if (!roleMetadata.length) throw new Error();
  populateRoles(roleMetadata,h.default_role);
  const ready = (h.snowflake_configured || roleMetadata.some(r => r.dedicated_configured)) && (h.gemini_configured || h.groq_configured);
  byId('healthDot').textContent = ready ? 'Snowflake configured' : 'Setup required';
  if (!ready) byId('notice').textContent = 'Configure Snowflake and an AI provider in ws4_agents_search/.env, then restart the server.';
}).catch(() => {
  byId('healthDot').textContent = 'Server unavailable';
  byId('notice').textContent = 'Could not load roles. Check the server and reload this page.';
});

const topic = new URLSearchParams(location.search).get('topic');
const starter = starters[['space','rent','terms','freshness'].indexOf(topic)];
if (starter) draft(starter.query);
