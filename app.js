/* Easy Calendar — accessible PWA for people with learning disabilities */
(() => {
  
const $ = sel => document.querySelector(sel);
const BASE_EMOJIS = ['🪥','🍽️','🛁','💊','🚶','🛏️'];
const FULL_EMOJIS = ['🪥','🍽️','🛁','💊','🚶','🏫','🏥','🛏️','🧹','🎮','📚','🚌','📌'];

  const cardsEl = $('#cards');
  const emptyHint = $('#emptyHint');

  
const state = {
    tasks: load('tasks', []),
    settings: load('settings', { highContrast:false, bigText:false, locked:false, pin:'' })
  };

  // Init
  applySettings();
  renderToday();
  registerSW();
  setupPremiumUI();
  requestNotifPermission();

  // Controls
  $('#addBtn').addEventListener('click', addTaskFromForm);
  $('#templateMorning').addEventListener('click', () => addTemplate('morning'));
  $('#templateEvening').addEventListener('click', () => addTemplate('evening'));
  $('#highContrast').checked = state.settings.highContrast;
  $('#bigText').checked = state.settings.bigText;
  $('#lockToggle').checked = state.settings.locked;

  $('#highContrast').addEventListener('change', e => {
    state.settings.highContrast = e.target.checked;
    save('settings', state.settings);
    applySettings();
  });
  $('#bigText').addEventListener('change', e => {
    state.settings.bigText = e.target.checked;
    save('settings', state.settings);
    applySettings();
  });
  $('#lockToggle').addEventListener('change', e => {
    if(e.target.checked){
      openPinDialog(true);
    } else {
      openPinDialog(false);
    }
  });
  $('#fab').addEventListener('click', speakDay);
  $('#openCarer')?.addEventListener('click', ()=>{ if(requirePremium('Carer add')) location.href='carer.html'; });

  

// Premium helpers
function isPremium(){ return !!localStorage.getItem('premium'); }
function requirePremium(msg='Premium feature'){ if(!isPremium()){ location.href='premium.html'; return false; } return true; }

// Helpers

async function readImageAsDataURL(file, maxW=800, maxH=800){
  // Downscale to save space
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const cx = cv.getContext('2d');
        cx.drawImage(img, 0, 0, w, h);
        resolve(cv.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = fr.result;
    };
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

  
const imgInput = $('#taskImage');
function addTaskFromForm(){
    if(state.settings.locked){ return vibrate(); }
    const title = $('#taskTitle').value.trim();
    const emoji = $('#taskEmoji').value;
    const time = $('#taskTime').value || '00:00';
    const daySel = $('#taskDay').value;
    if(!title){ $('#taskTitle').focus(); return; }
    
// Free limit: 10 tasks/day
const todayKey = new Date().toLocaleDateString('en-CA');
if(!isPremium()){
  const todays = state.tasks.filter(t => t.day === todayKey);
  if(todays.length >= 10){
    alert('Free version limit reached (10 tasks today). Go Premium for unlimited.');
    return;
  }
}
const task = {
      id: crypto.randomUUID(),
      title, emoji, time,
      day: daySel === 'today' ? new Date().toLocaleDateString('en-CA') : daySel,
      done:false, remind:false
    };
    
(async () => {
  if(imgInput && imgInput.files && imgInput.files[0]){
    try{
      task.image = await readImageAsDataURL(imgInput.files[0]);
    }catch(e){ console.log('Image read failed', e); }
  }
  state.tasks.push(task);
  save('tasks', state.tasks);
  clearForm();
  renderToday();
})();
    save('tasks', state.tasks);
    
  }

  function clearForm(){
    $('#taskTitle').value = '';
    $('#taskTime').value = '';
    $('#taskEmoji').selectedIndex = 0;
    $('#taskDay').value = 'today';
  }

  function addTemplate(which){
    if(state.settings.locked){ return vibrate(); }
    const today = new Date().toLocaleDateString('en-CA');
    const items = {
      morning: [
        {emoji:'🛏️', title:'Wake up', time:'07:00'},
        {emoji:'🪥', title:'Brush teeth', time:'07:05'},
        {emoji:'🍽️', title:'Breakfast', time:'07:30'},
        {emoji:'💊', title:'Medicine', time:'08:00'}
      ],
      evening: [
        {emoji:'🍽️', title:'Dinner', time:'18:30'},
        {emoji:'🧹', title:'Tidy up', time:'19:00'},
        {emoji:'🚶', title:'Short walk', time:'19:30'},
        {emoji:'🛏️', title:'Bedtime', time:'22:00'}
      ]
    }[which] || [];
    items.forEach(it => state.tasks.push({ id: crypto.randomUUID(), day: today, done:false, remind:false, ...it }));
    save('tasks', state.tasks);
    renderToday();
  }

  function renderToday(){
    const todayKey = new Date().toLocaleDateString('en-CA');
    const todays = state.tasks.filter(t => t.day === todayKey).sort((a,b)=>a.time.localeCompare(b.time));
    cardsEl.innerHTML = '';
    emptyHint.classList.toggle('hidden', todays.length>0);
    todays.forEach(task => cardsEl.appendChild(taskCard(task)));
  }

  function taskCard(task){
    const el = document.createElement('article');
    el.className = 'card';
    el.tabIndex = 0;
    el.setAttribute('role','group');
    el.setAttribute('aria-label', `${task.emoji} ${task.title} at ${task.time}`);

    
  el.innerHTML = `
${task.image ? `<img class="thumb-lg" src="${task.image}" alt="${task.title} picture">` : ''}

      <div class="row">
        <div class="emoji" aria-hidden="true">${task.emoji}</div>
        <div>
          <div><strong>${task.title}</strong></div>
          <div class="small">${task.time}</div>
        </div>
        <div style="margin-left:auto; display:flex; gap:8px;">
          <button aria-label="Toggle reminder" title="Reminder" data-act="bell">${task.remind ? '🔔' : '🔕'}</button>
          <button aria-label="Hear this" title="Speak" data-act="speak">🔊</button>
          <button aria-label="Edit" title="Edit" data-act="edit">✏️</button>
          <button aria-label="Change picture" title="Change picture" data-act="pic">📷</button>
          <button aria-label="Remove picture" title="Remove picture" data-act="picClear">🧹</button>
          <button aria-label="Delete" title="Delete" data-act="delete">🗑️</button>
        </div>
      </div>
      <div class="row">
        <label><input type="checkbox" data-act="done" ${task.done?'checked':''}> Done</label>
      </div>
    `;

    el.addEventListener('click', (e) => {
      const act = e.target?.dataset?.act;
      if(!act){ return; }
      if(state.settings.locked && ['edit','delete'].includes(act)){ return vibrate(); }
      if(act === 'done'){
        task.done = !task.done;
        save('tasks', state.tasks);
      } else if(act === 'delete'){
        state.tasks = state.tasks.filter(t => t.id !== task.id);
        save('tasks', state.tasks);
        renderToday();
      } else if(act === 'edit'){
        const newTitle = prompt('Edit title:', task.title) ?? task.title;
        const newTime = prompt('Edit time (HH:MM):', task.time) ?? task.time;
        task.title = newTitle.trim() || task.title;
        task.time = /^\d{2}:\d{2}$/.test(newTime) ? newTime : task.time;
        save('tasks', state.tasks);
        renderToday();

} else if(act === 'pic'){
  if(state.settings.locked){ return vibrate(); }
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*'; input.capture = 'environment';
  input.addEventListener('change', async () => {
    if(input.files && input.files[0]){
      try{ task.image = await readImageAsDataURL(input.files[0]); }catch{}
      save('tasks', state.tasks);
      renderToday();
    }
  });
  input.click();
} else if(act === 'picClear'){
  if(state.settings.locked){ return vibrate(); }
  delete task.image;
  save('tasks', state.tasks);
  renderToday();
} else if(act === 'speak'){
        speak(`${task.emoji} ${task.title} at ${task.time}`);
      } else if(act === 'bell'){
        task.remind = !task.remind;
        save('tasks', state.tasks);
        scheduleReminder(task);
        renderToday();
      }
    });

    // Long press to reorder (simple implementation moves up)
    let pressTimer;
    el.addEventListener('touchstart', () => pressTimer = setTimeout(() => moveUp(task), 400));
    ['touchend','touchmove','touchcancel','mouseleave','mouseup'].forEach(ev => el.addEventListener(ev, ()=>clearTimeout(pressTimer)));
    el.addEventListener('dblclick', () => moveUp(task));

    return el;
  }

  function moveUp(task){
    const todayKey = new Date().toLocaleDateString('en-CA');
    const idx = state.tasks.findIndex(t => t.id === task.id);
    if(idx>0 && state.tasks[idx-1].day === todayKey){
      const tmp = state.tasks[idx-1];
      state.tasks[idx-1] = state.tasks[idx];
      state.tasks[idx] = tmp;
      save('tasks', state.tasks);
      renderToday();
      vibrate();
    }
  }

  function speakDay(){
    const todayKey = new Date().toLocaleDateString('en-CA');
    const plans = state.tasks.filter(t => t.day===todayKey).sort((a,b)=>a.time.localeCompare(b.time));
    if(!plans.length) { speak('No activities today.'); return; }
    const text = plans.map(p => `${p.emoji} ${p.title} at ${p.time}`).join('. ');
    speak('Today: ' + text);
  }

  function speak(text){
    try{
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-GB';
      u.rate = 0.95;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    }catch(e){ console.log(e); }
  }

  function scheduleReminder(task){
    if(!('Notification' in window)) return;
    if(Notification.permission !== 'granted') return;
    // Basic local reminder using setTimeout — only works while app is open.
    const [hh,mm] = task.time.split(':').map(Number);
    const now = new Date();
    const fire = new Date(now);
    fire.setHours(hh, mm, 0, 0);
    if(fire < now) fire.setDate(fire.getDate()+1); // next day if time passed
    const ms = fire - now;
    setTimeout(()=>{
      if(task.remind){
        new Notification(`${task.emoji} ${task.title}`, { body:`It's ${task.time}`, icon:'icons/icon-192.png' });
        vibrate();
      }
    }, Math.min(ms, 2147483647)); // clamp to max setTimeout
  }

  function requestNotifPermission(){
    if('Notification' in window && Notification.permission === 'default'){
      // Ask gently after a short delay
      setTimeout(()=>Notification.requestPermission(), 1500);
    }
  }

  function applySettings(){
    document.body.style.filter = state.settings.highContrast ? 'contrast(130%)' : 'none';
    document.documentElement.style.setProperty('--font-scale', state.settings.bigText ? '1.25' : '1.1');
    $('#lockToggle').checked = state.settings.locked;
  }

  function openPinDialog(locking){
    const dlg = $('#pinDialog');
    const pinInput = $('#pinInput');
    dlg.showModal();
    $('#pinSave').onclick = () => {
      const entered = pinInput.value.trim();
      if(state.settings.pin && entered !== state.settings.pin){
        alert('Incorrect PIN.');
        dlg.close();
        $('#lockToggle').checked = state.settings.locked;
        return;
      }
      if(!state.settings.pin && entered.length === 4){
        state.settings.pin = entered;
      }
      state.settings.locked = locking;
      save('settings', state.settings);
      applySettings();
      dlg.close();
    };
  }

  function load(key, fallback){
    try{ return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch(e){ return fallback; }
  }
  function save(key, val){
    localStorage.setItem(key, JSON.stringify(val));
  }
  function vibrate(){ if(navigator.vibrate) navigator.vibrate([20,40,20]); }

  // PWA
  function registerSW(){
    if('serviceWorker' in navigator){
      navigator.serviceWorker.register('service-worker.js');
    }
    // iOS install prompt hint
    window.addEventListener('beforeinstallprompt', (e)=>{
      e.preventDefault();
      console.log('PWA install available');
    });
  }

  // Seed first-run
  if(!localStorage.getItem('seeded')){
    addTemplate('morning');
    localStorage.setItem('seeded','1');
  }
})();


// Deep-link add for carers: if URL has ?add=1 params, add the task locally
(function handleDeepLinkAdd(){
  const p = new URLSearchParams(location.search);
  if(p.get('add') === '1'){
    const title = (p.get('title') || '').slice(0,80);
    const time = /^\d{2}:\d{2}$/.test(p.get('time')||'') ? p.get('time') : '00:00';
    const day = (p.get('day') || new Date().toLocaleDateString('en-CA'));
    const emoji = (p.get('emoji') || '📌');
    const img = p.get('img'); // optional base64 data URL fragment (rare; usually omitted)
    if(title){
      state.tasks.push({ id: crypto.randomUUID(), title, time, day, emoji, done:false, remind:false, image: img || undefined });
      save('tasks', state.tasks);
      // Clean the URL to avoid re-adding
      const u = new URL(location.href);
      ['add','title','time','day','emoji','img'].forEach(k => u.searchParams.delete(k));
      history.replaceState({}, '', u.toString());
      renderToday();
      speak('New activity added.');
      vibrate();
    }
  }
})();


function setupPremiumUI(){
  // Update premium button text
  const btn = document.getElementById('premiumBtn');
  if(btn){ btn.textContent = isPremium() ? 'Premium' : 'Go Premium'; }

  // Replace emoji select options
  const sel = document.getElementById('taskEmoji');
  if(!sel) return;
  const want = isPremium() ? FULL_EMOJIS : BASE_EMOJIS;
  sel.innerHTML = '';
  want.forEach(e => {
    const opt = document.createElement('option');
    opt.value = e; opt.textContent = e;
    sel.appendChild(opt);
  });

  // Hide/disable picture control for free
  const imgLabel = document.querySelector('label.file-pill[for="taskImage"]');
  if(imgLabel){ imgLabel.style.display = isPremium() ? 'inline-flex' : 'none'; }
}
