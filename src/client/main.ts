import { HpBarView } from './hpbar';
import type { GameEvent } from '../shared/types';
import { Demo } from './demo';
import { Hud } from './hud';
import { Picker } from './picker';
import { SummonPicker } from './summon';
import { ALL_SFX, AudioEngine, renderMusic, renderSfx } from './audio';
import { SoundUi } from './soundui';
import { connectBackend, type AgentsReply, type Transport } from './transport';
import { World } from './world';
import { applyStatic, bindLangToggle, onLang, t, type Key } from './i18n';
import type { NoticePart } from '../shared/types';

applyStatic(); bindLangToggle();

const q = new URLSearchParams(location.search);
const hud = new Hud();
const world = new World(document.getElementById('gl') as HTMLCanvasElement, hud);
hud.onFilter = (s) => world.setFilter(s);
const yaw = q.get('yaw'); if (yaw !== null) world.setCamera(Number(yaw), Number(q.get('elev') ?? 33), Number(q.get('zoom') ?? 1));

const audio = new AudioEngine(); world.audio = audio; new SoundUi(audio);
document.addEventListener('click', (e) => { const t = (e.target as HTMLElement).closest('button,a.btn'); if (t && !t.closest('#sndPanel')) audio.sfxPlay(t.matches('[data-start],.sc,.lcell,.prow') ? 'confirm' : 'click'); });
let demo: Demo | null = null;
let summon: SummonPicker | null = null;
// Thông báo từ server (file lưu được khôi phục / hỏng / từ phiên bản mới hơn): hiện đến khi người dùng đóng. textContent: không chèn HTML.
let shownNotice = ''; let noticeParts: NoticePart[] | null = null;
/** Server chỉ gửi mã + giá trị; câu chữ dựng ở đây theo ngôn ngữ đang chọn (và dựng lại khi đổi ngôn ngữ). */
const noticeText = (parts: NoticePart[]) => parts.map((p) => { const v: Record<string, string | number> = { ...p.v }; if (typeof v.why === 'string') v.why = t(('n.why.' + v.why) as Key); return t(('n.' + p.code) as Key, v); }).join(' ');
const showNotice = (parts: NoticePart[]) => { const key = JSON.stringify(parts); if (!parts.length || key === shownNotice) return; shownNotice = key; noticeParts = parts; document.getElementById('noticeText')!.textContent = noticeText(parts).slice(0, 600); document.getElementById('notice')!.classList.remove('hidden'); };
onLang(() => { if (noticeParts) document.getElementById('noticeText')!.textContent = noticeText(noticeParts).slice(0, 600); });
document.getElementById('noticeOk')?.addEventListener('click', () => document.getElementById('notice')!.classList.add('hidden'));
const onEvents = (evs: GameEvent[]) => { for (const e of evs) if (e.t === 'snapshot' && Array.isArray(e.notice)) showNotice(e.notice.slice(0, 6)); world.apply(evs); summon?.handle(evs); };
let transport: Transport;
const isDemo = q.get('demo') === '1';
if (isDemo && q.get('clean') === '1') document.body.classList.add('clean'); // chỉ để chụp ảnh giới thiệu: ẩn cột nút demo, không đổi gì khi chơi

/** Kênh demo: cùng giao diện lệnh nhưng chạy trong RAM của trang, không đụng file. */
function demoTransport(d: Demo): Transport {
  const BUILTIN = ['general-purpose', 'Explore', 'Plan', 'statusline-setup', 'claude-code-guide', 'web-fetch'];
  const info = (): AgentsReply => {
    const g = d.game; const ids = Object.keys(g.assign);
    const agents: AgentsReply['agents'] = ids.map((id) => ({ id, label: id, source: id === 'main' ? 'main' : 'seen', model: null, used: true, line: g.assign[id] as string | null, collapsed: false }));
    for (const b of BUILTIN) if (!ids.includes(b)) agents.push({ id: b, label: b, source: 'builtin', model: null, used: false, line: null, collapsed: true });
    return { ok: true, started: g.started, agents };
  };
  return {
    kind: 'demo',
    cmd: async (c) => {
      if (c.c === 'assign') d.fire2(d.game.setAssign(c.agent, c.line));
      if (c.c === 'choose') { const had = d.game.hasPending(c.agent); if (had) d.fire2(d.game.setAssign(c.agent, c.line)); return { ...info(), ok: had }; }
      if (c.c === 'start') d.game.begin(Date.now());
      if (c.c === 'replay') d.replayCmd(c);
      return info();
    },
  };
}

if (isDemo) {
  hud.showDemoTools(true); hud.setStatus('demo');
  demo = new Demo(onEvents);
  transport = demoTransport(demo);
  if (q.get('auto') === '0') demo.auto = false;
  world.apply([demo.snapshot()]);
  const nq = Number(q.get('n') ?? 0); if (nq > 0) audio.hold(() => demo!.setCount(nq));
  const bq = Number(q.get('boss') ?? 0); if (bq > 0) audio.hold(() => demo!.gotoBoss(bq));
  demo.start();
  hud.onDemo = (k) => {
    if (k === 'evolve') demo!.forceEvolve();
    else if (k === 'kill') demo!.killBoss();
    else if (k === 'error') demo!.fire([{ k: 'apiError', session: 'demo0001-aaaa', ts: Date.now() }]);
    else if (k === 'summon') demo!.summon();
    else if (k === 'sound') { audio.unlock(); ['atk:fire', 'atk:water', 'atk:grass', 'atk:electric', 'atk:ice', 'atk:mystic', 'atk:earth', 'atk:normal', 'hit', 'miss', 'charge', 'release', 'bossAttack', 'faint', 'revive', 'summon', 'prompt', 'levelup', 'evolve', 'bossEnter', 'bossDefeat', 'wipe'].forEach((id, i) => setTimeout(() => audio.sfxPlay(id as never), 450 * i)); }
    else if (k === 'attack') demo!.bossAttack();
    else if (k === 'faint') demo!.faint(demo!.pickLiving());
    else if (k === 'revive') demo!.reviveAny();
    else if (k === 'charge') demo!.charge();
    else if (k === 'wipe') demo!.wipe();
    else if (k === 'next') demo!.killBoss();
    else if (k === 'replay') demo!.replay();
    else if (k[0] === 'n') audio.hold(() => demo!.setCount(Number(k.slice(1))));
  };
} else {
  document.getElementById('demoBtn')!.addEventListener('click', () => { location.search = '?demo=1'; });
  transport = connectBackend(
    onEvents,
    (on) => hud.setStatus(on ? 'on' : 'off'),
  );
}

const picker = new Picker(transport, (k) => world.xp.get(k), () => Number(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 3);
summon = new SummonPicker(transport, (k) => world.xp.get(k));
if (demo) summon.handle([demo.snapshot()]);
hud.onPick = () => void picker.open();
hud.onReplay = (c) => void transport.cmd(c);
world.onReplayAsk = (agents) => { void agents; void picker.open(); }; // hỏi một lần cho mỗi loại (đã có Pokémon thì không nằm trong danh sách)
world.onMeta = (kind) => {
  if (kind === 'snapshot' && !world.started && !isDemo) void picker.open(); // lần đầu: chọn Pokémon rồi bấm "Bắt đầu"
  else void picker.refresh();
};
(window as any).__arena = { HpBarView, showNotice, world, hud, picker, summon, audio, audioTest: { ALL_SFX, renderMusic, renderSfx }, get demo() { return demo; } };
world.start();
