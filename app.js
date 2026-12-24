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
function card(c, cls = '', delay = 0) {
  return `<span data-c="${c}" style="animation-delay:${delay}ms" class="card ${'HD'.includes(c[1]) ? 'red' : ''} ${cls}">${c[0] === 'T' ? 10 : c[0]}<i>${SUIT[c[1]]}</i></span>`;
}
const ava = p => p?.avatar ? `<img class="ava" src="${p.avatar}">` : '<span class="ava"></span>';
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
  app.innerHTML = `<div class="box">${reg ? '<input id="n" placeholder="Имя">' : ''}
  <input id="u" placeholder="Username" autocapitalize="none"><input id="p" type="password" placeholder="Пароль">
  ${reg ? '<input id="p2" type="password" placeholder="Повторите пароль">' : ''}
  <button id="go">${reg ? 'Создать аккаунт' : 'Войти'}</button>
  <button class="soft" id="sw">${reg ? 'У меня есть аккаунт' : 'Регистрация'}</button></div>`;
  $('#sw').onclick = () => auth(!reg);
  $('#go').onclick = async () => {
    const u = $('#u').value, p = $('#p').value, n = reg ? $('#n').value.trim() : null;
    const bad = check(n, u, p) || (reg && p !== $('#p2').value && 'Пароли не совпадают');
    if (bad) return alert(bad);
    const c = { email: mail(u), password: pad(p) };
    const { error } = reg ? await sb.auth.signUp({ ...c, options: { data: { name: n } } }) : await sb.auth.signInWithPassword(c);
    if (error) return alert(reg ? 'Не получилось. Возможно, username занят.' : 'Неверный username или пароль');
    start();
  };
}

function home() {
  last = '';
  app.innerHTML = `<div class="row"><button class="${tab === 'lobby' ? '' : 'soft'}" id="t1">Лобби</button><button class="${tab === 'me' ? '' : 'soft'}" id="t2">Профиль</button></div><div id="body"></div>`;
  $('#t1').onclick = () => { tab = 'lobby'; home(); };
  $('#t2').onclick = () => { tab = 'me'; home(); };
  if (tab === 'me') return profile();
  $('#body').innerHTML = `<div class="box"><h3>Создать лобби</h3><select id="size"><option value="2">2 игрока</option><option value="3" selected>3 игрока</option><option value="4">4 игрока</option></select><button id="make">Создать</button></div><div class="box"><h3>Войти в лобби</h3><div id="list">Загрузка…</div></div>`;
  $('#make').onclick = () => act('create_room', { n: +$('#size').value });
}
async function list() {
  const rows = await rpc('list_rooms'), el = $('#list');
  if (!el) return;
  el.innerHTML = rows.map(r => `<button class="soft" data-id="${r.id}">${r.host}: ${r.players}/${r.size}</button>`).join('') || 'Открытых лобби нет. Создайте первое.';
  el.querySelectorAll('button').forEach(b => b.onclick = () => act('join_room', { r: +b.dataset.id }));
}
function profile() {
  const p = people[me];
  $('#body').innerHTML = `<div class="box">${ava(p)}<input id="f" type="file" accept="image/*">
  <input id="n" value="${p.name}"><input id="u" value="${p.username}" autocapitalize="none">
  <input id="p" type="password" placeholder="Новый пароль (если нужно)">
  <button id="save">Сохранить</button><button class="soft" id="out">Выйти из аккаунта</button></div>`;
  $('#f').onchange = async e => {
    const img = await createImageBitmap(e.target.files[0]), c = document.createElement('canvas');
    const s = Math.min(img.width, img.height);
    c.width = c.height = 128;
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 128, 128);
    p.avatar = c.toDataURL('image/jpeg', .8);
    await sb.from('profiles').update({ avatar: p.avatar }).eq('id', me);
    profile();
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
  $('#out').onclick = async () => { await sb.auth.signOut(); location.reload(); };
}

const leave = async () => { room = false; view = null; party = 0; tricks = 0; seen.clear(); await act('leave_room'); home(); };
function waiting(v) {
  app.innerHTML = `<div class="box"><h3>Лобби</h3>${Array.from({ length: v.size }, (_, i) => {
    const p = people[v.p[i]];
    return `<div class="row box">${p ? ava(p) + p.name : 'Свободное место'}</div>`;
  }).join('')}${v.host === me ? `<button id="go" ${v.p.length < v.size ? 'disabled style="opacity:.4"' : ''}>Начать</button>` : 'Ждём, пока создатель начнёт'}<button class="soft" id="x">Выйти</button></div>`;
  if ($('#go')) $('#go').onclick = () => act('start_game');
  $('#x').onclick = leave;
}

function effect(html, cls, ms) {
  fx.className = cls; fx.innerHTML = html;
  setTimeout(() => { fx.innerHTML = ''; fx.className = ''; }, ms);
}
function game(v) {
  if (v.party !== party) {
    party = v.party; seen.clear();
    effect(Array.from({ length: 12 }, (_, i) => `<span class="card back" style="--x:${(i % 2 ? 1 : -1) * (30 + i * 9)}px;--r:${(i - 6) * 9}deg;animation-delay:${i * 40}ms"></span>`).join(''), 'shuffle', 1700);
  } else if (v.k > tricks) effect(v.prev.flatMap(t => t.c).map(c => card(c)).join(''), 'take', 1400);
  tricks = v.k;
  const turn = v.p[v.turn], mine = turn === me && !v.over, lead = !v.table.length;
  let d = 0;
  const fresh = (c, cls) => { if (seen.has(c + cls)) return ''; seen.add(c + cls); return cls; };
  const hand = v.hand.map(c => { const f = fresh(c, 'in'); return card(c, f + (sel.has(c) ? ' sel' : ''), f ? d++ * 130 : 0); }).join('');
  app.innerHTML = `<b>Партия №${v.party}</b>
  <div class="row">${v.p.map(i => `<div class="pl ${i === turn ? 'turn' : ''}">${ava(people[i])}<b>${v.pen[i]}</b>${people[i]?.name ?? '…'}<br>карт: ${v.cnt[i]}</div>`).join('')}</div>
  ${v.res ? `<div class="box"><b>Итоги партии</b>${Object.entries(v.res).map(([i, r]) => `<div>${people[i]?.name}: ${r[0]} очков, +${r[1]}</div>`).join('')}</div>` : ''}
  ${v.over ? `<div class="box"><h3>Игра окончена</h3>Проиграл: ${v.p.filter(i => v.pen[i] >= 12).map(i => people[i]?.name).join(', ')}</div>` : ''}
  <div class="table"><div class="row">${v.left ? `<span class="card back"></span>` : ''}${v.tc && v.left > 1 ? card(v.tc) : ''}<b>Козырь ${SUIT[v.trump]}<br>в колоде: ${v.left}</b></div>
  ${v.table.map(t => `<div>${people[t.u]?.name}${t.b ? '' : ' (сброс)'}<br>${t.c.map(c => card(c, fresh(c, 'drop'))).join('')}</div>`).join('')}
  ${lead && v.pw ? `<p>Взятку забрал: ${people[v.pw]?.name}</p>` : ''}</div>
  <div class="hand">${hand}</div>
  ${mine ? `<div class="row"><button id="beat">${lead ? 'Ходить' : 'Побить'}</button>${lead ? '' : '<button class="soft" id="drop">Сбросить</button>'}</div>` : ''}
  <button class="soft" id="x">Выйти</button>`;
  app.querySelectorAll('.hand .card').forEach(el => el.onclick = () => {
    const c = el.dataset.c;
    sel.has(c) ? sel.delete(c) : sel.add(c);
    el.classList.toggle('sel');
  });
  const move = beat => act('play', { cards: [...sel], beat });
  if ($('#beat')) $('#beat').onclick = () => move(true);
  if ($('#drop')) $('#drop').onclick = () => move(false);
  $('#x').onclick = () => { if (v.over || confirm('Выйти? Игра отменится для всех.')) leave(); };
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
