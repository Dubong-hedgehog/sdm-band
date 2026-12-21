// 운영진 화면: 주소 뒤에 #admin 을 붙여 들어갑니다. 비밀번호는 서버(Apps Script)에서 검사합니다.
(() => {
  let token = '', A = null, tab = '신청 관리', filter = '전체', find = '';
  try { token = sessionStorage.getItem('tteok') || ''; } catch { }
  const save = t => { token = t; try { sessionStorage.setItem('tteok', t); } catch { } };
  const root = () => $('#v-admin');
  const adm = async (a, d) => {
    try { return await api('admin.' + a, { token, ...d }); }
    catch (e) { if (e.code === 'LOGIN') { save(''); loginView(); } throw e; }
  };
  // 확인창 (inputs를 주면 입력창이 됨)
  function ask(text, yes, inputs = []) {
    return new Promise(ok => {
      const d = $('#ask');
      d.innerHTML = `<form method="dialog" class="stack"><p>${esc(text)}</p>${inputs.map((i, k) => `<div><label for="q${k}">${esc(i.label)}</label><input id="q${k}" value="${esc(i.value)}" ${i.num ? 'inputmode="numeric"' : ''}></div>`).join('')}<div class="two"><button class="btn o" type="button">닫기</button><button class="btn" value="y">${esc(yes)}</button></div></form>`;
      let r = null;
      $('.btn.o', d).onclick = () => d.close();
      $('form', d).onsubmit = e => { e.preventDefault(); r = inputs.map((_, k) => $('#q' + k, d).value); d.close(); };
      d.onclose = () => ok(r);
      d.showModal();
    });
  }
  async function load() { A = await adm('list'); draw(); }
  async function run(btn, a, d, done) {
    await busy(btn, async () => {
      try { const r = await adm(a, d); if (done) toast(typeof done === 'function' ? done(r) : done); await load(); refresh(); return r; }
      catch (e) {
        if (e.code === 'ASK') { if (await ask(e.message, '확인했어요')) return run(btn, a, { ...d, force: true }, done); }
        else toast(e.message);
      }
    });
  }
  window.drawAdmin = () => { if (!token) return loginView(); root().innerHTML = '<p>불러오는 중이에요…</p>'; load().catch(e => { if (token) root().innerHTML = `<p class="err">${esc(e.message)}</p>`; }); };
  function loginView() {
    root().innerHTML = `<div style="max-width:400px;margin:8vh auto 0"><h2 class="big">떡잎밴드 운영</h2><form style="margin-top:14px"><div><label for="a-pw">운영진 비밀번호</label><input id="a-pw" type="password" autocomplete="current-password"></div>${window.DEMO ? '<p class="tip">체험판 비밀번호는 <b>demo</b>예요.</p>' : ''}<p class="err" role="alert"></p><button class="btn">들어가기</button></form></div>`;
    $('form', root()).onsubmit = e => {
      e.preventDefault();
      busy($('button', root()), async () => {
        try { save((await api('login', { pw: $('#a-pw').value })).token); await load(); }
        catch (x) { const p = $('.err', root()); if (p) p.textContent = x.message; }
      });
    };
  }
  const on = (sel, fn) => root().querySelectorAll(sel).forEach(b => b.onclick = () => fn(b, A.rows.find(r => r.id === b.dataset.id)));
  function draw() {
    const v = root();
    v.innerHTML = `<div class="bar"><h2>떡잎밴드 운영</h2><div class="tabs">${['신청 관리', '입장 체크', '경품 추첨', '방명록', '설정'].map(t => `<button type="button" class="${t === tab ? 'on' : ''}">${t}</button>`).join('')}</div></div><div id="a-body"></div>`;
    v.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { tab = b.textContent; find = ''; draw(); });
    ({ '신청 관리': people, '입장 체크': door, '경품 추첨': raffle, '방명록': notes, '설정': config })[tab]($('#a-body'));
  }

  // ⑨ 신청 관리
  function people(b) {
    const fee = A.rows.filter(r => r.state === '확정').reduce((s, r) => s + r.amount, 0), gift = A.donations.reduce((s, d) => s + d.amount, 0);
    const order = { 확인중: 0, 만료: 1, 대기: 2, 확정: 3, 취소: 4 };
    const rows = [...A.rows].sort((x, y) => order[x.state] - order[y.state] || (x.state === '확정' ? y.no - x.no : x.at < y.at ? -1 : 1));
    const kinds = ['전체', '확인중', '확정', '대기', '만료', '취소'], cnt = k => k === '전체' ? A.rows.length : A.rows.filter(r => r.state === k).length;
    b.innerHTML = `<div class="stats"><div>확정<b class="pu">${A.seats.confirmed} / ${A.seats.max}</b></div><div>확인 중<b class="bl">${A.seats.pending}</b></div><div>대기<b style="color:var(--ink)">${A.seats.waiting}</b></div><div>참가비 ${won(fee)} + 기부 ${won(gift)}<b class="gr">${won(fee + gift)}원</b></div></div>
      <p class="mu">확인 중인 신청은 먼저 낸 순서예요. 통장의 입금 시각 순서대로 확인해 주세요. 참가비는 확정된 신청만 더해요.</p>
      <div class="chips">${kinds.filter(k => k === '전체' || cnt(k)).map(k => `<button type="button" class="sm ${k === filter ? 'b' : 'w'}" data-k="${k}">${k} ${cnt(k)}</button>`).join('')}<button type="button" class="sm w" id="re">새로고침</button></div>
      ${rows.filter(r => filter === '전체' || r.state === filter).map(card).join('') || '<p class="mu">아직 신청이 없어요.</p>'}
      <h2 class="gr">별도 기부</h2>${A.donations.map(d => `<div class="row door"><b>♡</b><div>${esc(d.name)} ${won(d.amount)}원<small>${esc(d.at.slice(5, 16))}</small></div><button type="button" class="sm w" data-del="${esc(d.id)}">지우기</button></div>`).join('')}<button type="button" class="sm" id="gift" style="margin-top:12px">기부 기록하기</button>`;
    b.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { filter = x.dataset.k; draw(); });
    $('#re').onclick = e => busy(e.target, load).catch(x => toast(x.message));
    on('.ok', (x, r) => run(x, 'confirm', { id: r.id }, q => `${r.name} 님 No. ${q.no}`));
    on('.up', async (x, r) => { if (await ask(`${r.name} 님에게 자리를 줄까요? ${r.phone}로 연락해서 "내 신청 확인"에 계좌가 나온다고 알려주세요.`, '자리 주기')) run(x, 'promote', { id: r.id }, '자리를 잡아뒀어요'); });
    on('.un', async (x, r) => { if (await ask(`${r.name} 님의 확정을 되돌릴까요? No. ${r.no}은(는) 다음 확정자에게 갈 수 있어요.`, '되돌리기')) run(x, 'undo', { id: r.id }, '되돌렸어요'); });
    on('.no', async (x, r) => { if (await ask(`${r.name} 님의 신청을 취소할까요? 이미 입금했다면 환불은 직접 해주세요.`, '신청 취소')) run(x, 'cancel', { id: r.id }, '취소했어요'); });
    on('.ed', async (x, r) => { const a = await ask(`${r.name} 님의 실제 입금 내용`, '저장', [{ label: '입금자명', value: r.payer }, { label: '금액(원)', value: r.amount || '', num: 1 }]); if (a) run(x, 'edit', { id: r.id, payer: a[0], amount: Number(a[1].replace(/\D/g, '')) }, '저장했어요'); });
    $('#gift').onclick = async e => { const a = await ask('신청 없이 기부한 분', '기록하기', [{ label: '이름', value: '' }, { label: '금액(원)', value: '', num: 1 }]); if (a) run(e.target, 'addDonation', { name: a[0], amount: Number(a[1].replace(/\D/g, '')) }, '기록했어요'); };
    b.querySelectorAll('[data-del]').forEach(x => x.onclick = async () => { if (await ask('이 기부 기록을 지울까요?', '지우기')) run(x, 'delDonation', { id: x.dataset.del }, '지웠어요'); });
  }
  function card(r) {
    const id = `data-id="${esc(r.id)}"`, live = r.state === '확인중' || r.state === '만료';
    let info = r.state === '대기' ? `연락처 ${esc(r.phone)}` : r.pay === '완료' ? `<b>${won(r.amount)}원</b> · 입금자 ${esc(r.payer)}` : r.pay === '아직' ? (r.state === '만료' ? '기한 안에 입금 소식 없음' : `미이체 · ${esc(r.expires.slice(5, 16))}까지`) : `${esc(r.coveredBy)} 님이 같이 냄`;
    if (r.pay === '대원이 대신') info += r.match ? `<small class="gr" style="color:var(--gr)">신청서와 일치: ${esc(r.match.payer)} ${won(r.match.amount)}원</small>` : `<small class="err" style="color:var(--re)">${esc(r.coveredBy)} 님 신청서에 이름 없음</small>`;
    if (r.guests.length) info += `<small>지인 몫 포함: ${r.guests.map(g => esc(g.name) + (g.applied ? '' : '(신청 전)')).join(', ')}</small>`;
    return `<div class="row"><b>${r.no || '–'}</b><div><strong>${esc(r.name)}</strong> <span class="mu">${esc(r.last4)}</span><small>${esc(r.type)} · ${esc(r.at.slice(5, 16))}</small></div><div class="info">${info}</div><div class="do">
      ${live ? `<button type="button" class="sm b ok" ${id}>입금 확인</button><button type="button" class="sm w ed" ${id}>수정</button><button type="button" class="sm w no" ${id}>취소</button>` : ''}
      ${r.state === '대기' ? `<button type="button" class="sm b up" ${id}>자리 주기</button><button type="button" class="sm w no" ${id}>취소</button>` : ''}
      ${r.state === '확정' ? `<button type="button" class="sm w ed" ${id}>수정</button><button type="button" class="sm w un" ${id}>되돌리기</button><button type="button" class="sm w no" ${id}>취소</button>` : ''}
      ${r.state === '취소' ? '<span class="mu">취소됨</span>' : ''}</div></div>`;
  }

  // ⑩ 입장 체크
  function door(b) {
    const ok = A.rows.filter(r => r.state === '확정').sort((x, y) => x.no - y.no);
    b.innerHTML = `<p style="margin:14px 0">입장 <b>${ok.filter(r => r.inAt).length}</b> / 확정 ${ok.length}</p><input id="a-find" placeholder="이름 또는 No 검색" aria-label="이름 또는 No 검색" value="${esc(find)}"><div id="a-list"></div>`;
    const l = () => {
      $('#a-list').innerHTML = ok.filter(r => !find || String(r.no) === find || r.name.includes(find)).map(r => `<div class="row door"><b>${r.no}</b><strong>${esc(r.name)}</strong><button type="button" class="sm ${r.inAt ? 'g' : 'w'} in" data-id="${esc(r.id)}">${r.inAt ? '입장 완료' : '입장'}</button></div>`).join('') || '<p class="mu" style="margin-top:14px">해당하는 사람이 없어요.</p>';
      on('.in', (x, r) => run(x, 'checkin', { id: r.id, on: !r.inAt }));
    };
    $('#a-find').oninput = e => { find = e.target.value.trim(); l(); };
    l();
  }

  // ⑪ 경품 추첨
  function raffle(b) {
    const pool = A.rows.filter(r => r.state === '확정' && r.inAt), win = pool.filter(r => r.win).sort((x, y) => x.win - y.win), nth = i => ['첫', '두', '세', '네', '다섯'][i] ? ['첫', '두', '세', '네', '다섯'][i] + ' 번째' : i + 1 + '번째';
    b.innerHTML = `<div class="raffle"><h2 style="font-size:40px;margin:0">경품 추첨</h2><p>입장한 ${pool.length}명 중 ${A.prizes}명</p>${[...Array(A.prizes)].map((_, i) => `<div class="card" data-i="${i}"><h3>${nth(i)} 당첨</h3><strong ${win[i] ? '' : 'class="re" style="color:var(--re)"'}>${win[i] ? 'No. ' + win[i].no : '?'}</strong><p style="font-weight:700;font-size:18px">${win[i] ? esc(win[i].name) + ' 님' : '&nbsp;'}</p></div>`).join('')}${win.length < A.prizes ? `<button type="button" class="btn" id="draw">${nth(win.length)} 뽑기</button>` : ''}</div>${win.length ? '<p class="center" style="margin-top:14px"><button type="button" class="sm w" id="redo">처음부터 다시 뽑기</button></p>' : ''}`;
    if ($('#draw')) $('#draw').onclick = e => busy(e.target, async () => {
      try {
        const r = await adm('draw'), box = $(`.card[data-i="${r.win - 1}"] strong`), nos = pool.map(p => p.no);
        if (!matchMedia('(prefers-reduced-motion:reduce)').matches) for (let i = 0; i < 26; i++) { box.textContent = 'No. ' + nos[Math.floor(Math.random() * nos.length)]; await new Promise(k => setTimeout(k, 40 + i * i * .45)); }
        await load();
      } catch (x) { toast(x.message); }
    });
    if ($('#redo')) $('#redo').onclick = async e => { if (await ask('지금까지 뽑은 결과를 지우고 다시 뽑을까요?', '다시 뽑기')) run(e.target, 'resetDraw'); };
  }

  // 방명록 관리
  function notes(b) {
    const l = A.rows.filter(r => r.note && r.state === '확정').sort((x, y) => x.no - y.no);
    b.innerHTML = l.map(r => `<div class="row door"><b>${r.no}</b><div>${esc(r.note.text)}<small>${esc(r.note.name)}${r.note.name !== r.name ? ` (${esc(r.name)})` : ''}${r.note.hidden ? ' · 숨김' : ''}</small></div><button type="button" class="sm w hi" data-id="${esc(r.id)}">${r.note.hidden ? '다시 보이기' : '숨기기'}</button></div>`).join('') || '<p class="mu" style="margin-top:16px">아직 방명록이 없어요.</p>';
    on('.hi', (x, r) => run(x, 'hide', { id: r.id, on: !r.note.hidden }));
  }

  // 설정
  function config(b) {
    b.innerHTML = `<form style="margin-top:16px"><div class="set">${A.settings.map((s, i) => `<div><label for="s${i}">${esc(s.key)}</label><input id="s${i}" value="${esc(s.value)}"><small class="mu">${esc(s.help)}</small></div>`).join('')}</div><button class="btn">저장하기</button></form>`;
    $('form', b).onsubmit = e => { e.preventDefault(); run($('.btn', b), 'saveSettings', { values: Object.fromEntries(A.settings.map((s, i) => [s.key, $('#s' + i).value])) }, '저장했어요. 관객 화면에 바로 반영돼요.'); };
  }
})();
