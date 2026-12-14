// In chỉ số base [HP, Def, SpDef] của các dạng trong bể Pokémon dưới dạng đoạn TS (cùng khuôn BASE_STATS trong src/shared/config.ts).
// Nguồn: dữ liệu PokeAPI (xem pokeapi.mjs). Mặc định lấy mọi dex trong scripts/pool-dex.json; hoặc truyền số dex: node scripts/fetch-stats.mjs 1 4 7
// (build-pool.mjs đã tự ghi chỉ số của các dòng sinh ra vào src/shared/pool.generated.ts; script này để tra cứu / đối chiếu.)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, baseStats, loadData } from './pokeapi.mjs';

const args = process.argv.slice(2).map(Number).filter((n) => Number.isInteger(n) && n > 0);
const DEX = args.length ? args : JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'pool-dex.json'), 'utf8')).dex;
const data = await loadData();
const name = Object.fromEntries(data.species.map((s) => [Number(s.id), s.identifier]));
console.log(DEX.map((d) => { const [hp, df, sd] = baseStats(data, d); return `  ${d}: [${hp}, ${df}, ${sd}], // ${name[d]}`; }).join('\n'));
