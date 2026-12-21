// ---------- 공통 ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const won = n => Number(n || 0).toLocaleString('ko-KR');
const NONE = 'NOAPI';
let S = null, ME = null, showAll = false;

async function api(action, data = {}) {
  const body = JSON.stringify({ action, ...data });
  let r;
  if (window.DEMO) r = await window.DEMO(body);
  else {
    if (!window.API_URL) throw Object.assign(new Error('config.js에 Apps Script 주소를 넣어주세요.'), { code: NONE });
    // Content-Type을 지정하지 않아야 Apps Script가 브라우저 요청을 바로 받습니다.
    try { r = await (await fetch(window.API_URL, { method: 'POST', body })).json(); }
    catch { throw new Error('연결이 불안정해요. 신청 중이었다면 "내 신청 확인"에서 먼저 확인해 주세요.'); }
  }
  if (!r.ok) throw Object.assign(new Error(r.message), { code: r.code });
  return r;
}
let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
async function busy(btn, fn) {
  btn.disabled = true;
  try { return await fn(); } finally { btn.disabled = false; }
}
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch { toast('길게 눌러 복사해 주세요: ' + text); }
}

// ---------- 화면 전환 ----------
const VIEWS = ['main', 'apply', 'done', 'me', 'admin'];
function route() {
  let v = location.hash.slice(1);
  if (!VIEWS.includes(v)) v = 'poster';
  if (v === 'done' && !ME) v = 'main';
  for (const e of document.querySelectorAll('.view')) e.hidden = e.id !== 'v-' + v;
  $('#dock').hidden = v !== 'main';
  scrollTo(0, 0);
  if (v === 'apply') drawApply();
  if (v === 'done') drawDone();
  if (v === 'me') drawMe();
  if (v === 'admin') window.drawAdmin();
}
addEventListener('hashchange', route);

// 크레파스로 칠하며 넘어가기
function crayon(swap) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return swap();
  const cv = $('#crayon'), w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1), c = cv.getContext('2d');
  cv.width = w * d; cv.height = h * d; c.scale(d, d); cv.hidden = false; cv.style.cssText = '';
  const step = 27, colors = ['#8f68db', '#ffe02e', '#3b72ea'], n = Math.ceil(h / step) + 2, T = 900, t0 = performance.now();
  const hairs = [...Array(16)].map(() => [Math.random() * 36 - 18, Math.random() * 14 - 7, 1.5 + Math.random() * 3.5]);
  let done = 0;
  c.lineCap = 'round';
  const seg = (a, b) => {                       // a~b번째 줄까지 이어서 칠하기
    for (let p = a; p < b;) {
      const i = Math.floor(p), e = Math.min(b, i + 1, p + .12), L = f => i % 2 ? w + 30 - f * (w + 60) : f * (w + 60) - 30;
      const x1 = L(p - i), x2 = L(e - i), y1 = p * step - 10, y2 = e * step - 10;
      c.strokeStyle = colors[Math.min(2, Math.floor(i / n * 3))];
      c.globalAlpha = .8; c.lineWidth = 25; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.globalAlpha = .55;
      for (const [o, j, lw] of hairs) { c.lineWidth = lw; c.beginPath(); c.moveTo(x1 + j, y1 + o + Math.random() * 3); c.lineTo(x2 + j, y2 + o + Math.random() * 3); c.stroke(); }
      p = e;
    }
  };
  const tick = t => {
    const to = Math.min(1, (t - t0) / T) * n;
    seg(done, to); done = to;
    if (to < n) return requestAnimationFrame(tick);
    swap();
    cv.style.clipPath = 'inset(0 0 0 0)'; cv.offsetWidth;
    cv.style.transition = 'clip-path .5s ease-in'; cv.style.clipPath = 'inset(100% 0 0 0)';
    setTimeout(() => cv.hidden = true, 540);
  };
  requestAnimationFrame(tick);
}
let entering = false;
$('#enter').onclick = () => { if (entering) return; entering = true; crayon(() => { location.hash = 'main'; route(); entering = false; }); };

// ---------- 메인 ----------
function accountBox() {
  const i = S?.info;
  if (!i?.account) return '<div class="acc"><span>계좌는 곧 알려드릴게요.</span></div>';
  return `<div class="acc"><div><b>${esc(i.bank)} ${esc(i.account)}</b><span>예금주 ${esc(i.holder)}</span></div><button type="button" class="sm" data-copy="${esc(i.bank + ' ' + i.account)}">복사</button></div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy, '계좌번호를 복사했어요'); });

const noteHtml = n => `<div class="note c${Number(n.color)}"><p>${esc(n.text)}</p><small>${esc(n.name)}</small></div>`;
function drawMain() {
  const { info: i, seats: s, phase, notes } = S;
  $('#when').innerHTML = `<p><b>${esc(i.date)}</b> · ${esc(i.time)}<br><b>${esc(i.place)}</b></p>`;
  $('#charity').textContent = `참가비는 ${won(i.min)}원부터 자유롭게. ` + (i.charity ? `모인 돈은 ${i.charity}에 전액 기부해요.` : '기부처는 정해지면 여기에 알려드려요.');
  $('#v-main .account').innerHTML = accountBox();
  $('#notes').innerHTML = notes.length ? notes.slice(0, showAll ? 999 : 6).map(noteHtml).join('') + (notes.length > 6 && !showAll ? '<button type="button" class="sm w" id="more">더 보기</button>' : '') : '<p class="mu">아직 비어 있어요. 관람이 확정되면 첫 한마디를 남겨주세요.</p>';
  if ($('#more')) $('#more').onclick = () => { showAll = true; drawMain(); };
  $('#count').innerHTML = `${s.confirmed}<span class="mu" style="font-size:inherit">/${s.max}</span>`;
  $('#sub').textContent = phase === 'wait' && s.waiting ? `확인 중 ${s.pending} · 대기 ${s.waiting}` : `확인 중 ${s.pending}`;
  const g = $('#go'), label = { before: i.open ? i.open.slice(5).replace('-', '/') + ' 오픈' : '곧 열려요', open: '관람 신청하기', wait: '대기 신청하기', closed: '신청 마감' }[phase];
  g.textContent = label;
  g.className = 'btn' + ({ wait: ' p', before: ' off', closed: ' off' }[phase] || '');
  phase === 'open' || phase === 'wait' ? g.setAttribute('href', '#apply') : g.removeAttribute('href');
}
let first = true;
async function refresh() {
  try { S = await api('status'); drawMain(); if (first && location.hash === '#apply') drawApply(); first = false; }
  catch (e) { if (first) { $('#count').textContent = '–'; $('#sub').textContent = '불러오지 못했어요'; toast(e.message); } }
}
setInterval(() => { if (!document.hidden && location.hash === '#main') refresh(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

// ---------- 신청서 ----------
const pick = (name, opts, val) => `<div class="two pick">${opts.map(([v, t, full]) => `<label class="${full ? 'full' : ''}"><input type="radio" name="${name}" value="${v}" ${v === val ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;

// 입금자명 + 금액 + 같이 낸 지인 (신청서와 내 신청 화면에서 같이 씀)
function payFields(member, me = {}) {
  return `<div class="two"><div><label for="f-payer">입금자명</label><input id="f-payer" maxlength="20" value="${esc(me.payer)}"></div>
    <div><label for="f-amount">금액(원)</label><input id="f-amount" inputmode="numeric" maxlength="11" placeholder="${won(S.info.min)}" value="${me.amount ? won(me.amount) : ''}"></div></div>
    ${member ? `<label class="check"><input type="checkbox" id="f-with" ${me.guests?.length ? 'checked' : ''}>지인 몫도 제가 같이 냈어요</label>
    <div id="f-guests" class="tip" hidden><label>누구 몫까지 냈나요?</label><div id="f-list"></div><button type="button" class="sm w" id="f-add">한 명 더</button>
    <p style="margin-top:10px">여기 적힌 지인만 확정할 수 있어요. 지인도 <b>각자 신청서를 내야</b> 자리가 잡혀요.</p><p id="f-sum" style="font-weight:700"></p></div>` : ''}`;
}
function wirePay(root, me = {}) {
  const am = $('#f-amount', root); if (!am) return;
  am.oninput = () => { const n = am.value.replace(/\D/g, ''); am.value = n ? won(n) : ''; };
  const w = $('#f-with', root); if (!w) return;
  const list = $('#f-list', root), sum = () => { const n = 1 + guestList(root).length; $('#f-sum', root).textContent = `${n}명 몫, ${won(S.info.min * n)}원부터`; };
  const add = (v = '') => {
    const d = document.createElement('div'); d.className = 'guest';
    d.innerHTML = '<input maxlength="20" placeholder="지인 이름" aria-label="같이 낸 지인 이름"><button type="button" class="sm w">빼기</button>';
    $('input', d).value = v; $('input', d).oninput = sum; $('button', d).onclick = () => { d.remove(); if (!list.children.length) add(); sum(); };
    list.append(d); sum();
  };
  (me.guests?.length ? me.guests : [{ name: '' }]).forEach(g => add(g.name));
  $('#f-add', root).onclick = () => { if (list.children.length < 10) { add(); list.lastChild.firstChild.focus(); } };
  (w.onchange = () => { $('#f-guests', root).hidden = !w.checked; })();
}
const guestList = root => $('#f-with', root)?.checked ? [...root.querySelectorAll('#f-list input')].map(i => i.value.trim()).filter(Boolean) : [];
const payData = root => ({ payer: $('#f-payer', root).value, amount: Number($('#f-amount', root).value.replace(/\D/g, '')), guests: guestList(root) });

const F = { type: '', pay: '' };
function drawApply() {
  const v = $('#v-apply');
  if (!S) { v.innerHTML = '<p>불러오는 중이에요…</p>'; return; }
  const p = S.phase, back = '<a class="back" href="#main">← 공연 안내로</a>';
  if (p === 'before' || p === 'closed') { v.innerHTML = `${back}<h2 class="big bl">${p === 'before' ? '아직 열기 전이에요' : '신청이 마감됐어요'}</h2>`; return; }
  const type = `<fieldset><legend>서떡방 대원인가요?</legend>${pick('type', [['대원', '대원이에요'], ['지인', '지인이에요']], F.type)}</fieldset>`;
  if (p === 'wait') {
    v.innerHTML = `${back}<h2 class="big re">지금은 자리가 다 찼어요</h2><div class="stack"><div class="bars"><div style="flex:${S.seats.confirmed || 1}">확정 ${S.seats.confirmed}</div><div style="flex:${S.seats.pending || 1}">확인 중 ${S.seats.pending}</div></div>
      <p>대기 신청을 남기면 자리가 났을 때 순서대로 연락드려요.${S.seats.waiting ? ` 지금 ${S.seats.waiting}명이 기다리고 있어요.` : ''}</p>
      <form><div><label for="f-name">이름</label><input id="f-name" maxlength="20" autocomplete="name"></div><div><label for="f-phone">연락받을 휴대폰 번호</label><input id="f-phone" inputmode="tel" maxlength="13" autocomplete="tel"></div>${type}
      <p class="tip warn"><b>아직 입금하지 마세요.</b><br>자리가 나면 계좌를 안내해 드려요.</p>
      <label class="check"><input type="checkbox" id="f-agree">연락을 위해 번호를 남기는 데 동의해요. 신청 정보는 공연 후 삭제해요.</label><p class="err" role="alert"></p><button class="btn p">대기 신청하기</button></form></div>`;
  } else {
    v.innerHTML = `${back}<h2 class="big bl">관람 신청</h2><p class="mu" style="margin-bottom:12px">1인 1신청이에요. 일행에게는 링크를 보내주세요.</p>${accountBox()}
      <form style="margin-top:16px"><div class="two"><div><label for="f-name">이름</label><input id="f-name" maxlength="20" autocomplete="name"></div><div><label for="f-last4">전화 뒷 4자리</label><input id="f-last4" inputmode="numeric" maxlength="4" autocomplete="off"></div></div>${type}<div id="f-pay"></div>
      <label class="check"><input type="checkbox" id="f-agree"><span>${esc(S.info.refund)}까지 환불 가능하고, 이후에는 기부돼요. 신청 정보는 공연 후 삭제해요.</span></label><p class="err" role="alert"></p><button class="btn">신청 보내기</button><p class="mu center" style="margin-top:8px">지금 신청 가능한 자리 ${S.seats.left}석</p></form>`;
  }
  const f = $('form', v), err = $('.err', f), box = $('#f-pay', f);
  const drawPay = () => {
    if (!box) return;
    if (!F.type) { box.innerHTML = ''; return; }
    if (F.type === '대원' && F.pay === 'covered') F.pay = '';
    const opts = [['done', '이체했어요'], ['later', '아직이에요']];
    if (F.type === '지인') opts.push(['covered', '대원이 같이 내줬어요', 1]);
    box.className = 'stack';
    box.innerHTML = `<fieldset><legend>참가비 이체했나요?</legend>${pick('pay', opts, F.pay)}</fieldset><div>` + ({
      done: `<div class="stack">${payFields(F.type === '대원')}</div>`,
      later: `<p class="tip">자리를 ${esc(S.info.hold)}시간 동안 잡아둘게요. 입금한 뒤 "내 신청 확인"에서 알려주세요.</p>`,
      covered: '<label for="f-by">누가 내줬나요? (대원 이름)</label><input id="f-by" maxlength="20"><p class="tip" style="margin-top:10px">그 대원의 신청서에도 내 이름이 적혀 있어야 확정돼요. 미리 말해주세요.</p>'
    }[F.pay] || '') + '</div>';
    wirePay(box);
    box.querySelectorAll('[name=pay]').forEach(r => r.onchange = () => { F.pay = r.value; drawPay(); $(`[value=${F.pay}]`, box).focus({ focusVisible: false }); });
  };
  f.querySelectorAll('[name=type]').forEach(r => r.onchange = () => { F.type = r.value; drawPay(); });
  drawPay();
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = '';
    const q = { name: $('#f-name').value, type: F.type, agree: $('#f-agree').checked };
    if (p === 'wait') Object.assign(q, { wait: true, phone: $('#f-phone').value });
    else {
      Object.assign(q, { last4: $('#f-last4').value, pay: F.pay });
      if (F.pay === 'done') Object.assign(q, payData(f));
      if (F.pay === 'covered') q.coveredBy = $('#f-by').value;
      if (F.pay === 'done' && $('#f-with', f)?.checked && !q.guests.length) { err.textContent = '같이 낸 지인 이름을 적어주세요.'; return; }
    }
    await busy($('button.btn', f), async () => {
      try { ME = (await api('apply', q)).me; F.type = F.pay = ''; refresh(); location.hash = 'done'; }
      catch (x) {
        if (x.code === 'FULL' || x.code === 'OPEN') { await refresh(); drawApply(); toast(x.message); }
        else err.textContent = x.message;
      }
    });
  };
}

// ---------- 신청 완료 ----------
function share() {
  const url = location.href.split('#')[0];
  if (navigator.share && !window.DEMO) navigator.share({ title: '떡잎밴드 첫 공연', url }).catch(() => { });
  else copy(url, '링크를 복사했어요');
}
function drawDone() {
  const m = ME, wait = m.state === '대기';
  $('#v-done').innerHTML = `<div class="stack center"><img src="images/drum.webp" alt="" width="200" style="margin-top:20px"><h2 class="big bl">${wait ? '대기 신청이 들어왔어요!' : '신청이 들어왔어요!'}</h2>
    <p>${wait ? `지금 대기 <b>${m.waitNo}번째</b>예요. 자리가 나면 연락드릴게요.` : '입금이 확인되면 관람이 확정되고<br><b>추첨 번호(No)</b>가 나와요.'}</p>
    ${summary(m)}<a class="btn" href="#me">내 신청 확인하기</a><button type="button" class="btn o" id="share">일행에게 링크 보내기</button><a class="back" href="#main">공연 안내로</a></div>`;
  $('#share').onclick = share;
}
function summary(m) {
  const wait = m.state === '대기';
  let t = `<b>${esc(m.name)}</b> · ${esc(m.type)}<br>`;
  if (!wait) t += m.pay === '완료' ? `${won(m.amount)}원 · 입금자 ${esc(m.payer)}<br>` : m.pay === '아직' ? '아직 이체 전<br>' : `${esc(m.coveredBy)} 님이 같이 내줌<br>`;
  if (m.guests.length) t += '같이 낸 지인: ' + m.guests.map(g => `${esc(g.name)}(${g.applied ? '신청함' : '아직 신청 전'})`).join(', ') + '<br>';
  t += `상태 <b class="pu">${{ 확인중: m.pay === '아직' ? '입금 기다리는 중' : '입금 확인 중', 확정: '관람 확정', 대기: '대기 ' + m.waitNo + '번째', 취소: '취소됨', 만료: '입금 기한 지남' }[m.state]}</b>`;
  let x = '';
  if (m.state === '확인중' && m.pay === '아직') x = `<div style="text-align:left">${accountBox()}<p class="mu" style="margin-top:8px"><b>${esc(m.expires.slice(5, 16).replace('-', '/'))}</b>까지 입금해야 자리가 유지돼요.</p></div>`;
  if (m.state === '확인중' && m.pay === '대원이 대신' && !m.covered) x = `<p class="tip warn" style="text-align:left">아직 ${esc(m.coveredBy)} 님 신청서에 내 이름이 없어요. ${esc(m.coveredBy)} 님에게 "내 신청 확인"에서 이름을 적어달라고 해주세요.</p>`;
  return `<div class="box" style="text-align:left;line-height:1.85">${t}</div>${x}`;
}

// ---------- 내 신청 확인 + 방명록 ----------
let writing = false;
function drawMe() {
  const v = $('#v-me'), m = ME;
  if (writing && m?.state === '확정') return drawWrite();
  v.innerHTML = `<a class="back" href="#main">← 공연 안내로</a><h2 class="big bl">내 신청 확인</h2><form style="margin-top:14px"><div class="two"><div><label for="m-name">이름</label><input id="m-name" maxlength="20" value="${esc(m?.name)}"></div><div><label for="m-last4">전화 뒷 4자리</label><input id="m-last4" inputmode="numeric" maxlength="4" value="${esc(m?.last4)}"></div></div><p class="err" role="alert"></p><button class="btn">조회하기</button></form><div id="m-out" class="stack" style="margin-top:26px"></div>`;
  const find = async () => {
    $('.err', v).textContent = '';
    try { ME = (await api('lookup', { name: $('#m-name').value, last4: $('#m-last4').value })).me; result(); }
    catch (x) { $('.err', v).textContent = x.message; $('#m-out').innerHTML = ''; }
  };
  $('form', v).onsubmit = e => { e.preventDefault(); busy($('form button', v), find); };
  if (m) { result(); find(); }
}
function result() {
  const m = ME, o = $('#m-out'), i = S?.info || {};
  if (m.state === '확정') {
    o.innerHTML = `<div class="ticket"><b class="gr">관람 확정</b><strong>No. ${esc(m.no)}</strong><p>1부와 2부 사이 경품 추첨 번호예요.</p><hr><p><b>${esc(m.name)}</b><br>${esc(i.date)}<br>${esc(i.time)}<br>${esc(i.place)}</p></div>
      ${m.note ? `<div style="padding:0 16px">${noteHtml(m.note)}</div>` : ''}<button type="button" class="btn p" id="m-write">${m.note ? '방명록 고치기' : '방명록 남기기'}</button><p class="mu">입장할 때 이 화면을 보여주세요. 취소와 환불은 ${esc(i.refund)}까지 운영진에게 연락해 주세요.</p>`;
    $('#m-write').onclick = () => { writing = true; drawMe(); scrollTo(0, 0); };
    return;
  }
  o.innerHTML = summary(m);
  const can = (m.state === '확인중' && m.pay !== '대원이 대신') || (m.state === '만료' && S?.seats.left > 0);
  if (m.state === '만료') o.innerHTML += `<p class="tip warn">입금 기한이 지나 자리가 풀렸어요. 이미 입금했다면 ${can ? '아래에서 알려주세요.' : '운영진에게 연락해 주세요.'}</p>`;
  if (!can || !S) return;
  o.insertAdjacentHTML('beforeend', `<details class="box" ${m.pay === '아직' ? 'open' : ''}><summary style="font-weight:700;min-height:28px;cursor:pointer">${m.pay === '아직' ? '이체했다고 알리기' : '입금 정보, 같이 낸 지인 고치기'}</summary><form style="margin-top:14px">${payFields(m.type === '대원', m)}<p class="err" role="alert"></p><button class="btn">${m.pay === '아직' ? '이체했어요' : '저장하기'}</button></form></details>`);
  const f = $('form', o); wirePay(f, m);
  f.onsubmit = e => {
    e.preventDefault();
    busy($('button.btn', f), async () => {
      try { ME = (await api('pay', { name: m.name, last4: m.last4, ...payData(f) })).me; toast('저장했어요'); refresh(); result(); }
      catch (x) { $('.err', f).textContent = x.message; }
    });
  };
}
function drawWrite() {
  const v = $('#v-me'), m = ME, n = m.note || { text: '', name: m.name, color: 0 };
  v.innerHTML = `<button type="button" class="back" style="border:0;background:none;padding:0" id="w-back">← 내 신청으로</button><h2 class="big pu">방명록 남기기</h2><p class="mu">No. ${esc(m.no)} ${esc(m.name)} 님</p>
    <form style="margin-top:14px"><div><label for="w-text">떡잎밴드에게 한마디</label><textarea id="w-text" class="memo c${Number(n.color)}" maxlength="100">${esc(n.text)}</textarea><p class="mu" style="text-align:right" id="w-n"></p></div>
    <fieldset><legend>메모지 색</legend><div class="colors">${['노랑', '보라', '파랑', '분홍', '초록'].map((t, i) => `<label><input type="radio" name="color" value="${i}" aria-label="${t}" ${i === n.color ? 'checked' : ''}><span class="c${i}"></span></label>`).join('')}</div></fieldset>
    <div><label for="w-nick">보여줄 이름</label><input id="w-nick" maxlength="12" value="${esc(n.name)}"></div><p class="err" role="alert"></p><button class="btn p">붙이기</button><p class="mu">한 사람당 한 장이고, 언제든 고칠 수 있어요. 이름과 내용은 모두에게 보여요.</p></form>`;
  const f = $('form', v), t = $('#w-text'), cnt = () => $('#w-n').textContent = `${t.value.length} / 100자`;
  t.oninput = cnt; cnt();
  f.querySelectorAll('[name=color]').forEach(r => r.onchange = () => t.className = 'memo c' + r.value);
  $('#w-back').onclick = () => { writing = false; drawMe(); };
  f.onsubmit = e => {
    e.preventDefault();
    busy($('button.btn', f), async () => {
      try { ME = (await api('guestbook', { name: m.name, last4: m.last4, text: t.value, nick: $('#w-nick').value, color: Number($('[name=color]:checked', f).value) })).me; writing = false; await refresh(); toast('방명록에 붙였어요'); drawMe(); }
      catch (x) { $('.err', f).textContent = x.message; }
    });
  };
}
addEventListener('hashchange', () => { if (location.hash !== '#me') writing = false; });
addEventListener('DOMContentLoaded', () => { route(); refresh(); });
