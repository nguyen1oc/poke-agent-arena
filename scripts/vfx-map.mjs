// Đòn (tên PokeAPI + target + lớp sát thương) -> VfxKind của game. Dùng bởi build-pool.mjs; có unit test (tests/pool.test.ts).
// Thứ tự ưu tiên: cone > nova > đòn tiếp xúc vật lý (punch/kick/fang/claw/bite/slash/tackle...) -> dash > beam > chain > projectile > mặc định theo lớp (physical = dash, special = projectile).
const CONE = /breath|gust|wind|slide|powder|spore|spray|smog|razor-leaf|heat-wave|bubble|hyper-voice|sonic|screech|bug-buzz|uproar|chatter|snarl|air-cutter|sludge-wave|string/;
const NOVA_NAME = /explosion|self-destruct|quake|surf|twister|hurricane|blizzard|eruption|petal-dance|whirlpool|fire-spin|sand-tomb|magma-storm|overheat|fire-blast|hydro-cannon|blast-burn|frenzy-plant|leaf-storm|draco-meteor|meteor|judgment|discharge|lava-plume|rock-wrecker|outrage|thrash|magnitude|sky-attack|rollout|ancientpower|ancient-power|dragon-rush|giga-impact|volt-tackle|head-smash|double-edge|wood-hammer|bounce|waterfall/;
const CONTACT = /punch|kick|fang|claw|bite|slash|tackle|headbutt|slam|strike|crunch|stomp|chop|horn|tail|wing|peck|knee|rush|charge|assault|smash|cut$|dive|dash|pursuit|thief|payback|revenge|hammer|uppercut|jab|lunge|ram|drill|crush|dig|rage/;
const BEAM = /beam|ray|laser|pump|gun|flamethrower|thunderbolt|^thunder$|solar|absorb|drain|psychic|signal|dream-eater|lightning|aeroblast|flash-cannon|water-spout|zap-cannon/;
const CHAIN = /whip|vine|wrap|bind|shock|spark|swift|constrict|leech|tentacle|lick|thunder-wave|clamp|fury-swipes|fury-attack|comet-punch|barrage|double-slap|triple-kick|twineedle|pay-day|payday|petal|magical-leaf|seed-flare/;
const PROJ = /ball|bomb|shot|throw|seed|stone|bullet|egg|needle|pulse|ember|blast|bolt|missile|rock|mud|sludge|bone|shard|cannon|spit|aura|orb|flare|dart|hail|snore|poison-sting|razor-shell|crush-grip|gyro|shadow-ball|knock|metal-sound|swords|mist/;
/** @param {string} id identifier PokeAPI (kebab-case) @param {string} target tên target của đòn @param {number} cls 2 = physical, 3 = special */
export function vfxFor(id, target, cls) {
  if (CONE.test(id)) return 'cone';
  if (['all-opponents', 'all-other-pokemon', 'entire-field'].includes(target) || NOVA_NAME.test(id)) return 'nova';
  if (CONTACT.test(id) && cls === 2) return 'dash';
  if (BEAM.test(id)) return 'beam';
  if (CHAIN.test(id)) return 'chain';
  if (PROJ.test(id)) return 'projectile';
  return cls === 2 ? 'dash' : 'projectile';
}

