/* 狼人殺規則引擎。伺服器（Supabase Edge Function）和測試共用同一份；網頁只用到角色表、預設配置和檢查。
   整局狀態只存在伺服器，每支手機拿到的是 view() 算出來的「他該知道的部分」。 */
export const ROLES = ['狼人','狼王','白狼王','隱狼','狼美人','預言家','女巫','獵人','騎士','守衛','白癡','守墓人','烏鴉','禁言長老','熊','平民'];
const WOLVES = ['狼人','狼王','白狼王','隱狼','狼美人'];
export const side = r => WOLVES.includes(r) ? 'w' : r === '平民' ? 'p' : 'g';
export const pack = r => side(r) === 'w' && r !== '隱狼';
export const preset = n => { const o = {}, add = (k, c = 1) => { if (c > 0) o[k] = (o[k] || 0) + c }, w = Math.floor(n / 3), k = n >= 15 ? 2 : n >= 10 ? 1 : 0,
  gods = ['預言家', '女巫', ...(n >= 10 ? ['獵人', '騎士'] : n >= 8 ? ['騎士'] : []), ...(n >= 13 ? ['守衛'] : []), ...(n >= 16 ? ['白癡'] : [])];
  add('狼人', w - k); if (k) add('狼王'); if (k > 1) add('白狼王'); gods.forEach(x => add(x)); add('平民', n - w - gods.length); return o };
export const RULES = { sec: 60, nsec: 45, vsec: 30, words: 'std', tie: 'again', showv: 1, deadsee: 0, heal: 'first', both: 'die', rev: 0, win: 'edge', sher: 0, vote: 'hand' };
const OPT = { sec: [30, 60, 90, 120], nsec: [30, 45, 60, 90], vsec: [20, 30, 45, 60], words: ['std', 'all', 'none'], tie: ['again', 'none'], showv: [1, 0], deadsee: [0, 1], heal: ['first', 'always', 'never'], both: ['die', 'live'], rev: [0, 1], win: ['edge', 'city'], sher: [0, 1], vote: ['hand', 'phone'] };
export const badCfg = c => { const sum = f => ROLES.reduce((a, r) => a + (f(r) ? c.roles[r] || 0 : 0), 0), t = sum(() => 1), w = sum(r => side(r) === 'w');
  return t !== c.n ? `角色有 ${t} 張，但有 ${c.n} 位玩家，要一樣才行。` : !sum(pack) ? '除了隱狼，至少還要有一隻狼。' : w >= c.n - w ? '狼太多了，要比好人少。' : !sum(r => side(r) === 'p') || !sum(r => side(r) === 'g') ? '平民和神職都至少要有一位，不然狼人一開始就贏了。' : '' };
export const badName = v => !v ? '請先填名字，讓大家知道你是誰。' : [...v].length > 6 ? '名字最多 6 個字。' : !/\p{L}/u.test(v) ? '名字不能只有符號或數字。' : '';
const no = m => { throw { say: m } };
const rnd = n => { const a = new Uint32Array(1), top = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n };
const cleanCfg = c => { const o = { n: Math.min(18, Math.max(6, c?.n | 0)), roles: {} }; for (const r of ROLES) { const v = Math.min(['狼人', '平民'].includes(r) ? 12 : 1, Math.max(0, c?.roles?.[r] | 0)); if (v) o.roles[r] = v } for (const k in OPT) o[k] = OPT[k].includes(c?.[k]) ? c[k] : RULES[k]; return o };

/* ---- 小工具 ---- */
const P = (R, n) => R.ps.find(x => x.no === n), nm = (R, n) => `${n}號${P(R, n).name}`, list = (R, a) => a.map(n => nm(R, n)).join('、');
const alive = R => R.ps.filter(x => x.no && x.alive).sort((a, b) => a.no - b.no), ai = R => !R.god;
/* 要念出來的話只叫名字，不念座位號 */
const bare = (R, t) => t.replace(/(\d+)號/g, (m, n, i) => { const p = P(R, +n); return p && t.startsWith(p.name, i + m.length) ? '' : m });
/* 競選警長在公布第一夜結果之前，算第 1 天 */
const dayOf = g => g.day + (g.el ? 1 : 0);
const say = (R, t) => { R.G.say = { i: (R.G.say?.i || 0) + 1, t: bare(R, t) } }, ev = (R, t) => R.G.ev.push({ d: dayOf(R.G), t }), tell = (R, t) => { ev(R, t); R.G.buf = (R.G.buf || '') + t };
const phase = (R, ph, sec, now) => { const g = R.G; g.ph = ph; g.at = now; g.dl = sec && (!R.solo || (R.solo === 2 && ph === 'talk')) ? now + sec * 1000 : null; g.id = (g.id || 0) + 1 };

/* ---- 發牌與夜晚 ---- */
function deal(R, now) { const d = Object.entries(R.cfg.roles).flatMap(([r, c]) => Array(c).fill(r)); for (let i = d.length - 1; i > 0; i--) { const j = rnd(i + 1);[d[i], d[j]] = [d[j], d[i]] }
  R.ps.forEach(p => { p.alive = true; p.rev = false; p.ready = false; p.role = p.no ? d[p.no - 1] : null });
  R.G = { day: 0, ev: [], used: {}, last: {}, hist: { seer: [], grave: [] }, nt: {} }; phase(R, 'deal', 0, now); say(R, '請大家看自己的身份牌，記住後按「記住了」。') }
function night(R, now) { const g = R.G; g.last = { guard: g.nt.guard, curse: g.nt.curse, mute: g.nt.mute }; g.nt = { kill: null }; g.act = {}; g.step = 'a'; g.tie = null; phase(R, 'night', ai(R) ? R.cfg.nsec : 0, now); say(R, '天黑了。請大家看手機，選好後按確定。') }
/* 今晚第一步每個人的工作；沒有技能的人也有一題，畫面才會一樣 */
const jobOf = (R, p) => { const g = R.G; if (g.step === 'b') return p.role === '女巫' ? 'witch' : 'idle';
  if (pack(p.role) || (p.role === '隱狼' && !alive(R).some(x => pack(x.role)))) return p.role === '狼美人' && g.act[p.no]?.w ? 'charm' : 'wolf';
  return { '預言家': 'seer', '守衛': 'guard', '烏鴉': 'curse', '禁言長老': 'mute' }[p.role] || 'idle' };
const optsOf = (R, p, j) => alive(R).filter(x => j === 'wolf' ? x.role !== '狼美人' : j === 'seer' || j === 'charm' || j === 'witch' || j === 'idle' ? x.no !== p.no : x.no !== R.G.last[j]).map(x => x.no);
const healOk = (R, p) => { const g = R.G; return !!g.nt.kill && !g.used.heal && (g.nt.kill !== p.no || R.cfg.heal === 'always' || (R.cfg.heal === 'first' && g.day === 0)) };
const nightDone = (R, p) => !!R.G.act[p.no]?.ok;
/* 被拒絕的動作不能留下任何痕跡 */
function nightAct(R, p, a) { if (!p.alive) no('你已經出局了。'); const had = p.no in R.G.act; try { nightDo(R, p, a) } catch (e) { if (!had) delete R.G.act[p.no]; throw e } }
function nightDo(R, p, a) { const g = R.G, j = jobOf(R, p), s = g.act[p.no] = g.act[p.no] || {}, to = a.to === undefined ? undefined : a.to | 0;
  if (j === 'wolf') { if (to !== undefined && to !== g.nt.pick) { if (to && !optsOf(R, p, j).includes(to)) no('不能選這個人。'); g.nt.pick = to; for (const x of alive(R)) if (g.act[x.no] && jobOf(R, x).match(/wolf|charm/)) { g.act[x.no].w = 0; g.act[x.no].ok = 0 } }
    if (a.ok) { if (g.nt.pick === undefined) no('先選一個人，或選空刀。'); s.w = 1; if (p.role !== '狼美人') s.ok = 1 } return }
  if (s.ok) no('你已經按過確定了。');
  if (j === 'witch') { if (a.act === 'heal' && !healOk(R, p)) no('現在不能用解藥。'); if (a.act === 'poison' && (g.used.poison || !optsOf(R, p, j).includes(to))) no('請選要毒的人。'); if (!['heal', 'poison', 'none'].includes(a.act)) no('請先選要不要用藥。'); Object.assign(s, { act: a.act, to: a.act === 'poison' ? to : 0, ok: 1 }); return }
  if (s.res) { s.ok = 1; return }
  if (to && !optsOf(R, p, j).includes(to)) no('不能選這個人。'); s.to = to || 0;
  if (j === 'seer' && s.to) { s.res = side(P(R, s.to).role) === 'w' && pack(P(R, s.to).role) ? '狼人' : '好人'; g.hist.seer.push({ d: g.day + 1, no: s.to, res: s.res }); if (a.as) s.ok = 1; return } s.ok = 1 }
function endStep(R, now) { const g = R.G, nt = g.nt, who = r => alive(R).find(x => x.role === r), got = r => { const p = who(r), s = p && g.act[p.no]; return s?.ok && s.to || null };
  if (g.step === 'a') { nt.kill = nt.pick || null; nt.guard = got('守衛'); nt.curse = got('烏鴉'); nt.mute = got('禁言長老'); nt.charm = got('狼美人'); if (R.cfg.roles['女巫']) { g.step = 'b'; g.act = {}; phase(R, 'night', ai(R) ? R.cfg.nsec : 0, now); say(R, '女巫請決定要不要用藥。其他人也請按確定。'); return } }
  const w = who('女巫'), s = w && g.act[w.no]; if (s?.ok && g.step === 'b') { if (s.act === 'heal') { nt.saved = true; g.used.heal = true } if (s.act === 'poison') { nt.poison = s.to; g.used.poison = true } }
  const d = {}; if (nt.kill) { const a = nt.guard === nt.kill, b = !!nt.saved; if (a && b ? R.cfg.both === 'die' : !a && !b) d[nt.kill] = 'knife' } if (nt.poison) d[nt.poison] = 'poison'; nt.dead = d;
  if (ai(R)) return morning(R, now); phase(R, 'check', 0, now); say(R, '夜晚結束了，請先確認結果再公布。') }
/* ---- 警長（規則選項，預設沒有）。第一夜結束先競選，選完才公布死訊 ---- */
const morning = (R, now) => { const g = R.G; if (!R.cfg.sher || g.day || g.eld) return dawn(R, now); g.eld = 1; g.el = { run: {}, c: [], all: [], re: 0 }; phase(R, 'run', ai(R) ? R.cfg.vsec : 0, now); say(R, R.god && R.cfg.vote === 'hand' ? '先選警長。想競選的人請舉手。' : '先選警長。想競選的人請按「上警」。') };
function closeEl(R, n, t, now) { const g = R.G; if (t) tell(R, t); g.sh = n || null; g.el = null; g.tie = null; dawn(R, now) }
function endRun(R, now) { const g = R.G, A = alive(R).map(x => x.no), c = A.filter(n => g.el.run[n]); if (!c.length) return closeEl(R, 0, '沒有人上警，這局沒有警長。', now); if (c.length === A.length) return closeEl(R, 0, '所有人都上警，沒有人可以投票，這局沒有警長。', now); if (c.length === 1) return closeEl(R, c[0], `只有${nm(R, c[0])}上警，直接當選警長。`, now);
  g.el.c = c; g.el.all = [...c]; const k = rnd(c.length); tell(R, `上警的有${list(R, c)}。`); g.turns = [...c.slice(k), ...c.slice(0, k)].map(n => ({ no: n })); g.ti = 0; g.tthen = 'vote'; turn(R, now) }
function quit(R, p, now) { const g = R.G; g.el.c = g.el.c.filter(n => n !== p.no); g.undo = null; tell(R, `${nm(R, p.no)}退水。`); if (g.el.c.length === 1) return closeEl(R, g.el.c[0], `只剩${nm(R, g.el.c[0])}，直接當選警長。`, now); if (g.turns[g.ti].no === p.no) { g.ti++; turn(R, now) } }
function endBadge(R, now) { const g = R.G, to = g.bto && P(R, g.bto).alive ? g.bto : 0; tell(R, to ? `${nm(R, g.sh)}把警徽交給${nm(R, to)}。` : `${nm(R, g.sh)}撕掉警徽，之後沒有警長。`); g.sh = to || null; flow(R, g.then, now) }
/* 警長選從哪一邊開始，自己最後講 */
const ring = (R, d) => { const g = R.G, N = R.cfg.n, o = []; for (let i = 1; i <= N; i++) { const x = ((g.sh - 1 + d * i) % N + N) % N + 1; if (P(R, x).alive && x !== g.muted) o.push(x) } return o };
function dawn(R, now) { const g = R.G, nt = g.nt, d = Object.keys(nt.dead).map(Number).sort((a, b) => a - b); g.day++; g.q = []; g.undo = null; g.deaths = d; d.forEach(n => kill(R, n, nt.dead[n], now)); g.night = true;
  const b = R.ps.find(x => x.role === '熊'); g.bear = null; if (b?.alive) { const L = alive(R), i = L.indexOf(b); g.bear = [1, -1].some(q => pack(L[(i + q + L.length) % L.length].role)) }
  g.muted = nt.mute && P(R, nt.mute).alive ? nt.mute : null; phase(R, 'dawn', 0, now); const t = (d.length ? `昨晚出局的是${list(R, d)}。` : '昨晚是平安夜，沒有人出局。') + (g.bear === true ? '熊叫了。' : g.bear === false ? '熊沒有叫。' : '') + (g.muted ? `${nm(R, g.muted)}今天被禁言。` : ''); ev(R, t); say(R, '天亮了。' + t) }

/* ---- 出局與後續 ---- */
function kill(R, n, cause) { const p = P(R, n), g = R.G; if (!p.alive) return; p.alive = false; p.cause = cause; if (R.cfg.rev || cause === 'boom' || cause === 'duel') p.rev = true; if (cause !== 'boom' && cause !== 'duel') (g.q = g.q || []).push(n);
  if (p.role === '狼美人' && ['vote', 'shot'].includes(cause) && g.nt.charm && P(R, g.nt.charm).alive) { tell(R, `${nm(R, g.nt.charm)}跟著出局。`); g.also = [...(g.also || []), g.nt.charm]; kill(R, g.nt.charm, 'charm') } }
const gun = p => p.role === '獵人' ? !['poison', 'charm'].includes(p.cause) : p.role === '狼王' ? ['vote', 'knife', 'shot'].includes(p.cause) : false;
function flow(R, then, now) { const g = R.G; g.then = then; if (g.q?.length) { g.act = {}; phase(R, 'after', ai(R) ? 25 : 0, now); say(R, `請${list(R, g.q)}看手機，處理出局。`); return } const w = win(R); if (w) return end(R, w, now);
  if (g.sh && !P(R, g.sh).alive) { delete g.bto; phase(R, 'badge', ai(R) ? 25 : 0, now); return say(R, `請${nm(R, g.sh)}決定警徽要交給誰。`) }
  if (then === 'talk') return startTalk(R, now); if (then === 'night') return night(R, now); if (then === 'back') { g.ph = 'talk'; g.id++; g.at = now; if (!P(R, g.turns[g.ti].no).alive && !g.turns[g.ti].last) { g.ti++; return turn(R, now) } g.dl = R.solo === 1 ? null : now + Math.max(5000, g.rest); say(R, `請${nm(R, g.turns[g.ti].no)}繼續發言。`); return }
  if (then === 'words') { if (R.cfg.words === 'none') return night(R, now); g.turns = [{ no: g.voted, last: 1 }]; g.ti = 0; g.tthen = 'night'; return turn(R, now) } }
function endAfter(R, now) { const g = R.G, q = g.q; g.q = []; for (const n of q.sort((a, b) => a - b)) { const s = g.act[n], p = P(R, n); if (s?.to && gun(p) && P(R, s.to).alive) { tell(R, `${nm(R, n)}開槍，帶走${nm(R, s.to)}。`); g.shot = [...(g.shot || []), { by: n, to: s.to, id: g.id }]; kill(R, s.to, 'shot') } } flow(R, g.then, now) }
function win(R) { const L = alive(R), c = k => L.filter(x => side(x.role) === k).length, w = c('w'), wolf = R.cfg.win === 'city' ? !(c('g') + c('p')) : !c('g') || !c('p'); return R.G.night ? (wolf ? 'w' : !w ? 'g' : '') : (!w ? 'g' : wolf ? 'w' : '') }
function end(R, w, now) { const g = R.G; g.win = w; g.fin = R.ps.filter(p => p.no).sort((a, b) => a.no - b.no).map(p => ({ no: p.no, name: p.name, role: p.role, alive: p.alive, cause: p.cause, ...(p.ai ? { ai: p.ai } : {}) })); phase(R, 'end', 0, now); const t = w === 'w' ? '遊戲結束，狼人陣營獲勝。' : '遊戲結束，好人陣營獲勝。'; ev(R, t); say(R, t) }

/* ---- 發言與投票 ---- */
function startTalk(R, now) { const g = R.G; if (g.sh && !g.dir && ring(R, 1).length > 2) { phase(R, 'order', ai(R) ? 20 : 0, now); return say(R, `請警長${nm(R, g.sh)}決定從哪一邊開始發言。`) }
  const dir = g.dir; g.dir = 0; const L = alive(R).map(x => x.no), N = R.cfg.n, s = g.deaths.length ? g.deaths[0] : rnd(N) + 1, ord = []; for (let i = 0; i < N; i++) { const x = (s + i) % N + 1; if (L.includes(x) && x !== g.muted) ord.push(x) } if (g.sh) ord.splice(0, 99, ...ring(R, dir || 1));
  g.night = false; const lw = R.cfg.words === 'all' || (R.cfg.words === 'std' && g.day === 1) ? g.deaths : []; g.turns = [...lw.map(n => ({ no: n, last: 1 })), ...ord.map(n => ({ no: n }))]; g.ti = 0; g.tthen = 'vote'; turn(R, now) }
function turn(R, now) { const g = R.G; while (g.ti < g.turns.length && !g.turns[g.ti].last && (!P(R, g.turns[g.ti].no).alive || (g.el && !g.el.c.includes(g.turns[g.ti].no)))) g.ti++; const t = g.turns[g.ti]; if (!t) return g.tthen === 'night' ? night(R, now) : vote(R, now); phase(R, 'talk', R.cfg.sec, now); say(R, `請${nm(R, t.no)}${t.last ? '講遺言' : '發言'}。`) }
const voters = R => { if (R.G.el) return alive(R).filter(x => !R.G.el.all.includes(x.no)).map(x => x.no); const L = alive(R).filter(x => !(x.role === '白癡' && x.rev)), t = R.G.tie, o = t ? L.filter(x => !t.includes(x.no)) : L; return (o.length ? o : L).map(x => x.no) };
function vote(R, now) { const g = R.G; if (g.el) g.tie = [...g.el.c]; if (g.tie) { g.tie = g.tie.filter(n => P(R, n).alive); if (!g.tie.length) return night(R, now) } g.votes = {}; phase(R, 'vote', ai(R) ? R.cfg.vsec : 0, now); say(R, g.el ? (R.god && R.cfg.vote === 'hand' ? `請沒上警的人一起比出要選${list(R, g.tie)}的哪一位當警長，三、二、一。` : `請沒上警的人投票選警長：${list(R, g.tie)}。`) : g.tie ? `請在${list(R, g.tie)}之中重新投票。` : R.god && R.cfg.vote === 'hand' ? '發言結束。請大家一起比出要投的人，三、二、一。' : '發言結束，請大家投票。') }
function tally(R, now) { const g = R.G, c = {}; for (const [k, v] of Object.entries(g.votes)) if (v) c[v] = (c[v] || 0) + (!g.el && +k === g.sh ? 1.5 : 1); const q = g.nt.curse; if (q && !g.tie && P(R, q).alive) c[q] = (c[q] || 0) + 1;
  const m = Math.max(0, ...Object.values(c)), top = Object.keys(c).map(Number).filter(n => c[n] === m).sort((a, b) => a - b), r = { cnt: c, votes: g.votes, out: null, tie: null, curse: q && !g.tie ? q : null }; let t;
  if (g.el) { r.el = 1; if (top.length === 1) { r.out = top[0]; t = `${nm(R, r.out)}當選警長。` } else { if (m) r.tie = top; r.again = !!m && !g.el.re && R.cfg.tie === 'again'; t = (m ? `${list(R, top)}平票，` : '沒有人投票，') + (r.again ? '請他們再發言，然後重新投票。' : '這局沒有警長。') } g.res = r; g.undo = null; phase(R, 'tally', 0, now); ev(R, t); return say(R, t) }
  if (!m) t = '沒有人被投票，今天沒有人出局。'; else if (top.length === 1) { r.out = top[0]; const p = P(R, r.out); r.idiot = p.role === '白癡' && !p.rev; t = r.idiot ? `${nm(R, r.out)}翻牌，是白癡，不用出局。` : `${nm(R, r.out)}被投票出局。` } else { r.again = !g.tie && R.cfg.tie === 'again'; r.tie = top; t = `${list(R, top)}平票，` + (r.again ? '請他們再發言，然後重新投票。' : '今天沒有人出局。') }
  g.res = r; g.undo = null; if (r.idiot) P(R, r.out).rev = true; phase(R, 'tally', 0, now); ev(R, t); say(R, t) }
function afterTally(R, now) { const g = R.G, r = g.res; if (g.el) { if (!r.again) return closeEl(R, r.out, '', now); g.el.c = [...r.tie]; g.el.re = 1; g.tie = [...r.tie]; g.turns = r.tie.map(n => ({ no: n })); g.ti = 0; g.tthen = 'vote'; return turn(R, now) } g.lynch = null; if (r.out && !r.idiot) { g.voted = r.out; g.hist.grave.push({ d: g.day, no: r.out, res: pack(P(R, r.out).role) ? '狼人' : '好人' }); g.q = []; kill(R, r.out, 'vote'); return flow(R, 'words', now) } if (r.tie && r.again) { g.tie = r.tie; g.turns = r.tie.map(n => ({ no: n })); g.ti = 0; g.tthen = 'vote'; return turn(R, now) } night(R, now) }
/* 白天技能：騎士決鬥、狼人自爆 */
const skillOf = (R, p) => { const g = R.G; if (g.ph !== 'talk' || !p?.alive || g.turns[g.ti]?.last) return null; if (g.el) return !g.el.re && g.el.c.includes(p.no) ? { k: 'quit', t: '退水', opts: null } : null; if (p.role === '騎士' && !g.used.duel) return { k: 'duel', t: '翻牌決鬥', opts: alive(R).filter(x => x !== p).map(x => x.no) }; if (p.role === '白狼王') return { k: 'boom', t: '自爆並帶走一人', opts: alive(R).filter(x => x !== p).map(x => x.no) }; if (['狼人', '狼王'].includes(p.role)) return { k: 'boom', t: '自爆', opts: null }; return null };
function skill(R, p, a, now) { const g = R.G, k = skillOf(R, p), to = a.to | 0; if (!k) no('現在沒有可以發動的技能。'); if (k.k === 'quit') return quit(R, p, now); if (k.opts && !k.opts.includes(to)) no('請先選一個人。'); g.rest = g.dl - now; g.q = []; g.undo = null;
  if (k.k === 'duel') { g.used.duel = true; p.rev = true; const t = P(R, to), w = side(t.role) === 'w'; if (w) kill(R, to, 'duel'); else kill(R, p.no, 'duel'); const x = `${nm(R, p.no)}是騎士，決鬥${nm(R, to)}。` + (w ? `${nm(R, to)}是狼人，出局，直接入夜。` : `${nm(R, to)}不是狼人，騎士出局。`); tell(R, x); return flow(R, w ? 'night' : 'back', now) }
  kill(R, p.no, 'boom'); let x = `${nm(R, p.no)}自爆，`; if (k.opts) { kill(R, to, 'take'); x += `帶走${nm(R, to)}，` } x += '直接入夜。'; tell(R, x); flow(R, 'night', now) }

/* ---- 往下走：上帝按下一步、大家都按完、或時間到 ---- */
function next(R, now) { const g = R.G; switch (g.ph) { case 'deal': return night(R, now); case 'night': return endStep(R, now); case 'check': return morning(R, now); case 'run': return endRun(R, now); case 'badge': return endBadge(R, now); case 'order': g.dir = 1; return startTalk(R, now); case 'dawn': return flow(R, 'talk', now); case 'after': return endAfter(R, now); case 'talk': g.ti++; return turn(R, now); case 'vote': return tally(R, now); case 'tally': return afterTally(R, now) } no('現在沒有下一步。') }
const afterDone = R => R.G.q.every(n => R.G.act[n]?.ok);
function auto(R, now) { const g = R.G; if (g.ph === 'deal' && ai(R) && R.ps.every(p => !p.no || p.ready)) next(R, now); else if (g.ph === 'night' && ai(R) && alive(R).every(p => nightDone(R, p))) next(R, now); else if (g.ph === 'after' && ai(R) && afterDone(R)) next(R, now); else if (g.ph === 'run' && ai(R) && alive(R).every(p => p.no in g.el.run)) next(R, now); else if (g.ph === 'badge' && ai(R) && g.bto !== undefined) next(R, now); else if (g.ph === 'vote' && ai(R) && voters(R).every(n => n in g.votes)) next(R, now) }

/* ---- 房間 ---- */
const seat = R => { const u = R.ps.map(p => p.no); for (let i = 1; i <= R.cfg.n; i++) if (!u.includes(i)) return i; return 0 }, playing = R => R.G && R.G.ph !== 'end';
const mix = (R, n) => { R.cfg.n = n; R.cfg.roles = preset(n) };
const compact = R => { R.ps.filter(p => p.no).sort((a, b) => a.no - b.no).forEach((p, i) => p.no = i + 1) };
export function act(R, pid, a, now) { const g = R.G, u = g?.undo; try { return doAct(R, pid, a, now) } catch (e) { if (g && R.G === g) g.undo = u; throw e } }
function doAct(R, pid, a, now) { const me = R.ps.find(p => p.id === pid), g = R.G, host = R.host === pid, god = R.god === pid, boss = host || god; if (!me) no('你不在這個房間。');
  const who = () => { if (a.as) { if (!god) no('只有上帝可以代按。'); return P(R, a.as | 0) || no('沒有這個座位。') } if (god) no('上帝沒有自己的身份。'); return me }, mark = () => { if (god) { const { undo, ...x } = g; g.undo = JSON.stringify({ G: x, ps: R.ps }) } }, target = () => R.ps.find(p => p.id === a.id) || no('找不到這個人。');
  if (!playing(R)) switch (a.op) {
    case 'cfg': { if (!host) no('只有房主可以改設定。'); const c = cleanCfg(a.cfg), e = badCfg(c), k = R.ps.filter(p => p.no).length; if (e) no(e); if (c.n < k) no(`已經有 ${k} 位玩家入座，人數不能更少。`); R.cfg = c; compact(R); return }
    case 'seat': { const n = a.no | 0, o = P(R, n); if (god) no('上帝不用入座。'); if (n < 1 || n > R.cfg.n || o) no('這個座位有人了。'); me.no = n; return }
    case 'swap': { if (!boss) no('只有房主或上帝可以換座位。'); const x = target(), y = P(R, a.no | 0); if (!x.no) no('上帝沒有座位。'); if (y) y.no = x.no; x.no = Math.min(R.cfg.n, Math.max(1, a.no | 0)); return }
    case 'kick': { if (!boss) no('只有房主或上帝可以請人離開。'); const t = target(); if (t.id === R.host || t.id === R.god) no('不能請這個人離開。'); R.ps = R.ps.filter(p => p !== t); if (R.ask?.to === t.id) R.ask = null; return }
    case 'leave': { if (god) no('你是上帝，先換人當上帝或改成 AI 上帝再離開。'); R.ps = R.ps.filter(p => p !== me); if (R.ask?.to === pid) R.ask = null; if (host && R.ps.length) R.host = (R.ps.find(p => p.id === R.god) || R.ps[0]).id; return }
    case 'aigod': { if (!boss) no('只有房主或上帝可以改。'); if (ai(R)) return; if (R.cfg.n >= 18) no('玩家最多 18 位，上帝沒有位子可以下來玩。'); const o = R.ps.find(p => p.id === R.god); mix(R, R.cfg.n + 1); R.god = null; o.no = seat(R); R.ask = null; return }
    case 'askgod': { if (!boss) no('只有房主或上帝可以改。'); const t = target(); if (t.id === R.god) no('他已經是上帝了。'); if (t.ai) no('AI 玩家不能當上帝，請選 AI 上帝。'); if (ai(R) && R.cfg.n <= 6) no('玩家至少要 6 位，再少一位就不能玩了。'); R.ask = { to: t.id, by: pid }; if (t.id === pid) return act(R, pid, { op: 'okgod', yes: 1 }, now); return }
    case 'okgod': { if (R.ask?.to !== pid) no('這個邀請已經取消了。'); R.ask = null; if (!a.yes) return; const o = R.ps.find(p => p.id === R.god); if (o) o.no = me.no; else mix(R, R.cfg.n - 1); me.no = 0; R.god = pid; compact(R); return }
    case 'noask': if (!boss) no('只有房主或上帝可以取消。'); R.ask = null; return;
    case 'lobby': if (!boss) no('請等房主或上帝開下一局。'); R.G = null; return;
    case 'start': { if (!(god || (ai(R) && host))) no(ai(R) ? '請房主按發牌。' : '請上帝按發牌。'); const e = badCfg(R.cfg), k = R.ps.filter(p => p.no).length; if (e) no(e); if (k < R.cfg.n) no(`還差 ${R.cfg.n - k} 位玩家。`); R.ask = null; return deal(R, now) } }
  if (a.op === 'name') { if (!boss && a.id !== pid) no('只有房主或上帝可以改別人的名字。'); const t = target(), v = String(a.name || '').trim(), e = badName(v); if (e) no(e); if (R.ps.some(p => p !== t && p.name === v)) no('這個名字有人用了。'); t.name = v; return }
  if (!playing(R)) no('現在不能這樣做。');
  if (a.at && a.at !== g.id) no('');  /* 按的時候畫面已經換了 */
  switch (a.op) {
    case 'ready': if (g.ph === 'deal') me.ready = true; break;
    case 'night': { if (g.ph !== 'night') no(''); const p = who(); mark(); nightAct(R, p, a); break }
    case 'after': { if (g.ph !== 'after') no(''); const p = who(); if (!g.q.includes(p.no)) no('現在不用你處理。'); const to = a.to | 0; if (to && (!gun(p) || !P(R, to)?.alive)) no('不能選這個人。'); mark(); g.act[p.no] = { to, ok: 1 }; break }
    case 'vote': { if (g.ph !== 'vote') no(''); const p = who(), to = a.to | 0; if (!voters(R).includes(p.no)) no('這次不能投票。'); if (!a.as && !p.ai && R.god && R.cfg.vote === 'hand') no('這局現場比就好，由上帝記票。'); if (to && (!P(R, to)?.alive || (g.tie && !g.tie.includes(to)))) no('不能投這個人。'); if (!a.as && p.no in g.votes) no('你已經投過了。'); mark(); g.votes[p.no] = to; break }
    case 'run': { if (g.ph !== 'run') no(''); const p = who(); if (!a.as && !p.ai && R.god && R.cfg.vote === 'hand') no('這局舉手就好，由上帝記。'); if (!a.as && p.no in g.el.run) no('你已經選過了。'); g.el.run[p.no] = a.to ? 1 : 0; break }
    case 'badge': { if (g.ph !== 'badge') no(''); const p = who(), to = a.to | 0; if (p.no !== g.sh) no('只有警長可以決定。'); if (!a.as && g.bto !== undefined) no('你已經選過了。'); if (to && !P(R, to)?.alive) no('不能選這個人。'); mark(); g.bto = to; break }
    case 'order': { if (g.ph !== 'order') no(''); if (who().no !== g.sh) no('只有警長可以決定。'); if (a.to !== 1 && a.to !== -1) no('請選一邊。'); mark(); g.dir = a.to; startTalk(R, now); break }
    case 'votes': { /* 上帝看手勢一次記完，直接開票 */ if (!god || g.ph !== 'vote') no('只有上帝可以記票。'); const vs = voters(R), ok = n => n === 0 || (P(R, n)?.alive && (!g.tie || g.tie.includes(n))); for (const [k, x] of Object.entries(a.v || {})) if (vs.includes(+k) && ok(x)) g.votes[k] = x; next(R, now); break }
    case 'done': if (g.ph !== 'talk' || (!god && g.turns[g.ti].no !== me.no)) no('還沒輪到你。'); if (a.t !== undefined) (g.sp = g.sp || []).push({ d: dayOf(g), no: g.turns[g.ti].no, last: g.turns[g.ti].last, tie: g.tie ? 1 : 0, ...(g.el ? { el: 1 } : {}), t: String(a.t).trim().slice(0, 600) }); next(R, now); break;
    case 'add': if (!god || g.ph !== 'talk') no('只有上帝可以加時。'); g.dl = Math.max(now, g.dl) + 30000; break;
    case 'skill': skill(R, who(), a, now); break;
    case 'next': if (god) { if (!['dawn', 'talk', 'tally'].includes(g.ph)) mark(); next(R, now); break } if (!ai(R) || !['dawn', 'tally'].includes(g.ph)) no('請等上帝按下一步。'); if (!R.solo && now - g.at < 2500) no('先讓大家看一下結果。'); next(R, now); break;
    case 'undo': if (!god || !g.undo) no('沒有可以復原的步驟。'); { const u = JSON.parse(g.undo); R.G = u.G; R.G.id = g.id + 1; R.ps = u.ps.map(p => ({ ...p, name: R.ps.find(x => x.id === p.id)?.name || p.name })) } break;
    case 'stop': if (!boss) no('只有房主或上帝可以結束這局。'); R.G = null; return;
    case 'tick': if (!ai(R) || !g.dl || now < g.dl + 400) no(''); next(R, now); break;
    default: no('現在不能這樣做。') }
  if (R.G) auto(R, now); const G = R.G; if (G?.buf) { G.news = { i: (G.news?.i || 0) + 1, t: bare(R, G.buf), at: G.id }; G.buf = '' } }

/* ---- 每支手機看得到的內容。要保密的東西只在這裡決定 ---- */
function info(R, p) { const g = R.G, o = [], N = n => `${n} 號 ${P(R, n).name}`, L = f => R.ps.filter(x => x.no && x !== p && f(x.role)).sort((a, b) => a.no - b.no).map(x => N(x.no)).join('、') || '沒有', r = p.role;
  if (pack(r)) { o.push('隊友：' + L(pack)); if (R.cfg.roles['隱狼']) o.push('還有一隻隱狼，你不知道是誰') } if (r === '隱狼') o.push('狼隊：' + L(pack));
  if (r === '狼美人' && g.nt.charm) o.push('魅惑了 ' + N(g.nt.charm)); if (r === '預言家') g.hist.seer.forEach(x => o.push(`第 ${x.d} 夜：${N(x.no)} 是${x.res}`)); if (r === '女巫') o.push(`解藥${g.used.heal ? '用掉了' : '還在'}，毒藥${g.used.poison ? '用掉了' : '還在'}`);
  const l = k => g.nt[k] || g.last[k]; if (r === '守衛' && l('guard')) o.push('上次守了 ' + N(l('guard'))); if (r === '烏鴉' && l('curse')) o.push('上次詛咒了 ' + N(l('curse'))); if (r === '禁言長老' && l('mute')) o.push('上次禁言了 ' + N(l('mute')));
  if (r === '守墓人') g.hist.grave.forEach(x => o.push(`第 ${x.d} 天出局的 ${N(x.no)} 是${x.res}`)); if (r === '騎士') o.push(g.used.duel ? '決鬥用掉了' : '決鬥還沒用'); return o }
export function view(R, pid) { const me = R.ps.find(p => p.id === pid); if (!me) return { gone: 1 }; const g = R.G, god = R.god === pid, over = g?.ph === 'end', all = god || over || (R.cfg.deadsee && g && me.no && !me.alive);
  const wolfish = g && me.role && side(me.role) === 'w', V = { code: R.code, cfg: R.cfg, host: R.host, god: R.god, ask: R.ask || null, me: { id: pid, no: me.no, name: me.name, god, host: R.host === pid },
    ps: R.ps.map(p => ({ id: p.id, no: p.no, name: p.name, ...(p.ai ? { ai: p.ai } : {}), ...(g && p.no ? { alive: p.alive, ...(all || p.rev || p === me ? { role: p.role } : {}), ...(wolfish && p !== me && pack(p.role) ? { mate: 1 } : {}) } : {}) })) }; if (!g) return { ...V, ph: 'lobby' };
  const A = alive(R), o = { ...V, ph: g.ph, id: g.id, day: dayOf(g), dl: g.dl, sh: g.sh || null, ...(g.el ? { el: { c: g.el.c, all: g.el.all, re: g.el.re } } : {}), say: g.say, ev: g.ev, ...(g.sp ? { sp: g.sp } : {}), news: g.news || null }, mine = me.no && me.role ? { role: me.role, alive: me.alive, info: info(R, me) } : null; if (mine) o.mine = mine;
  if (g.ph === 'deal') { o.wait = R.ps.filter(p => p.no && !p.ready).length; if (mine) mine.ready = me.ready; if (god) o.unready = R.ps.filter(p => p.no && !p.ready).map(p => p.no) }
  if (g.ph === 'night') { o.step = g.step; o.done = A.filter(p => nightDone(R, p)).length; o.of = A.length;
    const job = p => { const j = jobOf(R, p), s = g.act[p.no] || {}, wolf = j === 'wolf' || j === 'charm', x = { no: p.no, job: j, opts: optsOf(R, p, j), to: j === 'wolf' ? g.nt.pick : s.to, act: s.act, ok: !!s.ok, res: s.res }; if (j === 'wolf') { x.w = !!s.w; x.mates = A.filter(q => q !== p && jobOf(R, q).match(/wolf|charm/)).map(q => ({ no: q.no, w: !!g.act[q.no]?.w })) } if (j === 'charm') x.kill = g.nt.pick; if (j === 'witch') { x.kill = g.used.heal ? undefined : g.nt.kill; x.heal = healOk(R, p); x.poison = !g.used.poison } if (p.role === '守墓人' && g.step === 'a') { const z = g.hist.grave.find(q => q.d === g.day); x.note = g.day ? z ? `今天出局的 ${z.no} 號是${z.res}` : '今天沒有人被投票出局' : '' } return x };
    if (mine && me.alive) o.my = job(me); if (god) o.jobs = A.map(job) }
  if (g.ph === 'check') { if (god) o.res = { dead: g.nt.dead, kill: g.nt.kill, guard: g.nt.guard, saved: !!g.nt.saved, poison: g.nt.poison || null, mute: g.nt.mute, curse: g.nt.curse, charm: g.nt.charm } }
  if (g.ph === 'run') { o.done = A.filter(p => p.no in g.el.run).length; o.of = A.length; if (me.no in g.el.run) o.my = g.el.run[me.no]; if (god) o.run = g.el.run }
  if (g.ph === 'badge' && (god || me.no === g.sh)) o.my = { to: g.bto, opts: A.map(p => p.no) };
  if (g.ph === 'order') o.dirs = [1, -1].map(d => [d, ring(R, d)[0]]);
  if (g.ph === 'dawn') Object.assign(o, { deaths: g.deaths, bear: g.bear, muted: g.muted });
  if (g.ph === 'after') { o.q = g.q; const f = p => ({ no: p.no, gun: gun(p), ok: !!g.act[p.no]?.ok, to: g.act[p.no]?.to }); if (g.q.includes(me.no)) o.my = { ...f(me), opts: A.map(p => p.no) }; if (god) o.jobs = g.q.map(n => f(P(R, n))) }
  if (g.ph === 'talk') { o.turns = g.turns; o.ti = g.ti; o.tie = g.tie; o.muted = g.muted; if (mine) o.skill = skillOf(R, me); if (god) o.skills = A.map(p => [p.no, skillOf(R, p)]).filter(x => x[1]).map(([n, s]) => ({ no: n, ...s })) }
  if (g.ph === 'vote') { const v = voters(R); o.voters = v; o.tie = g.tie; o.done = v.filter(n => n in g.votes).length; o.of = v.length; if (me.no in g.votes) o.my = g.votes[me.no]; if (god) o.votes = g.votes }
  if (g.ph === 'tally') { const r = g.res; o.res = { ...r, votes: R.cfg.showv || god ? r.votes : null } } if (over) { o.win = g.win; o.fin = g.fin } if (god) o.undo = !!g.undo; if (god && !over) o.facts = R.ps.filter(p => p.no && ['預言家','女巫','守衛','守墓人','烏鴉','禁言長老','騎士','狼美人'].includes(p.role)).sort((a, b) => a.no - b.no).map(p => ({ no: p.no, t: info(R, p).filter(x => !/^隊友|^還有一隻/.test(x)) })).filter(x => x.t.length); return o }

/* ---- 伺服器進入點。store.load(code) → {st,ver}|null、store.who(tok) → {code,pid}|null、store.save(code,ver,st,views,toks) → 是否成功 ---- */
export async function handle(a, store) { const tok = String(a.tok || ''); if (!/^[a-z0-9]{24,64}$/.test(tok)) return { err: '這支手機的識別碼有問題，請重新整理。' }; const now = Date.now();
  try {
    if (a.op === 'create') { const name = String(a.name || '').trim(), e = badName(name); if (e) no(e); const cfg = cleanCfg(a.cfg), b = badCfg(cfg); if (b) no(b);
      for (let i = 0; i < 12; i++) { const code = String(1000 + rnd(9000)), id = 'p' + rnd(1e9).toString(36), R = { code, host: id, god: a.ai ? null : id, cfg, ps: [{ id, name, no: a.ai ? 1 : 0 }], ask: null, G: null }, V = [[tok, id, view(R, id)]]; if (await store.save(code, 0, R, V)) return { v: 1, view: V[0][2], now } } no('現在開不了房間，等一下再試。') }
    let me = null; if (a.op !== 'join') { me = await store.who(tok); if (!me) return { gone: 1 } } const code = a.op === 'join' ? String(a.code || '') : me.code;
    for (let i = 0; i < 14; i++) { const x = await store.load(code); if (!x) { if (a.op === 'join') no('找不到這個房間，看看房號有沒有打錯。'); return { gone: 1 } } const R = x.st; let pid = me?.pid, T = x.toks;
      if (a.op === 'join') { const had = T.find(t => t.tok === tok); if (had && R.ps.some(p => p.id === had.pid)) return { v: x.ver, view: view(R, had.pid), now }; const name = String(a.name || '').trim(), e = badName(name); if (e) no(e); if (R.G) no('這局已經開始了，等這局結束再加入。'); if (R.ps.some(p => p.name === name)) no('這個名字有人用了，換一個。'); const s = seat(R); if (!s) no('房間已經滿了。'); pid = 'p' + rnd(1e9).toString(36); R.ps.push({ id: pid, name, no: s }); T = [...T.filter(t => t.tok !== tok), { tok, pid }] }
      else act(R, pid, a, now);
      const live = T.filter(t => R.ps.some(p => p.id === t.pid)), V = live.map(t => [t.tok, t.pid, view(R, t.pid)]); if (await store.save(code, x.ver, R, V)) { const m = V.find(v => v[0] === tok); return m ? { v: x.ver + 1, view: m[2], now } : { gone: 1 } }
      await new Promise(r => setTimeout(r, 15 + rnd(40 + i * 25))) } no('太多人同時按了，請再按一次。')
  } catch (e) { if (e && 'say' in e) return { err: e.say, now }; throw e } }
