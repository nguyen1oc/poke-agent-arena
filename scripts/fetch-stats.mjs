// Tra cứu một lần chỉ số base (HP, Def, SpDef) của 24 form từ PokeAPI, in ra đoạn TS để dán vào src/shared/config.ts.
// Request chỉ chứa số dex, không có thông tin cá nhân.
const DEX = [152,153,154,155,156,157,158,159,160,252,253,254,255,256,257,1,2,3,4,5,6,7,8,9,92,93,94,258,259,260,387,388,389,390,391,392,393,394,395];
const rows = [];
for (const d of DEX) {
  const r = await fetch(`https://pokeapi.co/api/v2/pokemon/${d}`, { headers: { 'User-Agent': 'poke-agent-arena-stats-fetch' } });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' dex ' + d);
  const j = await r.json();
  const s = Object.fromEntries(j.stats.map((x) => [x.stat.name, x.base_stat]));
  rows.push(`  ${d}: [${s.hp}, ${s.defense}, ${s['special-defense']}], // ${j.name}`);
}
console.log(rows.join('\n'));
