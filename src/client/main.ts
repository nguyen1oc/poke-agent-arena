import type { GameEvent } from '../shared/types';
import { Demo } from './demo';
import { Hud } from './hud';
import { Picker } from './picker';
import { connectBackend, type AgentsReply, type Transport } from './transport';
import { World } from './world';

const q = new URLSearchParams(location.search);
const hud = new Hud();
const world = new World(document.getElementById('gl') as HTMLCanvasElement, hud);
hud.onFilter = (s) => world.setFilter(s);
const yaw = q.get('yaw'); if (yaw !== null) world.setCamera(Number(yaw), Number(q.get('elev') ?? 33), Number(q.get('zoom') ?? 1));

let demo: Demo | null = null;
let transport: Transport;
const isDemo = q.get('demo') === '1';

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
      if (c.c === 'start') d.game.begin(Date.now());
      return info();
    },
  };
}

if (isDemo) {
  hud.showDemoTools(true); hud.setStatus('demo', 'DEMO');
  demo = new Demo((evs) => world.apply(evs));
  transport = demoTransport(demo);
  if (q.get('auto') === '0') demo.auto = false;
  world.apply([demo.snapshot()]);
  const nq = Number(q.get('n') ?? 0); if (nq > 0) demo.setCount(nq);
  const bq = Number(q.get('boss') ?? 0); if (bq > 0) demo.gotoBoss(bq);
  demo.start();
  hud.onDemo = (k) => {
    if (k === 'evolve') demo!.forceEvolve();
    else if (k === 'kill') demo!.killBoss();
    else if (k === 'error') demo!.fire([{ k: 'apiError', session: 'demo0001-aaaa', ts: Date.now() }]);
    else if (k === 'summon') demo!.summon();
    else if (k === 'attack') demo!.bossAttack();
    else if (k === 'faint') demo!.faint(demo!.pickLiving());
    else if (k === 'revive') demo!.reviveAny();
    else if (k === 'charge') demo!.charge();
    else if (k === 'wipe') demo!.wipe();
    else if (k === 'next') demo!.killBoss();
    else if (k[0] === 'n') demo!.setCount(Number(k.slice(1)));
  };
} else {
  document.getElementById('demoBtn')!.addEventListener('click', () => { location.search = '?demo=1'; });
  transport = connectBackend(
    (evs: GameEvent[]) => world.apply(evs),
    (on) => hud.setStatus(on ? 'on' : 'off', on ? 'Trực tiếp' : 'Mất kết nối, đang thử lại...'),
  );
}

const picker = new Picker(transport, (k) => world.xp.get(k), () => Number(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 3);
hud.onPick = () => void picker.open();
world.onMeta = (kind) => {
  if (kind === 'snapshot' && !world.started && !isDemo) void picker.open(); // lần đầu: chọn Pokémon rồi bấm "Bắt đầu"
  else void picker.refresh();
};
(window as any).__arena = { world, hud, picker, get demo() { return demo; } };
world.start();
