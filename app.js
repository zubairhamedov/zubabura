// СЮДА вставьте данные из Supabase
const URL_ = 'https://xrsxcebycwtroujgysel.supabase.co';
const KEY = 'sb_publishable_bCIkuaCc86p9bYvBgqzSNw_EEtA_Rln';

const sb = supabase.createClient(URL_, KEY);
const $ = q => document.querySelector(q), app = $('#app'), fx = $('#fx');
const mail = u => u + '@zubabura.app', pad = p => p + '#zuba';
let me, tab = 'lobby', view = null, room = false, last = '', sel = new Set(), seen = new Set(), tricks = 0, party = 0, lost = 0, people = {};

const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a); if (error) throw error; return data; };
const act = async (f, a) => { try { await rpc(f, a); sel.clear(); last = ''; } catch (e) { alert(e.message); } };
const SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' };
function card(c, cls = '') {
  if (!c) return `<span class="card back ${cls}"></span>`;
  const r = c[0] === 'T' ? 10 : c[0], s = SUIT[c[1]];
  return `<span data-c="${c}" class="card ${'HD'.includes(c[1]) ? 'red' : ''} ${cls}"><u>${r}<br>${s}</u>${'JQK'.includes(c[0]) ? r : s}<s>${r}<br>${s}</s></span>`;
}
const ava = p => p?.avatar ? `<img class="ava" src="${p.avatar}">` : `<span class="ava">${p?.name?.[0]?.toUpperCase() ?? ''}</span>`;
async function load(ids) {
  const need = ids.filter(i => !people[i]);
  if (need.length) (await sb.from('profiles').select().in('id', need)).data?.forEach(p => people[p.id] = p);
}

function check(name, user, pass) {
  if (name !== null && !/^[A-Za-zА-Яа-яЁё ]{1,20}$/.test(name)) return 'Имя: только буквы';
  if (user !== null && !/^[a-z]{2,20}$/.test(user)) return 'Username: только маленькие английские буквы (от 2)';
  if (pass !== null && !/^[\x21-\x7E]+$/.test(pass)) return 'Пароль: английские буквы, цифры и знаки';
}
function auth(reg) {
  app.innerHTML = `<div class="box"><div>${card('AS')}${card('AH')}${card('AC')}</div><h2>${reg ? 'Новый игрок' : 'С возвращением'}</h2>
  ${reg ? '<input id="n" placeholder="Имя">' : ''}<input id="u" placeholder="Username" autocapitalize="none"><input id="p" type="password" placeholder="Пароль">
  ${reg ? '<input id="p2" type="password" placeholder="Повторите пароль">' : ''}
  <button id="go">${reg ? 'Создать аккаунт' : 'Войти'}</button><button class="soft" id="sw">${reg ? 'У меня есть аккаунт' : 'Регистрация'}</button></div>`;
  $('#sw').onclick = () => auth(!reg);
  $('#go').onclick = async () => {
    const u = $('#u').value, p = $('#p').value, n = reg ? $('#n').value.trim() : null;
    const bad = check(n, u, p) || (reg && p !== $('#p2').value && 'Пароли не совпадают');
    if (bad) return alert(bad);
    const c = { email: mail(u), password: pad(p) };
    const { error } = reg ? await sb.auth.signUp({ ...c, options: { data: { name: n } } }) : await sb.auth.signInWithPassword(c);
    if (error) return alert(reg ? 'Не получилось: ' + error.message : 'Неверный username или пароль');
    start();
  };
}
let pane = '';
function home() {
  last = ''; document.body.className = '';
  app.innerHTML = `<div id="body"></div><nav><button class="${tab === 'lobby' ? '' : 'soft'}" id="t1">Матчи</button><button class="${tab === 'me' ? '' : 'soft'}" id="t2">Профиль</button></nav>`;
  $('#t1').onclick = () => { tab = 'lobby'; pane = ''; home(); };
  $('#t2').onclick = () => { tab = 'me'; home(); };
  if (tab === 'me') return profile();
  $('#body').innerHTML = `<div class="box"><button id="a">Создать лобби</button>${pane === 'make' ? `<h2>Сколько игроков?</h2><div class="row">${[2, 3, 4].map(n => `<button class="soft n">${n}</button>`).join('')}</div>` : ''}<button id="b">Войти в лобби</button>${pane === 'join' ? '<div id="list">Загрузка…</div>' : ''}</div>`;
  $('#a').onclick = () => { pane = 'make'; home(); };
  $('#b').onclick = () => { pane = 'join'; home(); list().catch(() => {}); };
  app.querySelectorAll('.n').forEach(b => b.onclick = () => act('create_room', { n: +b.textContent }));
}
async function list() {
  const rows = await rpc('list_rooms'), el = $('#list');
  if (!el) return;
  el.innerHTML = rows.map(r => `<button class="soft" data-id="${r.id}">${r.host}: ${r.players}/${r.size}</button>`).join('') || 'Открытых лобби нет. Создайте первое.';
  el.querySelectorAll('button').forEach(b => b.onclick = () => act('join_room', { r: +b.dataset.id }));
}
function profile() {
  const p = people[me];
  $('#body').innerHTML = `<div class="box"><div class="big" id="pic">${ava(p)}</div><input id="f" type="file" accept="image/*" hidden><div id="menu"></div>
  <input id="n" value="${p.name}"><input id="u" value="${p.username}" autocapitalize="none"><input id="p" type="password" placeholder="Новый пароль">
  <button id="save">Сохранить</button><button class="soft" id="out">Выйти из аккаунта</button><button class="soft red" id="del">Удалить аккаунт</button></div>`;
  const photo = async a => { await sb.from('profiles').update({ avatar: a }).eq('id', me); p.avatar = a; profile(); };
  $('#pic').onclick = () => {
    if (!p.avatar) return $('#f').click();
    $('#menu').innerHTML = '<div class="row"><button id="up">Новое фото</button><button class="soft red" id="rm">Удалить фото</button></div>';
    $('#up').onclick = () => $('#f').click();
    $('#rm').onclick = () => photo(null);
  };
  $('#f').onchange = async e => {
    const img = await createImageBitmap(e.target.files[0]), c = document.createElement('canvas'), s = Math.min(img.width, img.height);
    c.width = c.height = 128;
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 128, 128);
    photo(c.toDataURL('image/jpeg', .8));
  };
  $('#save').onclick = async () => {
    const n = $('#n').value.trim(), u = $('#u').value, pw = $('#p').value;
    const bad = check(n, u, pw || null);
    if (bad) return alert(bad);
    let r = await sb.from('profiles').update({ name: n }).eq('id', me);
    if (!r.error && u !== p.username) r = await sb.rpc('set_username', { u });
    if (!r.error && pw) r = await sb.auth.updateUser({ password: pad(pw) });
    delete people[me]; await load([me]);
    alert(r.error ? 'Не получилось. Возможно, username занят.' : 'Сохранено');
    profile();
  };
  const out = async () => { await sb.auth.signOut({ scope: 'local' }); location.reload(); };
  $('#out').onclick = out;
  $('#del').onclick = async () => { if (confirm('Удалить аккаунт навсегда?')) { await act('delete_me'); out(); } };
}
const leave = async () => { room = false; view = null; party = 0; tricks = 0; seen.clear(); await act('leave_room'); home(); };
function waiting(v) {
  document.body.className = 'game';
  app.innerHTML = `<div class="box"><h3>Лобби</h3>${Array.from({ length: v.size }, (_, i) => {
    const p = people[v.p[i]];
    return `<div class="row box">${p ? ava(p) + p.name : 'Свободное место'}</div>`;
  }).join('')}${v.host === me ? `<button id="go" ${v.p.length < v.size ? 'disabled style="opacity:.4"' : ''}>Начать</button>` : 'Ждём, пока создатель начнёт'}<button class="soft" id="x">Выйти</button></div>`;
  if ($('#go')) $('#go').onclick = () => act('start_game');
  $('#x').onclick = leave;
}

let oldLeft = 0;
function fly(from, to, c, delay, ms = 450) {
  if (!from || !to) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), box = document.createElement('div');
  box.innerHTML = card(c, 'fly');
  const el = box.firstChild;
  fx.append(el);
  const at = r => `translate(${r.x + r.width / 2 - 29}px,${r.y + r.height / 2 - 43}px)`;
  el.style.left = el.style.top = 0;
  el.animate([{ transform: at(a) + ' rotate(-180deg)', opacity: 1 }, { transform: at(b), opacity: 1 }], { duration: ms, delay, easing: 'ease-out' }).onfinish = () => el.remove();
}
function game(v) {
  document.body.className = 'game';
  const newParty = v.party !== party, took = !newParty && v.k > tricks, np = v.p.length;
  if (newParty) { party = v.party; seen.clear(); }
  const turn = v.p[v.turn], mine = turn === me && !v.over, lead = !v.table.length;
  const fresh = (key, cls) => { if (seen.has(key)) return ''; seen.add(key); return cls; };
  let d = 0;
  const hand = v.hand.map(c => {
    const f = fresh('h' + c, 'in');
    const delay = !f ? 0 : newParty ? (d++ * np + v.p.indexOf(me)) * 180 + 450 : took ? 2100 : 0;
    return card(c, f + (sel.has(c) ? ' sel' : '')).replace('<span', `<span style="animation-delay:${delay}ms"`);
  }).join('');
  const added = [];
  app.innerHTML = `<div style="text-align:left;padding:8px 0;font-weight:800">Партия №${v.party}</div>
  <div class="row">${v.p.map(i => `<div class="pl ${i === turn ? 'turn' : ''}" id="p${i}"><b>${v.pen[i]}</b>${ava(people[i])}<br>${people[i]?.name ?? '…'}<br>карт: ${v.cnt[i]}<div class="pile">${v.taken[i] ? `<i></i>${v.taken[i]}` : ''}</div></div>`).join('')}</div>
  ${v.res ? `<div class="box"><b>Итоги партии</b>${Object.entries(v.res).map(([i, r]) => `<div>${people[i]?.name}: ${r[0]} очков, +${r[1]}</div>`).join('')}</div>` : ''}
  ${v.over ? `<div class="box"><h2>Игра окончена</h2>Проиграл: ${v.p.filter(i => v.pen[i] >= 12).map(i => people[i]?.name).join(', ')}<button id="x">В меню</button></div>` : ''}
  <div class="table"><div class="deck">${v.left ? card(null) : ''}${v.tc && v.left > 1 ? card(v.tc, 'tr') : ''}${v.left > 2 ? card(null) : ''}</div>
  <b>Козырь ${SUIT[v.trump]} · в колоде ${v.left}</b>${v.last ? `<div>Последняя карта: ${card(v.last)}</div>` : ''}
  <div id="mid">${v.table.map(t => `<div>${t.c.map((c, j) => {
    const f = fresh('t' + t.u + j + v.k, 'drop');
    if (f) added.push([t.u, c]);
    return card(c, f);
  }).join('')}<br><small>${people[t.u]?.name}</small></div>`).join('')}</div>
  ${lead && v.pw && !newParty ? `<p>Взятку забрал: ${people[v.pw]?.name}</p>` : ''}</div>
  <div class="hand">${hand}</div>
  ${mine ? `<div class="row"><button id="beat">${lead ? 'Ходить' : 'Побить'}</button>${lead ? '' : '<button class="soft" id="drop">Сбросить</button>'}</div>` : ''}`;
  const el = i => document.getElementById('p' + i), deck = $('.deck'), mid = $('#mid');
  added.forEach(([u, c], j) => fly(el(u), mid, c, j * 100));
  if (newParty) for (let j = 0; j < 4 * np; j++) fly(deck, el(v.p[j % np]), null, j * 180);
  if (took) {
    v.prev.flatMap(t => t.c).forEach((c, j) => fly(mid, el(v.pw), c, j * 80, 1300));
    const w = v.p.indexOf(v.pw);
    for (let j = 0; j < oldLeft - v.left; j++) fly(deck, el(v.p[(w + j) % np]), null, 1400 + j * 220);
  }
  tricks = v.k; oldLeft = v.left;
  app.querySelectorAll('.hand .card').forEach(e => e.onclick = () => {
    const c = e.dataset.c;
    sel.has(c) ? sel.delete(c) : sel.add(c);
    e.classList.toggle('sel');
  });
  const move = beat => act('play', { cards: [...sel], beat });
  if ($('#beat')) $('#beat').onclick = () => move(true);
  if ($('#drop')) $('#drop').onclick = () => move(false);
  if ($('#x')) $('#x').onclick = leave;
}

async function loop() {
  try {
    const v = await rpc('sync');
    lost = 0; $('#net').hidden = true;
    if (v) {
      room = true; view = v;
      await load(v.p);
      const key = JSON.stringify([v, v.p.map(i => people[i])]);
      if (key !== last) { last = key; !v.hand ? waiting(v) : game(v); }
    } else if (room && !view?.over) {
      room = false; view = null; party = 0; tricks = 0; alert('Игра отменена'); home();
    } else if (!room && tab === 'lobby') await list();
  } catch (e) {
    lost ||= Date.now();
    $('#net').hidden = false;
    $('#net').textContent = `Нет связи, ждём: ${Math.max(0, 60 - Math.round((Date.now() - lost) / 1000))} сек`;
  }
  setTimeout(loop, 1200);
}
async function start() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return auth(false);
  me = data.session.user.id;
  await load([me]);
  home(); loop();
}
start();
