const $=s=>document.querySelector(s), KEY='valtrix_v21_demo';
const blank=()=>({users:[],current:null,news:[],notifications:[],dms:[],chat:[],polls:[],audit:[]});
let memoryDB=null, storageAvailable=true;
function db(){
 try {
  const raw=localStorage.getItem(KEY), d={...blank(),...(raw?JSON.parse(raw):{})};
  let changed=false;
  (d.users||[]).forEach(x=>{
   if(!['leader','deputy','member'].includes(x.role)){x.role='member';changed=true;}
   if(x.role==='leader'&&!x.approved){x.approved=true;x.rejected=false;changed=true;}
  });
  if(changed)localStorage.setItem(KEY,JSON.stringify(d));
  return d;
 } catch(e) {
  storageAvailable=false;
  const d=memoryDB?{...blank(),...JSON.parse(JSON.stringify(memoryDB))}:blank();
  (d.users||[]).forEach(x=>{
   x.role=String(x.nick||'').trim().toLowerCase()==='andrey_mihaylov'?'leader':'member';
   if(x.role==='leader'){x.approved=true;x.rejected=false;}
  });
  return d;
 }
}
function save(d){
 memoryDB=JSON.parse(JSON.stringify(d));
 try { localStorage.setItem(KEY,JSON.stringify(d)); storageAvailable=true; }
 catch(e) { storageAvailable=false; }
}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function stamp(){return new Date().toLocaleString('ru-RU')}
function log(d,action){d.audit.unshift({by:d.current?.nick||'Система',action,time:stamp()});d.audit=d.audit.slice(0,150)}
let valtrixAudioContext=null;
function speakAlert(message,title='Уведомление VALTRIX'){
 const u=current(db());
 if(!u||!u.voiceEnabled||!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window))return;
 try{
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(String(title)+'. '+String(message));
  utterance.lang='ru-RU';utterance.rate=1;utterance.pitch=1;utterance.volume=1;
  const voices=window.speechSynthesis.getVoices();
  const russian=voices.find(v=>/^ru(-|$)/i.test(v.lang));
  if(russian)utterance.voice=russian;
  window.speechSynthesis.speak(utterance);
 }catch(err){/* Голос может быть недоступен в этом браузере. */}
}
function playAlert(kind='notice'){
 const d=db(),u=current(d);
 if(!u||!u.soundEnabled)return;
 try{
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)return;
  valtrixAudioContext=valtrixAudioContext||new AudioCtx();
  if(valtrixAudioContext.state==='suspended')valtrixAudioContext.resume();
  const ctx=valtrixAudioContext,now=ctx.currentTime;
  const patterns=kind==='message'?[[660,0,.12],[880,.15,.16]]:kind==='important'?[[520,0,.13],[660,.16,.13],[880,.32,.22]]:[[740,0,.16]];
  patterns.forEach(([freq,offset,duration])=>{
   const osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type='sine';osc.frequency.setValueAtTime(freq,now+offset);
   gain.gain.setValueAtTime(.0001,now+offset);
   gain.gain.exponentialRampToValueAtTime(.12,now+offset+.018);
   gain.gain.exponentialRampToValueAtTime(.0001,now+offset+duration);
   osc.connect(gain);gain.connect(ctx.destination);
   osc.start(now+offset);osc.stop(now+offset+duration+.02);
  });
 }catch(err){/* Audio may be blocked until the user interacts with the page. */}
}
function alertKind(message){
 const s=String(message).toLowerCase();
 if(s.includes('сообщени'))return 'message';
 if(s.includes('одобрен')||s.includes('отказ')||s.includes('роль измен')||s.includes('рейтинг'))return 'important';
 return 'notice';
}
function showToast(message,title='VALTRIX · Уведомление'){
 const host=$('#valtrixToastHost');if(!host)return;
 const item=document.createElement('div');item.className='valtrix-toast';
 item.innerHTML=`<div class="toast-mark">✉</div><div><strong>${esc(title)}</strong><p>${esc(message)}</p><small>${esc(stamp())}</small></div>`;
 host.prepend(item);while(host.children.length>3)host.lastElementChild.remove();
 setTimeout(()=>{item.style.opacity='0';item.style.transform='translateY(-8px)';setTimeout(()=>item.remove(),250)},5500);
}
function note(d,nick,text){
 d.notifications.unshift({nick,text,time:stamp(),read:false});
 const u=current(d);
 if(u&&(nick===u.nick||(nick==='*'&&isStaff(u)))){
  showToast(text);
  playAlert(alertKind(text));
  speakAlert(text);
 }
}
let guestSession=null;
function current(d=db()){return guestSession||d.users.find(u=>u.nick===d.current?.nick)||null}
function enterGuest(){guestSession={nick:'Гость_VALTRIX',role:'member',status:'👁️ Гостевой просмотр',points:0,awards:[],joined:'Демо-режим',approved:true,guest:true};enter()}
function isStaff(u){return u&&['leader','deputy'].includes(u.role)}
function isLeader(u){return u?.role==='leader'}
function authMode(mode){$('#loginForm').classList.toggle('hide',mode!=='login');$('#registerForm').classList.toggle('hide',mode!=='register')}
function showAuth(){const d=db();$('#authGate').classList.remove('hide');$('#memberWorkspace').classList.add('hide');$('#firstSetup').classList.toggle('hide',d.users.length>0);$('#authForms').classList.toggle('hide',d.users.length===0);}
function enter(){const d=db(),u=current(d);if(!u)return;$('#authGate').classList.add('hide');$('#memberWorkspace').classList.remove('hide');$('#welcomeLine').textContent=u.nick+' · '+({leader:'Лидер',deputy:'Заместитель',member:'Участник'}[u.role]||'Участник');$('#myRole').textContent={leader:'👑 Лидер',deputy:'💎 Заместитель',member:'⭐ Участник'}[u.role];$('#myPoints').textContent=u.points||0;$('#myStatus').textContent=u.status||'🟢 В сети';if(u.guest)$('#myStatus').textContent='👁️ Гостевой просмотр';$('#adminNav').classList.toggle('hide',!isStaff(u));renderAll();}
function logout(){guestSession=null;const d=db();d.current=null;save(d);showAuth()}
$('#setupForm').addEventListener('submit',e=>{
 e.preventDefault();
 const msg=$('#setupMsg');
 try {
  const f=Object.fromEntries(new FormData(e.target));
  if(!f.nick.trim()) { msg.textContent='Введите игровой ник.'; return; }
  if(f.password.length<6) { msg.textContent='Пароль должен содержать минимум 6 символов.'; return; }
  if(f.password!==f.confirm) { msg.textContent='Пароли не совпадают.'; return; }
  const d=db();
  if(d.users.length) { msg.textContent='Главный аккаунт уже создан. Перезагрузите страницу и войдите.'; return; }
  const nick=f.nick.trim();
  if(nick.toLowerCase()!=='andrey_mihaylov'){msg.textContent='Главный аккаунт может быть создан только с ником Andrey_Mihaylov.';return;}
  d.users.push({nick:'Andrey_Mihaylov',password:f.password,role:'leader',status:'🟢 В сети',points:0,awards:[],joined:stamp(),approved:true});
  d.current={nick}; log(d,'Создан главный аккаунт лидера'); save(d);
  enter();
  if(!storageAvailable) alert('Аккаунт создан в текущем сеансе, но браузер запретил постоянное сохранение. Не закрывайте страницу: после подключения обычного браузерного хранения данные сохранятся.');
 } catch(err) { msg.textContent='Не удалось создать аккаунт: '+(err?.message||'неизвестная ошибка'); }
});
$('#registerForm').addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),d=db(),nick=f.nick.trim();if(f.password!==f.confirm)return $('#registerMsg').textContent='Пароли не совпадают.';if(d.users.some(u=>u.nick.toLowerCase()===nick.toLowerCase()))return $('#registerMsg').textContent='Такой ник уже зарегистрирован.';if(nick.toLowerCase()==='andrey_mihaylov')return $('#registerMsg').textContent='Этот ник зарезервирован для первоначальной настройки аккаунта основателя.';d.users.push({nick,password:f.password,role:'member',status:'⚫ Не в сети',points:0,awards:[],about:f.about,approved:false,joined:stamp()});d.notifications.push({nick:'*',text:'Новая заявка на регистрацию: '+nick,time:stamp()});save(d);e.target.reset();$('#registerMsg').textContent='Заявка отправлена. Роль: участник. Дождитесь одобрения руководства.'});
$('#loginForm').addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),d=db(),u=d.users.find(x=>x.nick.toLowerCase()===f.nick.trim().toLowerCase());if(!u||u.password!==f.password)return $('#loginMsg').textContent='Неверный ник или пароль.';if(!u.approved)return $('#loginMsg').textContent='Аккаунт ожидает одобрения руководства.';d.current={nick:u.nick};u.status='🟢 В сети';save(d);enter()});
$('#dashNav').addEventListener('click',e=>{const b=e.target.closest('button[data-view]');if(!b)return;document.querySelectorAll('#dashNav button').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.dashview').forEach(x=>x.classList.toggle('active',x.id==='view-'+b.dataset.view));});
$('#profileEditForm').addEventListener('submit',e=>{
 e.preventDefault();
 const form=e.currentTarget, d=db(), u=current(d), data=new FormData(form);
 if(!u)return;
 const name=String(data.get('displayName')||'').trim();
 if(name)u.displayName=name.slice(0,32);
 const file=form.elements.avatar.files?.[0];
 const finish=()=>{save(d);$('#profileEditMsg').textContent='Профиль сохранён.';renderAll();};
 if(file){
  if(!file.type.startsWith('image/')){ $('#profileEditMsg').textContent='Выберите файл изображения.'; return; }
  if(file.size>700000){ $('#profileEditMsg').textContent='Файл слишком большой. Максимум 700 КБ.'; return; }
  const reader=new FileReader();
  reader.onload=()=>{u.avatar=String(reader.result||'');finish();};
  reader.onerror=()=>{$('#profileEditMsg').textContent='Не удалось прочитать изображение.';};
  reader.readAsDataURL(file);
 }else finish();
});
function updateSoundControl(){
 const u=current(db());if(!u)return;
 const enabled=!!u.soundEnabled,voice=!!u.voiceEnabled,btn=$('#soundToggleBtn'),voiceBtn=$('#voiceToggleBtn');
 btn.textContent=enabled?'🔊 Звук: ВКЛ':'🔇 Звук: ВЫКЛ';
 btn.setAttribute('aria-pressed',String(enabled));
 voiceBtn.textContent=voice?'🗣️ Голос: ВКЛ':'🗣️ Голос: ВЫКЛ';
 voiceBtn.setAttribute('aria-pressed',String(voice));
 $('#soundHint').textContent=(enabled||voice)?'Оповещения включены.' :'Включите звук или голосовые оповещения.';
}
$('#soundToggleBtn').addEventListener('click',()=>{
 const d=db(),u=current(d);if(!u)return;
 u.soundEnabled=!u.soundEnabled;save(d);updateSoundControl();
 if(u.soundEnabled){
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(AudioCtx){try{valtrixAudioContext=valtrixAudioContext||new AudioCtx();if(valtrixAudioContext.state==='suspended')valtrixAudioContext.resume();}catch(e){}}
  playAlert('notice');
 }
});
$('#voiceToggleBtn').addEventListener('click',()=>{
 const d=db(),u=current(d);if(!u)return;
 u.voiceEnabled=!u.voiceEnabled;save(d);updateSoundControl();
 if(u.voiceEnabled)speakAlert('Голосовые оповещения включены.');
});
$('#testSoundBtn').addEventListener('click',()=>{
 const d=db(),u=current(d);if(!u)return;
 if(!u.soundEnabled){u.soundEnabled=true;save(d);updateSoundControl();}
 playAlert('important');
});
$('#testVoiceBtn').addEventListener('click',()=>{
 const d=db(),u=current(d);if(!u)return;
 if(!('speechSynthesis' in window)){alert('Голосовые оповещения не поддерживаются этим браузером.');return;}
 if(!u.voiceEnabled){u.voiceEnabled=true;save(d);updateSoundControl();}
 speakAlert('Проверка голосового оповещения. Новое сообщение для участника VALTRIX.','VALTRIX');
});
$('#statusForm').addEventListener('submit',e=>{e.preventDefault();const d=db(),u=current(d);u.status=new FormData(e.target).get('status');save(d);enter()});
$('#dmForm').addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),d=db(),u=current(d),to=d.users.find(x=>x.nick.toLowerCase()===f.to.trim().toLowerCase()&&x.approved);if(!to)return alert('Одобренный участник с таким ником не найден.');d.dms.unshift({from:u.nick,to:to.nick,body:f.body,time:stamp()});note(d,to.nick,'Новое личное сообщение от '+u.nick);log(d,'Отправлено личное сообщение: '+to.nick);save(d);e.target.reset();renderAll()});
$('#chatForm').addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),d=db(),u=current(d);d.chat.unshift({nick:u.nick,role:u.role,body:f.body,time:stamp()});save(d);e.target.reset();renderAll()});
$('#newsForm').addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),d=db(),u=current(d);if(!isStaff(u))return;d.news.unshift({...f,by:u.nick,time:stamp()});d.users.filter(x=>x.approved).forEach(x=>note(d,x.nick,'Новое объявление: '+f.title));log(d,'Опубликована новость: '+f.title);save(d);e.target.reset();renderAll()});
$('#pointsForm').addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),d=db(),target=d.users.find(x=>x.nick.toLowerCase()===f.nick.trim().toLowerCase());if(!isStaff(current(d))||!target)return alert('Участник не найден или нет прав.');target.points=(target.points||0)+Number(f.points);target.awards=target.awards||[];if(f.award.trim())target.awards.unshift({name:f.award,time:stamp()});note(d,target.nick,'Изменён рейтинг: '+f.points+' баллов. '+f.award);log(d,'Изменён рейтинг '+target.nick+': '+f.points+' баллов');save(d);e.target.reset();renderAll()});
$('#pollForm').addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),d=db();if(!isStaff(current(d)))return;const opts=f.options.split(';').map(x=>x.trim()).filter(Boolean);if(opts.length<2)return alert('Укажите минимум два варианта через ;');d.polls.unshift({id:Date.now(),question:f.question,options:opts,votes:{},by:current(d).nick,time:stamp()});log(d,'Создано голосование: '+f.question);save(d);e.target.reset();renderAll()});
function vote(id,opt){const d=db(),p=d.polls.find(x=>x.id===id),u=current(d);if(!p||p.votes[u.nick])return alert('Вы уже голосовали.');p.votes[u.nick]=opt;save(d);renderAll()}
function decide(nick,yes){const d=db(),u=current(d),t=d.users.find(x=>x.nick===nick);if(!isStaff(u)||!t||t.approved)return;t.approved=yes;if(!yes)t.rejected=true;note(d,nick,yes?'Регистрация одобрена!':'В регистрации отказано.');log(d,(yes?'Одобрена':'Отклонена')+' регистрация '+nick);save(d);renderAll()}
function setRole(nick,role){const d=db(),u=current(d),t=d.users.find(x=>x.nick===nick);if(!isLeader(u)||!t||t.role==='leader')return alert('Назначать заместителей может только лидер.');t.role=role;note(d,nick,'Ваша роль изменена: '+role);log(d,'Изменена роль '+nick+' → '+role);save(d);renderAll()}
$('#voiceToggleBtn').addEventListener('click',()=>{
 const d=db(),u=current(d);if(!u)return;
 u.voiceEnabled=!u.voiceEnabled;save(d);updateSoundControl();
 if(u.voiceEnabled){
  if('speechSynthesis' in window){try{window.speechSynthesis.getVoices();speakAlert('Голосовые оповещения включены. Теперь сайт будет сообщать о новых событиях.','VALTRIX');}catch(e){}}
  else {u.voiceEnabled=false;save(d);updateSoundControl();alert('Голосовые оповещения не поддерживаются этим браузером. Попробуйте открыть сайт в Chrome или Safari.');}
 }
});
$('#testToastBtn').addEventListener('click',()=>{
 const d=db(),u=current(d);if(!u)return;
 const message='Тестовое уведомление. Голосовые и звуковые оповещения VALTRIX.';
 note(d,u.nick,message);save(d);renderAll();
});
$('#testVoiceBtn').addEventListener('click',()=>{
 const d=db(),u=current(d);if(!u)return;
 if(!('speechSynthesis' in window)){alert('Голосовые оповещения не поддерживаются этим браузером.');return;}
 if(!u.voiceEnabled){u.voiceEnabled=true;save(d);updateSoundControl();}
 speakAlert('Проверка голосового оповещения. Новое сообщение для участника VALTRIX.','VALTRIX');
});
function renderAll(){const d=db(),u=current(d);if(!u)return;updateSoundControl();const nextMark=100, pts=Math.max(0,Number(u.points)||0), progress=Math.min(100,Math.round((pts%nextMark)/nextMark*100)), activity=d.chat.filter(m=>m.nick===u.nick).length+d.dms.filter(m=>m.from===u.nick||m.to===u.nick).length, displayName=u.displayName||u.nick, avatar=u.avatar||'';
$('#profileDetails').innerHTML=`<div class="profile-hero"><div class="profile-avatar">${avatar?`<img src="${avatar}" alt="Аватар игрока">`:esc((displayName||u.nick).slice(0,1).toUpperCase())}</div><div><div class="eyebrow">VALTRIX MEMBER</div><h3 style="margin:3px 0">${esc(displayName)}</h3><div class="muted">${esc(u.nick)}</div><span class="rank-frame">${u.role==='leader'?'👑 Лидер':u.role==='deputy'?'💎 Заместитель':'⭐ Участник'}</span></div></div>
<div class="profile-stats"><div class="profile-stat"><span class="muted">Баллы</span><b>${pts}</b></div><div class="profile-stat"><span class="muted">Награды</span><b>${(u.awards||[]).length}</b></div><div class="profile-stat"><span class="muted">Активность</span><b>${activity}</b></div></div>
<div style="margin-top:15px"><div class="minirow"><span>Прогресс до следующего демо-уровня</span><b>${pts%nextMark}/${nextMark}</b></div><div class="profile-progress"><i style="width:${progress}%"></i></div><div class="hint">Порог 100 баллов — демонстрационный, не официальный норматив повышения.</div></div>
<div class="minirow"><span>Дата регистрации</span><b>${esc(u.joined)}</b></div><div class="minirow"><span>Статус аккаунта</span><b>${u.approved?'Одобрен':'Ожидает'}</b></div>`;$('#myNotifications').innerHTML=d.notifications.filter(n=>n.nick===u.nick||n.nick==='*'&&isStaff(u)).slice(0,12).map(n=>`<div class="feeditem"><b>${esc(n.text)}</b><small class="muted">${esc(n.time)}</small></div>`).join('')||'<div class="empty">Уведомлений пока нет.</div>';
$('#newsFeed').innerHTML=d.news.map(n=>`<div class="feeditem"><b>${esc(n.title)}</b><p>${esc(n.body)}</p><small class="muted">${esc(n.by)} · ${esc(n.time)}</small></div>`).join('')||'<div class="empty">Объявлений пока нет.</div>';
$('#ratingFeed').innerHTML=[...d.users].filter(x=>x.approved).sort((a,b)=>(b.points||0)-(a.points||0)).map((x,i)=>`<div class="minirow"><span>${i+1}. ${esc(x.nick)}</span><b>${x.points||0} баллов</b></div>`).join('')||'<div class="empty">Пока нет участников.</div>';
$('#awardFeed').innerHTML=(u.awards||[]).map(a=>`<div class="feeditem">🏅 <b>${esc(a.name)}</b><small class="muted">${esc(a.time)}</small></div>`).join('')||'<div class="empty">Наград пока нет.</div>';
$('#dmFeed').innerHTML=d.dms.filter(m=>m.from===u.nick||m.to===u.nick).map(m=>`<div class="feeditem"><b>${esc(m.from)} → ${esc(m.to)}</b><p>${esc(m.body)}</p><small class="muted">${esc(m.time)}</small></div>`).join('')||'<div class="empty">Сообщений пока нет.</div>';
$('#chatFeed').innerHTML=d.chat.slice(0,80).map(m=>`<div class="feeditem"><b>${esc(m.nick)} <span class="pill">${esc(m.role)}</span></b><p>${esc(m.body)}</p><small class="muted">${esc(m.time)}</small></div>`).join('')||'<div class="empty">Чат пока пуст.</div>';
$('#pollFeed').innerHTML=d.polls.map(p=>`<div class="feeditem"><b>${esc(p.question)}</b><small class="muted">${esc(p.time)} · голосов: ${Object.keys(p.votes).length}</small><div class="form" style="margin-top:9px">${p.options.map(o=>`<button class="btn ghost" type="button" onclick="vote(${p.id},'${esc(o).replace(/'/g,"\\'")}')" ${p.votes[u.nick]?'disabled':''}>${esc(o)} · ${Object.values(p.votes).filter(v=>v===o).length}</button>`).join('')}</div>${p.votes[u.nick]?'<small class="muted">Ваш голос: '+esc(p.votes[u.nick])+'</small>':''}</div>`).join('')||'<div class="empty">Активных голосований нет.</div>';
if(isStaff(u)){$('#pendingFeed').innerHTML=d.users.filter(x=>!x.approved&&!x.rejected).map(x=>`<div class="feeditem"><b>${esc(x.nick)}</b><p>${esc(x.about)}</p><button class="btn" onclick="decide('${esc(x.nick)}',true)">Одобрить</button> <button class="btn ghost danger" onclick="decide('${esc(x.nick)}',false)">Отклонить</button></div>`).join('')||'<div class="empty">Новых заявок нет.</div>';
$('#memberFeed').innerHTML=d.users.filter(x=>x.approved).map(x=>`<div class="minirow"><span><b>${esc(x.nick)}</b><br><small class="muted">${esc(x.role)} · ${esc(x.status||'')}</small></span><span>${isLeader(u)&&x.role!=='leader'?`<select class="field" onchange="setRole('${esc(x.nick)}',this.value)"><option value="member" ${x.role==='member'?'selected':''}>Участник</option><option value="deputy" ${x.role==='deputy'?'selected':''}>Заместитель</option></select>`:''}</span></div>`).join('');$('#auditFeed').innerHTML=d.audit.slice(0,35).map(a=>`<div class="feeditem"><b>${esc(a.action)}</b><small class="muted">${esc(a.by)} · ${esc(a.time)}</small></div>`).join('')||'<div class="empty">Записей пока нет.</div>'}}
function go(id){document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));const p=$('#page-'+id);if(p)p.classList.add('active');history.replaceState(null,'','#'+id);window.scrollTo(0,0)}
function route(){const id=location.hash.slice(1)||'home';go(['home','info','rules','team','promotion','appeals','reports'].includes(id)?id:'home')}window.addEventListener('hashchange',route);route();
function getEntries(){try{return JSON.parse(localStorage.getItem('valtrix_portal_entries')||'[]')}catch(e){return []}}function addEntry(type,data){const all=getEntries();all.unshift({type,data,time:stamp()});localStorage.setItem('valtrix_portal_entries',JSON.stringify(all));renderEntries()}function renderEntries(){const el=$('#entries');if(!el)return;const all=getEntries();el.innerHTML=all.length?all.map(x=>`<div class="entry"><b>${esc(x.type)} · ${esc(x.time)}</b><span class="muted">${esc(x.data.nick||x.data.author||'')}</span><p>${esc(x.data.target||x.data.category||x.data.kind||'')}</p></div>`).join(''):'<p class="hint">Пока записей нет.</p>'}function clearEntries(){if(!confirm('Удалить все локальные записи на этом устройстве?'))return;localStorage.removeItem('valtrix_portal_entries');renderEntries();}function wire(form,status,type){const el=$(form);if(!el)return;el.addEventListener('submit',e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target).entries());addEntry(type,data);$(status).textContent='Запись сохранена локально в браузере.';e.target.reset()})}wire('#promotionForm','#promotionStatus','Заявка на повышение');wire('#complaintForm','#complaintStatus','Жалоба');wire('#reportForm','#reportStatus','Отчёт');renderEntries();
const d0=db();if(d0.current&&current(d0)?.approved)enter();else showAuth();
