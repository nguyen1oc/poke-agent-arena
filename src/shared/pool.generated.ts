// FILE SINH TỰ ĐỘNG bởi scripts/build-pool.mjs (dữ liệu PokeAPI @ 8ad6465): KHÔNG sửa tay, chạy lại script để cập nhật.
// 216 dòng Pokémon (họ tiến hóa Gen 1-4, bỏ huyền thoại/thần thoại), 1-3 dạng mỗi dòng; kỹ năng từ learnset level-up thật. Luật chọn: xem đầu scripts/build-pool.mjs.
import type { Element, LineEntry, Skill, VfxKind } from './config';

const S = (name: string, el: Element, vfx: VfxKind): Skill => ({ name, el, vfx });

export const GENERATED_LINES: Record<string, LineEntry> = {
  caterpie: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 10, name: "Caterpie" }, { dex: 11, name: "Metapod" }, { dex: 12, name: "Butterfree" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Tackle", "normal", "dash"), S("Confusion", "psychic", "projectile")],
      2: [S("Bug Bite", "bug", "dash"), S("Body Slam", "normal", "dash"), S("Silver Wind", "bug", "cone")],
      3: [S("Hyper Beam", "normal", "beam"), S("Hyper Beam", "normal", "beam"), S("Bug Buzz", "bug", "cone")],
    },
  },
  weedle: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 13, name: "Weedle" }, { dex: 14, name: "Kakuna" }, { dex: 15, name: "Beedrill" }],
    skills: {
      1: [S("Poison Sting", "poison", "projectile"), S("Tackle", "normal", "dash"), S("Fury Attack", "normal", "chain")],
      2: [S("Bug Bite", "bug", "dash"), S("Body Slam", "normal", "dash"), S("Twineedle", "bug", "chain")],
      3: [S("Hyper Beam", "normal", "beam"), S("Hyper Beam", "normal", "beam"), S("Poison Jab", "poison", "dash")],
    },
  },
  pidgey: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 16, name: "Pidgey" }, { dex: 17, name: "Pidgeotto" }, { dex: 18, name: "Pidgeot" }],
    skills: {
      1: [S("Gust", "flying", "cone"), S("Tackle", "normal", "dash"), S("Gust", "flying", "cone")],
      2: [S("Twister", "dragon", "nova"), S("Quick Attack", "normal", "dash"), S("Twister", "dragon", "nova")],
      3: [S("Air Slash", "flying", "projectile"), S("Wing Attack", "flying", "dash"), S("Air Slash", "flying", "projectile")],
    },
  },
  rattata: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 19, name: "Rattata" }, { dex: 20, name: "Raticate" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Tackle", "normal", "dash")],
      2: [S("Bite", "dark", "dash"), S("Assurance", "dark", "dash")],
      3: [S("Double-Edge", "normal", "nova"), S("Crunch", "dark", "dash")],
    },
  },
  spearow: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 21, name: "Spearow" }, { dex: 22, name: "Fearow" }],
    skills: {
      1: [S("Peck", "flying", "dash"), S("Fury Attack", "normal", "chain")],
      2: [S("Assurance", "dark", "dash"), S("Pursuit", "dark", "dash")],
      3: [S("Drill Peck", "flying", "dash"), S("Aerial Ace", "flying", "dash")],
    },
  },
  ekans: {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 23, name: "Ekans" }, { dex: 24, name: "Arbok" }],
    skills: {
      1: [S("Poison Sting", "poison", "projectile"), S("Wrap", "normal", "chain")],
      2: [S("Bite", "dark", "dash"), S("Ice Fang", "ice", "dash")],
      3: [S("Gunk Shot", "poison", "beam"), S("Crunch", "dark", "dash")],
    },
  },
  sandshrew: {
    color: "#d2a45a", el: "ground",
    forms: [{ dex: 27, name: "Sandshrew" }, { dex: 28, name: "Sandslash" }],
    skills: {
      1: [S("Poison Sting", "poison", "projectile"), S("Fury Cutter", "bug", "dash")],
      2: [S("Rapid Spin", "normal", "dash"), S("Rollout", "rock", "nova")],
      3: [S("Slash", "normal", "dash"), S("Crush Claw", "normal", "dash")],
    },
  },
  "nidoran-f": {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 29, name: "Nidoran♀" }, { dex: 30, name: "Nidorina" }, { dex: 31, name: "Nidoqueen" }],
    skills: {
      1: [S("Fury Swipes", "normal", "chain"), S("Poison Sting", "poison", "projectile"), S("Body Slam", "normal", "dash")],
      2: [S("Scratch", "normal", "dash"), S("Double Kick", "fighting", "dash"), S("Earth Power", "ground", "projectile")],
      3: [S("Crunch", "dark", "dash"), S("Bite", "dark", "dash"), S("Superpower", "fighting", "dash")],
    },
  },
  "nidoran-m": {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 32, name: "Nidoran♂" }, { dex: 33, name: "Nidorino" }, { dex: 34, name: "Nidoking" }],
    skills: {
      1: [S("Fury Attack", "normal", "chain"), S("Poison Sting", "poison", "projectile"), S("Earth Power", "ground", "projectile")],
      2: [S("Peck", "flying", "dash"), S("Double Kick", "fighting", "dash"), S("Thrash", "normal", "nova")],
      3: [S("Poison Jab", "poison", "dash"), S("Horn Attack", "normal", "dash"), S("Megahorn", "bug", "dash")],
    },
  },
  vulpix: {
    color: "#ff7a2f", el: "fire",
    forms: [{ dex: 37, name: "Vulpix" }, { dex: 38, name: "Ninetales" }],
    skills: {
      1: [S("Ember", "fire", "projectile"), S("Ember", "fire", "projectile")],
      2: [S("Payback", "dark", "dash"), S("Quick Attack", "normal", "dash")],
      3: [S("Fire Blast", "fire", "nova"), S("Hyper Beam", "normal", "beam")],
    },
  },
  zubat: {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 41, name: "Zubat" }, { dex: 42, name: "Golbat" }, { dex: 169, name: "Crobat" }],
    skills: {
      1: [S("Astonish", "ghost", "dash"), S("Leech Life", "bug", "chain"), S("Astonish", "ghost", "dash")],
      2: [S("Air Cutter", "flying", "cone"), S("Poison Fang", "poison", "dash"), S("Bite", "dark", "dash")],
      3: [S("Air Slash", "flying", "projectile"), S("Wing Attack", "flying", "dash"), S("Cross Poison", "poison", "dash")],
    },
  },
  oddish: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 43, name: "Oddish" }, { dex: 44, name: "Gloom" }, { dex: 45, name: "Vileplume" }],
    skills: {
      1: [S("Acid", "poison", "nova"), S("Absorb", "grass", "beam"), S("Mega Drain", "grass", "beam")],
      2: [S("Mega Drain", "grass", "beam"), S("Acid", "poison", "nova"), S("Petal Dance", "grass", "nova")],
      3: [S("Petal Dance", "grass", "nova"), S("Giga Drain", "grass", "beam"), S("Solar Beam", "grass", "beam")],
    },
  },
  paras: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 46, name: "Paras" }, { dex: 47, name: "Parasect" }],
    skills: {
      1: [S("Scratch", "normal", "dash"), S("Leech Life", "bug", "chain")],
      2: [S("Giga Drain", "grass", "beam"), S("Cross Poison", "poison", "dash")],
      3: [S("X-Scissor", "bug", "dash"), S("Slash", "normal", "dash")],
    },
  },
  venonat: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 48, name: "Venonat" }, { dex: 49, name: "Venomoth" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Gust", "flying", "cone")],
      2: [S("Psybeam", "psychic", "beam"), S("Silver Wind", "bug", "cone")],
      3: [S("Psychic", "psychic", "beam"), S("Bug Buzz", "bug", "cone")],
    },
  },
  diglett: {
    color: "#d2a45a", el: "ground",
    forms: [{ dex: 50, name: "Diglett" }, { dex: 51, name: "Dugtrio" }],
    skills: {
      1: [S("Astonish", "ghost", "dash"), S("Mud-Slap", "ground", "projectile")],
      2: [S("Slash", "normal", "dash"), S("Night Slash", "dark", "dash")],
      3: [S("Earthquake", "ground", "nova"), S("Earth Power", "ground", "projectile")],
    },
  },
  meowth: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 52, name: "Meowth" }, { dex: 53, name: "Persian" }],
    skills: {
      1: [S("Scratch", "normal", "dash"), S("Fake Out", "normal", "dash")],
      2: [S("Feint", "normal", "dash"), S("Bite", "dark", "dash")],
      3: [S("Night Slash", "dark", "dash"), S("Slash", "normal", "dash")],
    },
  },
  psyduck: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 54, name: "Psyduck" }, { dex: 55, name: "Golduck" }],
    skills: {
      1: [S("Scratch", "normal", "dash"), S("Aqua Jet", "water", "dash")],
      2: [S("Confusion", "psychic", "projectile"), S("Water Gun", "water", "beam")],
      3: [S("Hydro Pump", "water", "beam"), S("Zen Headbutt", "psychic", "dash")],
    },
  },
  mankey: {
    color: "#d9452f", el: "fighting",
    forms: [{ dex: 56, name: "Mankey" }, { dex: 57, name: "Primeape" }],
    skills: {
      1: [S("Covet", "normal", "dash"), S("Rage", "normal", "dash")],
      2: [S("Assurance", "dark", "dash"), S("Karate Chop", "fighting", "dash")],
      3: [S("Close Combat", "fighting", "dash"), S("Cross Chop", "fighting", "dash")],
    },
  },
  growlithe: {
    color: "#ff7a2f", el: "fire",
    forms: [{ dex: 58, name: "Growlithe" }, { dex: 59, name: "Arcanine" }],
    skills: {
      1: [S("Bite", "dark", "dash"), S("Fire Fang", "fire", "dash")],
      2: [S("Crunch", "dark", "dash"), S("Thunder Fang", "electric", "dash")],
      3: [S("Flare Blitz", "fire", "projectile"), S("Extreme Speed", "normal", "dash")],
    },
  },
  poliwag: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 60, name: "Poliwag" }, { dex: 61, name: "Poliwhirl" }, { dex: 62, name: "Poliwrath" }],
    skills: {
      1: [S("Bubble", "water", "cone"), S("Double Slap", "normal", "chain"), S("Bubble Beam", "water", "cone")],
      2: [S("Wake-Up Slap", "fighting", "dash"), S("Mud Shot", "ground", "projectile"), S("Submission", "fighting", "dash")],
      3: [S("Hydro Pump", "water", "beam"), S("Body Slam", "normal", "dash"), S("Dynamic Punch", "fighting", "dash")],
    },
  },
  abra: {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 63, name: "Abra" }, { dex: 64, name: "Kadabra" }, { dex: 65, name: "Alakazam" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Confusion", "psychic", "projectile"), S("Confusion", "psychic", "projectile")],
      2: [S("Body Slam", "normal", "dash"), S("Psycho Cut", "psychic", "dash"), S("Psybeam", "psychic", "beam")],
      3: [S("Hyper Beam", "normal", "beam"), S("Psychic", "psychic", "beam"), S("Psycho Cut", "psychic", "dash")],
    },
  },
  machop: {
    color: "#d9452f", el: "fighting",
    forms: [{ dex: 66, name: "Machop" }, { dex: 67, name: "Machoke" }, { dex: 68, name: "Machamp" }],
    skills: {
      1: [S("Revenge", "fighting", "dash"), S("Karate Chop", "fighting", "dash"), S("Revenge", "fighting", "dash")],
      2: [S("Vital Throw", "fighting", "projectile"), S("Wake-Up Slap", "fighting", "dash"), S("Vital Throw", "fighting", "projectile")],
      3: [S("Dynamic Punch", "fighting", "dash"), S("Cross Chop", "fighting", "dash"), S("Submission", "fighting", "dash")],
    },
  },
  bellsprout: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 69, name: "Bellsprout" }, { dex: 70, name: "Weepinbell" }, { dex: 71, name: "Victreebel" }],
    skills: {
      1: [S("Knock Off", "dark", "projectile"), S("Wrap", "normal", "chain"), S("Vine Whip", "grass", "chain")],
      2: [S("Acid", "poison", "nova"), S("Vine Whip", "grass", "chain"), S("Leaf Blade", "grass", "dash")],
      3: [S("Slam", "normal", "dash"), S("Razor Leaf", "grass", "cone"), S("Leaf Storm", "grass", "nova")],
    },
  },
  tentacool: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 72, name: "Tentacool" }, { dex: 73, name: "Tentacruel" }],
    skills: {
      1: [S("Poison Sting", "poison", "projectile"), S("Constrict", "normal", "chain")],
      2: [S("Water Pulse", "water", "projectile"), S("Acid", "poison", "nova")],
      3: [S("Hydro Pump", "water", "beam"), S("Poison Jab", "poison", "dash")],
    },
  },
  geodude: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 74, name: "Geodude" }, { dex: 75, name: "Graveler" }, { dex: 76, name: "Golem" }],
    skills: {
      1: [S("Rollout", "rock", "nova"), S("Rock Blast", "rock", "projectile"), S("Rollout", "rock", "nova")],
      2: [S("Rock Throw", "rock", "projectile"), S("Tackle", "normal", "dash"), S("Rock Throw", "rock", "projectile")],
      3: [S("Double-Edge", "normal", "nova"), S("Stone Edge", "rock", "projectile"), S("Earthquake", "ground", "nova")],
    },
  },
  ponyta: {
    color: "#ff7a2f", el: "fire",
    forms: [{ dex: 77, name: "Ponyta" }, { dex: 78, name: "Rapidash" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Ember", "fire", "projectile")],
      2: [S("Stomp", "normal", "dash"), S("Poison Jab", "poison", "dash")],
      3: [S("Flare Blitz", "fire", "projectile"), S("Fire Blast", "fire", "nova")],
    },
  },
  slowpoke: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 79, name: "Slowpoke" }, { dex: 80, name: "Slowbro" }],
    skills: {
      1: [S("Water Gun", "water", "beam"), S("Tackle", "normal", "dash")],
      2: [S("Water Pulse", "water", "projectile"), S("Confusion", "psychic", "projectile")],
      3: [S("Psychic", "psychic", "beam"), S("Zen Headbutt", "psychic", "dash")],
    },
  },
  magnemite: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 81, name: "Magnemite" }, { dex: 82, name: "Magneton" }, { dex: 462, name: "Magnezone" }],
    skills: {
      1: [S("Thunder Shock", "electric", "chain"), S("Tackle", "normal", "dash"), S("Thunder Shock", "electric", "chain")],
      2: [S("Spark", "electric", "chain"), S("Mirror Shot", "steel", "projectile"), S("Magnet Bomb", "steel", "projectile")],
      3: [S("Zap Cannon", "electric", "beam"), S("Discharge", "electric", "nova"), S("Spark", "electric", "chain")],
    },
  },
  farfetchd: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 83, name: "Farfetch’d" }],
    skills: {
      1: [S("Knock Off", "dark", "projectile")],
      2: [S("Air Cutter", "flying", "cone")],
      3: [S("Poison Jab", "poison", "dash")],
    },
  },
  doduo: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 84, name: "Doduo" }, { dex: 85, name: "Dodrio" }],
    skills: {
      1: [S("Rage", "normal", "dash"), S("Fury Attack", "normal", "chain")],
      2: [S("Quick Attack", "normal", "dash"), S("Pursuit", "dark", "dash")],
      3: [S("Drill Peck", "flying", "dash"), S("Tri Attack", "normal", "projectile")],
    },
  },
  seel: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 86, name: "Seel" }, { dex: 87, name: "Dewgong" }],
    skills: {
      1: [S("Aqua Jet", "water", "dash"), S("Icy Wind", "ice", "cone")],
      2: [S("Headbutt", "normal", "dash"), S("Signal Beam", "bug", "beam")],
      3: [S("Ice Beam", "ice", "beam"), S("Aqua Tail", "water", "dash")],
    },
  },
  grimer: {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 88, name: "Grimer" }, { dex: 89, name: "Muk" }],
    skills: {
      1: [S("Pound", "normal", "dash"), S("Mud-Slap", "ground", "projectile")],
      2: [S("Mud Bomb", "ground", "projectile"), S("Sludge", "poison", "projectile")],
      3: [S("Gunk Shot", "poison", "beam"), S("Sludge Bomb", "poison", "projectile")],
    },
  },
  shellder: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 90, name: "Shellder" }, { dex: 91, name: "Cloyster" }],
    skills: {
      1: [S("Whirlpool", "water", "nova"), S("Spike Cannon", "normal", "projectile")],
      2: [S("Ice Shard", "ice", "projectile"), S("Aurora Beam", "ice", "beam")],
      3: [S("Ice Beam", "ice", "beam"), S("Hyper Beam", "normal", "beam")],
    },
  },
  onix: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 95, name: "Onix" }, { dex: 208, name: "Steelix" }],
    skills: {
      1: [S("Rage", "normal", "dash"), S("Tackle", "normal", "dash")],
      2: [S("Dragon Breath", "dragon", "cone"), S("Ice Fang", "ice", "dash")],
      3: [S("Double-Edge", "normal", "nova"), S("Stone Edge", "rock", "projectile")],
    },
  },
  drowzee: {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 96, name: "Drowzee" }, { dex: 97, name: "Hypno" }],
    skills: {
      1: [S("Confusion", "psychic", "projectile"), S("Pound", "normal", "dash")],
      2: [S("Headbutt", "normal", "dash"), S("Psybeam", "psychic", "beam")],
      3: [S("Psychic", "psychic", "beam"), S("Zen Headbutt", "psychic", "dash")],
    },
  },
  krabby: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 98, name: "Krabby" }, { dex: 99, name: "Kingler" }],
    skills: {
      1: [S("Metal Claw", "steel", "dash"), S("Bubble", "water", "cone")],
      2: [S("Bubble Beam", "water", "cone"), S("Mud Shot", "ground", "projectile")],
      3: [S("Crabhammer", "water", "dash"), S("Slam", "normal", "dash")],
    },
  },
  voltorb: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 100, name: "Voltorb" }, { dex: 101, name: "Electrode" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Rollout", "rock", "nova")],
      2: [S("Charge Beam", "electric", "beam"), S("Tackle", "normal", "dash")],
      3: [S("Spark", "electric", "chain"), S("Swift", "normal", "nova")],
    },
  },
  exeggcute: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 102, name: "Exeggcute" }, { dex: 103, name: "Exeggutor" }],
    skills: {
      1: [S("Barrage", "normal", "dash"), S("Stomp", "normal", "dash")],
      2: [S("Confusion", "psychic", "projectile"), S("Seed Bomb", "grass", "projectile")],
      3: [S("Solar Beam", "grass", "beam"), S("Leaf Storm", "grass", "nova")],
    },
  },
  cubone: {
    color: "#d2a45a", el: "ground",
    forms: [{ dex: 104, name: "Cubone" }, { dex: 105, name: "Marowak" }],
    skills: {
      1: [S("Bone Rush", "ground", "dash"), S("Rage", "normal", "dash")],
      2: [S("Bone Club", "ground", "projectile"), S("Bonemerang", "ground", "projectile")],
      3: [S("Double-Edge", "normal", "nova"), S("Thrash", "normal", "nova")],
    },
  },
  hitmonchan: {
    color: "#d9452f", el: "fighting",
    forms: [{ dex: 107, name: "Hitmonchan" }],
    skills: {
      1: [S("Bullet Punch", "steel", "dash")],
      2: [S("Fire Punch", "fire", "dash")],
      3: [S("Close Combat", "fighting", "dash")],
    },
  },
  lickitung: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 108, name: "Lickitung" }, { dex: 463, name: "Lickilicky" }],
    skills: {
      1: [S("Lick", "ghost", "chain"), S("Wrap", "normal", "chain")],
      2: [S("Rollout", "rock", "nova"), S("Knock Off", "dark", "projectile")],
      3: [S("Power Whip", "grass", "chain"), S("Slam", "normal", "dash")],
    },
  },
  koffing: {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 109, name: "Koffing" }, { dex: 110, name: "Weezing" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Smog", "poison", "cone")],
      2: [S("Assurance", "dark", "dash"), S("Double Hit", "normal", "dash")],
      3: [S("Sludge Bomb", "poison", "projectile"), S("Sludge", "poison", "projectile")],
    },
  },
  rhyhorn: {
    color: "#d2a45a", el: "ground",
    forms: [{ dex: 111, name: "Rhyhorn" }, { dex: 112, name: "Rhydon" }, { dex: 464, name: "Rhyperior" }],
    skills: {
      1: [S("Rock Blast", "rock", "projectile"), S("Fury Attack", "normal", "chain"), S("Horn Attack", "normal", "dash")],
      2: [S("Take Down", "normal", "dash"), S("Stomp", "normal", "dash"), S("Hammer Arm", "fighting", "dash")],
      3: [S("Megahorn", "bug", "dash"), S("Earthquake", "ground", "nova"), S("Rock Wrecker", "rock", "nova")],
    },
  },
  tangela: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 114, name: "Tangela" }, { dex: 465, name: "Tangrowth" }],
    skills: {
      1: [S("Bind", "normal", "chain"), S("Constrict", "normal", "chain")],
      2: [S("Vine Whip", "grass", "chain"), S("Knock Off", "dark", "projectile")],
      3: [S("Power Whip", "grass", "chain"), S("Slam", "normal", "dash")],
    },
  },
  kangaskhan: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 115, name: "Kangaskhan" }],
    skills: {
      1: [S("Rage", "normal", "dash")],
      2: [S("Dizzy Punch", "normal", "dash")],
      3: [S("Outrage", "dragon", "nova")],
    },
  },
  horsea: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 116, name: "Horsea" }, { dex: 117, name: "Seadra" }, { dex: 230, name: "Kingdra" }],
    skills: {
      1: [S("Water Gun", "water", "beam"), S("Bubble", "water", "cone"), S("Water Gun", "water", "beam")],
      2: [S("Bubble Beam", "water", "cone"), S("Twister", "dragon", "nova"), S("Bubble Beam", "water", "cone")],
      3: [S("Hydro Pump", "water", "beam"), S("Dragon Pulse", "dragon", "projectile"), S("Brine", "water", "projectile")],
    },
  },
  goldeen: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 118, name: "Goldeen" }, { dex: 119, name: "Seaking" }],
    skills: {
      1: [S("Peck", "flying", "dash"), S("Fury Attack", "normal", "chain")],
      2: [S("Horn Attack", "normal", "dash"), S("Water Pulse", "water", "projectile")],
      3: [S("Megahorn", "bug", "dash"), S("Waterfall", "water", "nova")],
    },
  },
  staryu: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 120, name: "Staryu" }, { dex: 121, name: "Starmie" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Rapid Spin", "normal", "dash")],
      2: [S("Swift", "normal", "nova"), S("Water Gun", "water", "beam")],
      3: [S("Hydro Pump", "water", "beam"), S("Swift", "normal", "nova")],
    },
  },
  scyther: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 123, name: "Scyther" }, { dex: 212, name: "Scizor" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Bullet Punch", "steel", "dash")],
      2: [S("Wing Attack", "flying", "dash"), S("Feint", "normal", "dash")],
      3: [S("X-Scissor", "bug", "dash"), S("Iron Head", "steel", "dash")],
    },
  },
  pinsir: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 127, name: "Pinsir" }],
    skills: {
      1: [S("Vise Grip", "normal", "dash")],
      2: [S("Brick Break", "fighting", "dash")],
      3: [S("Superpower", "fighting", "dash")],
    },
  },
  tauros: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 128, name: "Tauros" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Horn Attack", "normal", "dash")],
      3: [S("Giga Impact", "normal", "nova")],
    },
  },
  magikarp: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 129, name: "Magikarp" }, { dex: 130, name: "Gyarados" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Bite", "dark", "dash")],
      2: [S("Body Slam", "normal", "dash"), S("Thrash", "normal", "nova")],
      3: [S("Hyper Beam", "normal", "beam"), S("Hyper Beam", "normal", "beam")],
    },
  },
  lapras: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 131, name: "Lapras" }],
    skills: {
      1: [S("Ice Shard", "ice", "projectile")],
      2: [S("Brine", "water", "projectile")],
      3: [S("Hydro Pump", "water", "beam")],
    },
  },
  ditto: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 132, name: "Ditto" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Body Slam", "normal", "dash")],
      3: [S("Hyper Beam", "normal", "beam")],
    },
  },
  eevee: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 133, name: "Eevee" }, { dex: 134, name: "Vaporeon" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Water Gun", "water", "beam")],
      2: [S("Bite", "dark", "dash"), S("Aurora Beam", "ice", "beam")],
      3: [S("Last Resort", "normal", "dash"), S("Hydro Pump", "water", "beam")],
    },
  },
  jolteon: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 135, name: "Jolteon" }],
    skills: {
      1: [S("Double Kick", "fighting", "dash")],
      2: [S("Quick Attack", "normal", "dash")],
      3: [S("Last Resort", "normal", "dash")],
    },
  },
  flareon: {
    color: "#ff7a2f", el: "fire",
    forms: [{ dex: 136, name: "Flareon" }],
    skills: {
      1: [S("Smog", "poison", "cone")],
      2: [S("Bite", "dark", "dash")],
      3: [S("Last Resort", "normal", "dash")],
    },
  },
  porygon: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 137, name: "Porygon" }, { dex: 233, name: "Porygon2" }, { dex: 474, name: "Porygon-Z" }],
    skills: {
      1: [S("Psybeam", "psychic", "beam"), S("Tackle", "normal", "dash"), S("Psybeam", "psychic", "beam")],
      2: [S("Discharge", "electric", "nova"), S("Signal Beam", "bug", "beam"), S("Discharge", "electric", "nova")],
      3: [S("Zap Cannon", "electric", "beam"), S("Hyper Beam", "normal", "beam"), S("Tri Attack", "normal", "projectile")],
    },
  },
  omanyte: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 138, name: "Omanyte" }, { dex: 139, name: "Omastar" }],
    skills: {
      1: [S("Rock Blast", "rock", "projectile"), S("Spike Cannon", "normal", "projectile")],
      2: [S("Mud Shot", "ground", "projectile"), S("Water Gun", "water", "beam")],
      3: [S("Hydro Pump", "water", "beam"), S("Brine", "water", "projectile")],
    },
  },
  kabuto: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 140, name: "Kabuto" }, { dex: 141, name: "Kabutops" }],
    skills: {
      1: [S("Scratch", "normal", "dash"), S("Absorb", "grass", "beam")],
      2: [S("Mega Drain", "grass", "beam"), S("Feint", "normal", "dash")],
      3: [S("Ancient Power", "rock", "nova"), S("Night Slash", "dark", "dash")],
    },
  },
  aerodactyl: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 142, name: "Aerodactyl" }],
    skills: {
      1: [S("Ancient Power", "rock", "nova")],
      2: [S("Rock Slide", "rock", "cone")],
      3: [S("Giga Impact", "normal", "nova")],
    },
  },
  dratini: {
    color: "#7a5cff", el: "dragon",
    forms: [{ dex: 147, name: "Dratini" }, { dex: 148, name: "Dragonair" }, { dex: 149, name: "Dragonite" }],
    skills: {
      1: [S("Twister", "dragon", "nova"), S("Wrap", "normal", "chain"), S("Wing Attack", "flying", "dash")],
      2: [S("Aqua Tail", "water", "dash"), S("Slam", "normal", "dash"), S("Thunder Punch", "electric", "dash")],
      3: [S("Hyper Beam", "normal", "beam"), S("Outrage", "dragon", "nova"), S("Dragon Rush", "dragon", "nova")],
    },
  },
  sentret: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 161, name: "Sentret" }, { dex: 162, name: "Furret" }],
    skills: {
      1: [S("Scratch", "normal", "dash"), S("Fury Swipes", "normal", "chain")],
      2: [S("Slam", "normal", "dash"), S("Quick Attack", "normal", "dash")],
      3: [S("Hyper Voice", "normal", "cone"), S("Sucker Punch", "dark", "dash")],
    },
  },
  hoothoot: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 163, name: "Hoothoot" }, { dex: 164, name: "Noctowl" }],
    skills: {
      1: [S("Peck", "flying", "dash"), S("Tackle", "normal", "dash")],
      2: [S("Air Slash", "flying", "projectile"), S("Zen Headbutt", "psychic", "dash")],
      3: [S("Dream Eater", "psychic", "beam"), S("Sky Attack", "flying", "nova")],
    },
  },
  ledyba: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 165, name: "Ledyba" }, { dex: 166, name: "Ledian" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Comet Punch", "normal", "dash")],
      2: [S("Silver Wind", "bug", "cone"), S("Mach Punch", "fighting", "dash")],
      3: [S("Double-Edge", "normal", "nova"), S("Bug Buzz", "bug", "cone")],
    },
  },
  spinarak: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 167, name: "Spinarak" }, { dex: 168, name: "Ariados" }],
    skills: {
      1: [S("Pin Missile", "bug", "projectile"), S("Constrict", "normal", "chain")],
      2: [S("Leech Life", "bug", "chain"), S("Shadow Sneak", "ghost", "dash")],
      3: [S("Psychic", "psychic", "beam"), S("Poison Jab", "poison", "dash")],
    },
  },
  chinchou: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 170, name: "Chinchou" }, { dex: 171, name: "Lanturn" }],
    skills: {
      1: [S("Water Gun", "water", "beam"), S("Bubble", "water", "cone")],
      2: [S("Signal Beam", "bug", "beam"), S("Bubble Beam", "water", "cone")],
      3: [S("Hydro Pump", "water", "beam"), S("Take Down", "normal", "dash")],
    },
  },
  pichu: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 172, name: "Pichu" }, { dex: 25, name: "Pikachu" }, { dex: 26, name: "Raichu" }],
    skills: {
      1: [S("Thunder Shock", "electric", "chain"), S("Quick Attack", "normal", "dash"), S("Quick Attack", "normal", "dash")],
      2: [S("Body Slam", "normal", "dash"), S("Slam", "normal", "dash"), S("Thunder Shock", "electric", "chain")],
      3: [S("Hyper Beam", "normal", "beam"), S("Thunder", "electric", "beam"), S("Thunderbolt", "electric", "beam")],
    },
  },
  cleffa: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 173, name: "Cleffa" }, { dex: 35, name: "Clefairy" }, { dex: 36, name: "Clefable" }],
    skills: {
      1: [S("Pound", "normal", "dash"), S("Double Slap", "normal", "chain"), S("Double Slap", "normal", "chain")],
      2: [S("Magical Leaf", "grass", "chain"), S("Wake-Up Slap", "fighting", "dash"), S("Body Slam", "normal", "dash")],
      3: [S("Hyper Beam", "normal", "beam"), S("Meteor Mash", "steel", "nova"), S("Hyper Beam", "normal", "beam")],
    },
  },
  igglybuff: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 174, name: "Igglybuff" }, { dex: 39, name: "Jigglypuff" }, { dex: 40, name: "Wigglytuff" }],
    skills: {
      1: [S("Pound", "normal", "dash"), S("Rollout", "rock", "nova"), S("Double Slap", "normal", "chain")],
      2: [S("Body Slam", "normal", "dash"), S("Wake-Up Slap", "fighting", "dash"), S("Body Slam", "normal", "dash")],
      3: [S("Hyper Beam", "normal", "beam"), S("Double-Edge", "normal", "nova"), S("Hyper Beam", "normal", "beam")],
    },
  },
  togepi: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 175, name: "Togepi" }, { dex: 176, name: "Togetic" }, { dex: 468, name: "Togekiss" }],
    skills: {
      1: [S("Ancient Power", "rock", "nova"), S("Ancient Power", "rock", "nova"), S("Air Slash", "flying", "projectile")],
      2: [S("Double-Edge", "normal", "nova"), S("Magical Leaf", "grass", "chain"), S("Aura Sphere", "fighting", "projectile")],
      3: [S("Last Resort", "normal", "dash"), S("Double-Edge", "normal", "nova"), S("Sky Attack", "flying", "nova")],
    },
  },
  natu: {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 177, name: "Natu" }, { dex: 178, name: "Xatu" }],
    skills: {
      1: [S("Peck", "flying", "dash"), S("Peck", "flying", "dash")],
      2: [S("Ominous Wind", "ghost", "cone"), S("Ominous Wind", "ghost", "cone")],
      3: [S("Psychic", "psychic", "beam"), S("Psychic", "psychic", "beam")],
    },
  },
  mareep: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 179, name: "Mareep" }, { dex: 180, name: "Flaaffy" }, { dex: 181, name: "Ampharos" }],
    skills: {
      1: [S("Thunder Shock", "electric", "chain"), S("Tackle", "normal", "dash"), S("Thunder Shock", "electric", "chain")],
      2: [S("Signal Beam", "bug", "beam"), S("Power Gem", "rock", "projectile"), S("Fire Punch", "fire", "dash")],
      3: [S("Thunder", "electric", "beam"), S("Discharge", "electric", "nova"), S("Thunder Punch", "electric", "dash")],
    },
  },
  bellossom: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 182, name: "Bellossom" }],
    skills: {
      1: [S("Mega Drain", "grass", "beam")],
      2: [S("Leaf Blade", "grass", "dash")],
      3: [S("Leaf Storm", "grass", "nova")],
    },
  },
  politoed: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 186, name: "Politoed" }],
    skills: {
      1: [S("Double Slap", "normal", "chain")],
      2: [S("Bounce", "flying", "nova")],
      3: [S("Hyper Voice", "normal", "cone")],
    },
  },
  hoppip: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 187, name: "Hoppip" }, { dex: 188, name: "Skiploom" }, { dex: 189, name: "Jumpluff" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Bullet Seed", "grass", "projectile"), S("Tackle", "normal", "dash")],
      2: [S("Giga Drain", "grass", "beam"), S("Mega Drain", "grass", "beam"), S("Giga Drain", "grass", "beam")],
      3: [S("Bounce", "flying", "nova"), S("U-turn", "bug", "dash"), S("Bounce", "flying", "nova")],
    },
  },
  aipom: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 190, name: "Aipom" }, { dex: 424, name: "Ambipom" }],
    skills: {
      1: [S("Astonish", "ghost", "dash"), S("Fury Swipes", "normal", "chain")],
      2: [S("Scratch", "normal", "dash"), S("Double Hit", "normal", "dash")],
      3: [S("Last Resort", "normal", "dash"), S("Swift", "normal", "nova")],
    },
  },
  sunkern: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 191, name: "Sunkern" }, { dex: 192, name: "Sunflora" }],
    skills: {
      1: [S("Mega Drain", "grass", "beam"), S("Absorb", "grass", "beam")],
      2: [S("Razor Leaf", "grass", "cone"), S("Petal Dance", "grass", "nova")],
      3: [S("Seed Bomb", "grass", "projectile"), S("Leaf Storm", "grass", "nova")],
    },
  },
  yanma: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 193, name: "Yanma" }, { dex: 469, name: "Yanmega" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Pursuit", "dark", "dash")],
      2: [S("Ancient Power", "rock", "nova"), S("Bug Bite", "bug", "dash")],
      3: [S("Bug Buzz", "bug", "cone"), S("Air Slash", "flying", "projectile")],
    },
  },
  wooper: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 194, name: "Wooper" }, { dex: 195, name: "Quagsire" }],
    skills: {
      1: [S("Mud Shot", "ground", "projectile"), S("Water Gun", "water", "beam")],
      2: [S("Slam", "normal", "dash"), S("Mud Bomb", "ground", "projectile")],
      3: [S("Earthquake", "ground", "nova"), S("Muddy Water", "water", "nova")],
    },
  },
  espeon: {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 196, name: "Espeon" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash")],
      2: [S("Swift", "normal", "nova")],
      3: [S("Last Resort", "normal", "dash")],
    },
  },
  umbreon: {
    color: "#6b5a73", el: "dark",
    forms: [{ dex: 197, name: "Umbreon" }],
    skills: {
      1: [S("Pursuit", "dark", "dash")],
      2: [S("Assurance", "dark", "dash")],
      3: [S("Last Resort", "normal", "dash")],
    },
  },
  murkrow: {
    color: "#6b5a73", el: "dark",
    forms: [{ dex: 198, name: "Murkrow" }, { dex: 430, name: "Honchkrow" }],
    skills: {
      1: [S("Peck", "flying", "dash"), S("Pursuit", "dark", "dash")],
      2: [S("Assurance", "dark", "dash"), S("Wing Attack", "flying", "dash")],
      3: [S("Sucker Punch", "dark", "dash"), S("Dark Pulse", "dark", "projectile")],
    },
  },
  slowking: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 199, name: "Slowking" }],
    skills: {
      1: [S("Water Gun", "water", "beam")],
      2: [S("Power Gem", "rock", "projectile")],
      3: [S("Psychic", "psychic", "beam")],
    },
  },
  misdreavus: {
    color: "#8a63c9", el: "ghost",
    forms: [{ dex: 200, name: "Misdreavus" }, { dex: 429, name: "Mismagius" }],
    skills: {
      1: [S("Payback", "dark", "dash"), S("Astonish", "ghost", "dash")],
      2: [S("Psybeam", "psychic", "beam"), S("Magical Leaf", "grass", "chain")],
      3: [S("Shadow Ball", "ghost", "projectile"), S("Hyper Beam", "normal", "beam")],
    },
  },
  unown: {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 201, name: "Unown" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Body Slam", "normal", "dash")],
      3: [S("Hyper Beam", "normal", "beam")],
    },
  },
  girafarig: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 203, name: "Girafarig" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Stomp", "normal", "dash")],
      3: [S("Psychic", "psychic", "beam")],
    },
  },
  pineco: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 204, name: "Pineco" }, { dex: 205, name: "Forretress" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Rapid Spin", "normal", "dash")],
      2: [S("Bug Bite", "bug", "dash"), S("Mirror Shot", "steel", "projectile")],
      3: [S("Double-Edge", "normal", "nova"), S("Zap Cannon", "electric", "beam")],
    },
  },
  dunsparce: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 206, name: "Dunsparce" }],
    skills: {
      1: [S("Rollout", "rock", "nova")],
      2: [S("Ancient Power", "rock", "nova")],
      3: [S("Take Down", "normal", "dash")],
    },
  },
  gligar: {
    color: "#d2a45a", el: "ground",
    forms: [{ dex: 207, name: "Gligar" }, { dex: 472, name: "Gliscor" }],
    skills: {
      1: [S("Poison Sting", "poison", "projectile"), S("Quick Attack", "normal", "dash")],
      2: [S("Feint Attack", "dark", "dash"), S("Thunder Fang", "electric", "dash")],
      3: [S("X-Scissor", "bug", "dash"), S("Poison Jab", "poison", "dash")],
    },
  },
  snubbull: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 209, name: "Snubbull" }, { dex: 210, name: "Granbull" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Rage", "normal", "dash")],
      2: [S("Ice Fang", "ice", "dash"), S("Fire Fang", "fire", "dash")],
      3: [S("Take Down", "normal", "dash"), S("Crunch", "dark", "dash")],
    },
  },
  qwilfish: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 211, name: "Qwilfish" }],
    skills: {
      1: [S("Rollout", "rock", "nova")],
      2: [S("Brine", "water", "projectile")],
      3: [S("Hydro Pump", "water", "beam")],
    },
  },
  shuckle: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 213, name: "Shuckle" }],
    skills: {
      1: [S("Constrict", "normal", "chain")],
      2: [S("Wrap", "normal", "chain")],
      3: [S("Bug Bite", "bug", "dash")],
    },
  },
  heracross: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 214, name: "Heracross" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Night Slash", "dark", "dash")],
      3: [S("Megahorn", "bug", "dash")],
    },
  },
  sneasel: {
    color: "#6b5a73", el: "dark",
    forms: [{ dex: 215, name: "Sneasel" }, { dex: 461, name: "Weavile" }],
    skills: {
      1: [S("Scratch", "normal", "dash"), S("Quick Attack", "normal", "dash")],
      2: [S("Metal Claw", "steel", "dash"), S("Icy Wind", "ice", "cone")],
      3: [S("Slash", "normal", "dash"), S("Dark Pulse", "dark", "projectile")],
    },
  },
  teddiursa: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 216, name: "Teddiursa" }, { dex: 217, name: "Ursaring" }],
    skills: {
      1: [S("Lick", "ghost", "chain"), S("Fury Swipes", "normal", "chain")],
      2: [S("Snore", "normal", "projectile"), S("Scratch", "normal", "dash")],
      3: [S("Thrash", "normal", "nova"), S("Hammer Arm", "fighting", "dash")],
    },
  },
  slugma: {
    color: "#ff7a2f", el: "fire",
    forms: [{ dex: 218, name: "Slugma" }, { dex: 219, name: "Magcargo" }],
    skills: {
      1: [S("Ember", "fire", "projectile"), S("Smog", "poison", "cone")],
      2: [S("Rock Slide", "rock", "cone"), S("Ancient Power", "rock", "nova")],
      3: [S("Flamethrower", "fire", "beam"), S("Earth Power", "ground", "projectile")],
    },
  },
  swinub: {
    color: "#8fe8f5", el: "ice",
    forms: [{ dex: 220, name: "Swinub" }, { dex: 221, name: "Piloswine" }, { dex: 473, name: "Mamoswine" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Peck", "flying", "dash"), S("Mud-Slap", "ground", "projectile")],
      2: [S("Icy Wind", "ice", "cone"), S("Mud Bomb", "ground", "projectile"), S("Ancient Power", "rock", "nova")],
      3: [S("Blizzard", "ice", "nova"), S("Earthquake", "ground", "nova"), S("Take Down", "normal", "dash")],
    },
  },
  corsola: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 222, name: "Corsola" }],
    skills: {
      1: [S("Spike Cannon", "normal", "projectile")],
      2: [S("Ancient Power", "rock", "nova")],
      3: [S("Earth Power", "ground", "projectile")],
    },
  },
  remoraid: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 223, name: "Remoraid" }, { dex: 224, name: "Octillery" }],
    skills: {
      1: [S("Water Gun", "water", "beam"), S("Rock Blast", "rock", "projectile")],
      2: [S("Aurora Beam", "ice", "beam"), S("Bubble Beam", "water", "cone")],
      3: [S("Hyper Beam", "normal", "beam"), S("Gunk Shot", "poison", "beam")],
    },
  },
  delibird: {
    color: "#8fe8f5", el: "ice",
    forms: [{ dex: 225, name: "Delibird" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Body Slam", "normal", "dash")],
      3: [S("Hyper Beam", "normal", "beam")],
    },
  },
  skarmory: {
    color: "#b9c4d6", el: "steel",
    forms: [{ dex: 227, name: "Skarmory" }],
    skills: {
      1: [S("Peck", "flying", "dash")],
      2: [S("Swift", "normal", "nova")],
      3: [S("Air Slash", "flying", "projectile")],
    },
  },
  houndour: {
    color: "#6b5a73", el: "dark",
    forms: [{ dex: 228, name: "Houndour" }, { dex: 229, name: "Houndoom" }],
    skills: {
      1: [S("Ember", "fire", "projectile"), S("Smog", "poison", "cone")],
      2: [S("Feint Attack", "dark", "dash"), S("Thunder Fang", "electric", "dash")],
      3: [S("Flamethrower", "fire", "beam"), S("Crunch", "dark", "dash")],
    },
  },
  phanpy: {
    color: "#d2a45a", el: "ground",
    forms: [{ dex: 231, name: "Phanpy" }, { dex: 232, name: "Donphan" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Knock Off", "dark", "projectile")],
      2: [S("Take Down", "normal", "dash"), S("Horn Attack", "normal", "dash")],
      3: [S("Last Resort", "normal", "dash"), S("Giga Impact", "normal", "nova")],
    },
  },
  stantler: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 234, name: "Stantler" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Stomp", "normal", "dash")],
      3: [S("Take Down", "normal", "dash")],
    },
  },
  smeargle: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 235, name: "Smeargle" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Body Slam", "normal", "dash")],
      3: [S("Hyper Beam", "normal", "beam")],
    },
  },
  tyrogue: {
    color: "#d9452f", el: "fighting",
    forms: [{ dex: 236, name: "Tyrogue" }, { dex: 106, name: "Hitmonlee" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Feint", "normal", "dash")],
      2: [S("Fake Out", "normal", "dash"), S("Jump Kick", "fighting", "dash")],
      3: [S("Hyper Beam", "normal", "beam"), S("Close Combat", "fighting", "dash")],
    },
  },
  hitmontop: {
    color: "#d9452f", el: "fighting",
    forms: [{ dex: 237, name: "Hitmontop" }],
    skills: {
      1: [S("Rapid Spin", "normal", "dash")],
      2: [S("Feint", "normal", "dash")],
      3: [S("Close Combat", "fighting", "dash")],
    },
  },
  smoochum: {
    color: "#8fe8f5", el: "ice",
    forms: [{ dex: 238, name: "Smoochum" }, { dex: 124, name: "Jynx" }],
    skills: {
      1: [S("Pound", "normal", "dash"), S("Lick", "ghost", "chain")],
      2: [S("Confusion", "psychic", "projectile"), S("Wake-Up Slap", "fighting", "dash")],
      3: [S("Blizzard", "ice", "nova"), S("Body Slam", "normal", "dash")],
    },
  },
  elekid: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 239, name: "Elekid" }, { dex: 125, name: "Electabuzz" }, { dex: 466, name: "Electivire" }],
    skills: {
      1: [S("Thunder Shock", "electric", "chain"), S("Quick Attack", "normal", "dash"), S("Swift", "normal", "nova")],
      2: [S("Thunder Punch", "electric", "dash"), S("Shock Wave", "electric", "chain"), S("Fire Punch", "fire", "dash")],
      3: [S("Thunder", "electric", "beam"), S("Thunderbolt", "electric", "beam"), S("Giga Impact", "normal", "nova")],
    },
  },
  magby: {
    color: "#ff7a2f", el: "fire",
    forms: [{ dex: 240, name: "Magby" }, { dex: 126, name: "Magmar" }, { dex: 467, name: "Magmortar" }],
    skills: {
      1: [S("Smog", "poison", "cone"), S("Fire Spin", "fire", "nova"), S("Ember", "fire", "projectile")],
      2: [S("Fire Punch", "fire", "dash"), S("Feint Attack", "dark", "dash"), S("Thunder Punch", "electric", "dash")],
      3: [S("Fire Blast", "fire", "nova"), S("Flamethrower", "fire", "beam"), S("Hyper Beam", "normal", "beam")],
    },
  },
  miltank: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 241, name: "Miltank" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Stomp", "normal", "dash")],
      3: [S("Body Slam", "normal", "dash")],
    },
  },
  larvitar: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 246, name: "Larvitar" }, { dex: 247, name: "Pupitar" }, { dex: 248, name: "Tyranitar" }],
    skills: {
      1: [S("Bite", "dark", "dash"), S("Payback", "dark", "dash"), S("Fire Fang", "fire", "dash")],
      2: [S("Crunch", "dark", "dash"), S("Dark Pulse", "dark", "projectile"), S("Rock Slide", "rock", "cone")],
      3: [S("Hyper Beam", "normal", "beam"), S("Stone Edge", "rock", "projectile"), S("Earthquake", "ground", "nova")],
    },
  },
  poochyena: {
    color: "#6b5a73", el: "dark",
    forms: [{ dex: 261, name: "Poochyena" }, { dex: 262, name: "Mightyena" }],
    skills: {
      1: [S("Assurance", "dark", "dash"), S("Tackle", "normal", "dash")],
      2: [S("Sucker Punch", "dark", "dash"), S("Thief", "dark", "dash")],
      3: [S("Take Down", "normal", "dash"), S("Bite", "dark", "dash")],
    },
  },
  zigzagoon: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 263, name: "Zigzagoon" }, { dex: 264, name: "Linoone" }],
    skills: {
      1: [S("Pin Missile", "bug", "projectile"), S("Fury Swipes", "normal", "chain")],
      2: [S("Covet", "normal", "dash"), S("Tackle", "normal", "dash")],
      3: [S("Headbutt", "normal", "dash"), S("Slash", "normal", "dash")],
    },
  },
  wurmple: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 265, name: "Wurmple" }, { dex: 266, name: "Silcoon" }, { dex: 267, name: "Beautifly" }],
    skills: {
      1: [S("Poison Sting", "poison", "projectile"), S("Tackle", "normal", "dash"), S("Gust", "flying", "cone")],
      2: [S("Tackle", "normal", "dash"), S("Body Slam", "normal", "dash"), S("Silver Wind", "bug", "cone")],
      3: [S("Bug Bite", "bug", "dash"), S("Hyper Beam", "normal", "beam"), S("Bug Buzz", "bug", "cone")],
    },
  },
  cascoon: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 268, name: "Cascoon" }, { dex: 269, name: "Dustox" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Confusion", "psychic", "projectile")],
      2: [S("Body Slam", "normal", "dash"), S("Silver Wind", "bug", "cone")],
      3: [S("Hyper Beam", "normal", "beam"), S("Bug Buzz", "bug", "cone")],
    },
  },
  lotad: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 270, name: "Lotad" }, { dex: 271, name: "Lombre" }, { dex: 272, name: "Ludicolo" }],
    skills: {
      1: [S("Astonish", "ghost", "dash"), S("Absorb", "grass", "beam"), S("Astonish", "ghost", "dash")],
      2: [S("Bubble Beam", "water", "cone"), S("Uproar", "normal", "cone"), S("Mega Drain", "grass", "beam")],
      3: [S("Energy Ball", "grass", "projectile"), S("Hydro Pump", "water", "beam"), S("Hyper Beam", "normal", "beam")],
    },
  },
  seedot: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 273, name: "Seedot" }, { dex: 274, name: "Nuzleaf" }, { dex: 275, name: "Shiftry" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Fake Out", "normal", "dash"), S("Razor Leaf", "grass", "cone")],
      2: [S("Body Slam", "normal", "dash"), S("Feint Attack", "dark", "dash"), S("Feint Attack", "dark", "dash")],
      3: [S("Hyper Beam", "normal", "beam"), S("Extrasensory", "psychic", "projectile"), S("Leaf Storm", "grass", "nova")],
    },
  },
  taillow: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 276, name: "Taillow" }, { dex: 277, name: "Swellow" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Peck", "flying", "dash")],
      2: [S("Wing Attack", "flying", "dash"), S("Pluck", "flying", "dash")],
      3: [S("Air Slash", "flying", "projectile"), S("Aerial Ace", "flying", "dash")],
    },
  },
  wingull: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 278, name: "Wingull" }, { dex: 279, name: "Pelipper" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Water Gun", "water", "beam")],
      2: [S("Wing Attack", "flying", "dash"), S("Payback", "dark", "dash")],
      3: [S("Air Slash", "flying", "projectile"), S("Hydro Pump", "water", "beam")],
    },
  },
  ralts: {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 280, name: "Ralts" }, { dex: 281, name: "Kirlia" }, { dex: 282, name: "Gardevoir" }],
    skills: {
      1: [S("Confusion", "psychic", "projectile"), S("Confusion", "psychic", "projectile"), S("Confusion", "psychic", "projectile")],
      2: [S("Psychic", "psychic", "beam"), S("Magical Leaf", "grass", "chain"), S("Psychic", "psychic", "beam")],
      3: [S("Dream Eater", "psychic", "beam"), S("Psychic", "psychic", "beam"), S("Dream Eater", "psychic", "beam")],
    },
  },
  surskit: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 283, name: "Surskit" }, { dex: 284, name: "Masquerain" }],
    skills: {
      1: [S("Bubble", "water", "cone"), S("Gust", "flying", "cone")],
      2: [S("Quick Attack", "normal", "dash"), S("Ominous Wind", "ghost", "cone")],
      3: [S("Bubble Beam", "water", "cone"), S("Bug Buzz", "bug", "cone")],
    },
  },
  shroomish: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 285, name: "Shroomish" }, { dex: 286, name: "Breloom" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Absorb", "grass", "beam")],
      2: [S("Giga Drain", "grass", "beam"), S("Force Palm", "fighting", "dash")],
      3: [S("Seed Bomb", "grass", "projectile"), S("Dynamic Punch", "fighting", "dash")],
    },
  },
  slakoth: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 287, name: "Slakoth" }, { dex: 288, name: "Vigoroth" }, { dex: 289, name: "Slaking" }],
    skills: {
      1: [S("Scratch", "normal", "dash"), S("Fury Swipes", "normal", "chain"), S("Covet", "normal", "dash")],
      2: [S("Covet", "normal", "dash"), S("Uproar", "normal", "cone"), S("Punishment", "dark", "dash")],
      3: [S("Feint Attack", "dark", "dash"), S("Slash", "normal", "dash"), S("Hammer Arm", "fighting", "dash")],
    },
  },
  nincada: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 290, name: "Nincada" }, { dex: 291, name: "Ninjask" }],
    skills: {
      1: [S("Leech Life", "bug", "chain"), S("Fury Swipes", "normal", "chain")],
      2: [S("Scratch", "normal", "dash"), S("Bug Bite", "bug", "dash")],
      3: [S("Dig", "ground", "dash"), S("X-Scissor", "bug", "dash")],
    },
  },
  shedinja: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 292, name: "Shedinja" }],
    skills: {
      1: [S("Leech Life", "bug", "chain")],
      2: [S("Scratch", "normal", "dash")],
      3: [S("Shadow Ball", "ghost", "projectile")],
    },
  },
  whismur: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 293, name: "Whismur" }, { dex: 294, name: "Loudred" }, { dex: 295, name: "Exploud" }],
    skills: {
      1: [S("Pound", "normal", "dash"), S("Astonish", "ghost", "dash"), S("Fire Fang", "fire", "dash")],
      2: [S("Uproar", "normal", "cone"), S("Bite", "dark", "dash"), S("Thunder Fang", "electric", "dash")],
      3: [S("Hyper Voice", "normal", "cone"), S("Stomp", "normal", "dash"), S("Hyper Beam", "normal", "beam")],
    },
  },
  makuhita: {
    color: "#d9452f", el: "fighting",
    forms: [{ dex: 296, name: "Makuhita" }, { dex: 297, name: "Hariyama" }],
    skills: {
      1: [S("Knock Off", "dark", "projectile"), S("Arm Thrust", "fighting", "dash")],
      2: [S("Smelling Salts", "normal", "dash"), S("Force Palm", "fighting", "dash")],
      3: [S("Close Combat", "fighting", "dash"), S("Vital Throw", "fighting", "projectile")],
    },
  },
  azurill: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 298, name: "Azurill" }, { dex: 183, name: "Marill" }, { dex: 184, name: "Azumarill" }],
    skills: {
      1: [S("Bubble", "water", "cone"), S("Tackle", "normal", "dash"), S("Rollout", "rock", "nova")],
      2: [S("Water Gun", "water", "beam"), S("Bubble Beam", "water", "cone"), S("Aqua Tail", "water", "dash")],
      3: [S("Slam", "normal", "dash"), S("Hydro Pump", "water", "beam"), S("Double-Edge", "normal", "nova")],
    },
  },
  nosepass: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 299, name: "Nosepass" }, { dex: 476, name: "Probopass" }],
    skills: {
      1: [S("Rock Throw", "rock", "projectile"), S("Magnet Bomb", "steel", "projectile")],
      2: [S("Discharge", "electric", "nova"), S("Rock Slide", "rock", "cone")],
      3: [S("Zap Cannon", "electric", "beam"), S("Stone Edge", "rock", "projectile")],
    },
  },
  skitty: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 300, name: "Skitty" }, { dex: 301, name: "Delcatty" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Double Slap", "normal", "chain")],
      2: [S("Covet", "normal", "dash"), S("Fake Out", "normal", "dash")],
      3: [S("Double-Edge", "normal", "nova"), S("Hyper Beam", "normal", "beam")],
    },
  },
  sableye: {
    color: "#6b5a73", el: "dark",
    forms: [{ dex: 302, name: "Sableye" }],
    skills: {
      1: [S("Astonish", "ghost", "dash")],
      2: [S("Feint Attack", "dark", "dash")],
      3: [S("Shadow Ball", "ghost", "projectile")],
    },
  },
  mawile: {
    color: "#b9c4d6", el: "steel",
    forms: [{ dex: 303, name: "Mawile" }],
    skills: {
      1: [S("Vise Grip", "normal", "dash")],
      2: [S("Feint Attack", "dark", "dash")],
      3: [S("Iron Head", "steel", "dash")],
    },
  },
  aron: {
    color: "#b9c4d6", el: "steel",
    forms: [{ dex: 304, name: "Aron" }, { dex: 305, name: "Lairon" }, { dex: 306, name: "Aggron" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Mud-Slap", "ground", "projectile"), S("Tackle", "normal", "dash")],
      2: [S("Iron Head", "steel", "dash"), S("Headbutt", "normal", "dash"), S("Metal Claw", "steel", "dash")],
      3: [S("Double-Edge", "normal", "nova"), S("Iron Tail", "steel", "dash"), S("Take Down", "normal", "dash")],
    },
  },
  meditite: {
    color: "#d9452f", el: "fighting",
    forms: [{ dex: 307, name: "Meditite" }, { dex: 308, name: "Medicham" }],
    skills: {
      1: [S("Confusion", "psychic", "projectile"), S("Feint", "normal", "dash")],
      2: [S("Force Palm", "fighting", "dash"), S("Fire Punch", "fire", "dash")],
      3: [S("High Jump Kick", "fighting", "dash"), S("Thunder Punch", "electric", "dash")],
    },
  },
  electrike: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 309, name: "Electrike" }, { dex: 310, name: "Manectric" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Tackle", "normal", "dash")],
      2: [S("Spark", "electric", "chain"), S("Fire Fang", "fire", "dash")],
      3: [S("Thunder", "electric", "beam"), S("Discharge", "electric", "nova")],
    },
  },
  plusle: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 311, name: "Plusle" }],
    skills: {
      1: [S("Swift", "normal", "nova")],
      2: [S("Spark", "electric", "chain")],
      3: [S("Last Resort", "normal", "dash")],
    },
  },
  minun: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 312, name: "Minun" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash")],
      2: [S("Spark", "electric", "chain")],
      3: [S("Thunder", "electric", "beam")],
    },
  },
  volbeat: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 313, name: "Volbeat" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash")],
      2: [S("Zen Headbutt", "psychic", "dash")],
      3: [S("Double-Edge", "normal", "nova")],
    },
  },
  illumise: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 314, name: "Illumise" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash")],
      2: [S("Covet", "normal", "dash")],
      3: [S("Bug Buzz", "bug", "cone")],
    },
  },
  gulpin: {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 316, name: "Gulpin" }, { dex: 317, name: "Swalot" }],
    skills: {
      1: [S("Pound", "normal", "dash"), S("Pound", "normal", "dash")],
      2: [S("Sludge Bomb", "poison", "projectile"), S("Sludge", "poison", "projectile")],
      3: [S("Gunk Shot", "poison", "beam"), S("Body Slam", "normal", "dash")],
    },
  },
  carvanha: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 318, name: "Carvanha" }, { dex: 319, name: "Sharpedo" }],
    skills: {
      1: [S("Aqua Jet", "water", "dash"), S("Rage", "normal", "dash")],
      2: [S("Bite", "dark", "dash"), S("Ice Fang", "ice", "dash")],
      3: [S("Take Down", "normal", "dash"), S("Skull Bash", "normal", "dash")],
    },
  },
  wailmer: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 320, name: "Wailmer" }, { dex: 321, name: "Wailord" }],
    skills: {
      1: [S("Rollout", "rock", "nova"), S("Whirlpool", "water", "nova")],
      2: [S("Brine", "water", "projectile"), S("Water Pulse", "water", "projectile")],
      3: [S("Water Spout", "water", "nova"), S("Hydro Pump", "water", "beam")],
    },
  },
  numel: {
    color: "#ff7a2f", el: "fire",
    forms: [{ dex: 322, name: "Numel" }, { dex: 323, name: "Camerupt" }],
    skills: {
      1: [S("Ember", "fire", "projectile"), S("Tackle", "normal", "dash")],
      2: [S("Earth Power", "ground", "projectile"), S("Take Down", "normal", "dash")],
      3: [S("Double-Edge", "normal", "nova"), S("Eruption", "fire", "nova")],
    },
  },
  torkoal: {
    color: "#ff7a2f", el: "fire",
    forms: [{ dex: 324, name: "Torkoal" }],
    skills: {
      1: [S("Smog", "poison", "cone")],
      2: [S("Lava Plume", "fire", "nova")],
      3: [S("Heat Wave", "fire", "cone")],
    },
  },
  spoink: {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 325, name: "Spoink" }, { dex: 326, name: "Grumpig" }],
    skills: {
      1: [S("Payback", "dark", "dash"), S("Snore", "normal", "projectile")],
      2: [S("Power Gem", "rock", "projectile"), S("Psybeam", "psychic", "beam")],
      3: [S("Psychic", "psychic", "beam"), S("Bounce", "flying", "nova")],
    },
  },
  spinda: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 327, name: "Spinda" }],
    skills: {
      1: [S("Uproar", "normal", "cone")],
      2: [S("Dizzy Punch", "normal", "dash")],
      3: [S("Double-Edge", "normal", "nova")],
    },
  },
  trapinch: {
    color: "#d2a45a", el: "ground",
    forms: [{ dex: 328, name: "Trapinch" }, { dex: 329, name: "Vibrava" }, { dex: 330, name: "Flygon" }],
    skills: {
      1: [S("Feint", "normal", "dash"), S("Sand Tomb", "ground", "nova"), S("Feint Attack", "dark", "dash")],
      2: [S("Crunch", "dark", "dash"), S("Feint Attack", "dark", "dash"), S("Dragon Breath", "dragon", "cone")],
      3: [S("Hyper Beam", "normal", "beam"), S("Dragon Breath", "dragon", "cone"), S("Dragon Claw", "dragon", "dash")],
    },
  },
  cacnea: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 331, name: "Cacnea" }, { dex: 332, name: "Cacturne" }],
    skills: {
      1: [S("Poison Sting", "poison", "projectile"), S("Pin Missile", "bug", "projectile")],
      2: [S("Payback", "dark", "dash"), S("Revenge", "fighting", "dash")],
      3: [S("Sucker Punch", "dark", "dash"), S("Needle Arm", "grass", "projectile")],
    },
  },
  swablu: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 333, name: "Swablu" }, { dex: 334, name: "Altaria" }],
    skills: {
      1: [S("Astonish", "ghost", "dash"), S("Fury Attack", "normal", "chain")],
      2: [S("Peck", "flying", "dash"), S("Dragon Breath", "dragon", "cone")],
      3: [S("Dragon Pulse", "dragon", "projectile"), S("Sky Attack", "flying", "nova")],
    },
  },
  zangoose: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 335, name: "Zangoose" }],
    skills: {
      1: [S("Scratch", "normal", "dash")],
      2: [S("False Swipe", "normal", "dash")],
      3: [S("Close Combat", "fighting", "dash")],
    },
  },
  seviper: {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 336, name: "Seviper" }],
    skills: {
      1: [S("Lick", "ghost", "chain")],
      2: [S("Bite", "dark", "dash")],
      3: [S("Poison Jab", "poison", "dash")],
    },
  },
  lunatone: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 337, name: "Lunatone" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Rock Throw", "rock", "projectile")],
      3: [S("Psychic", "psychic", "beam")],
    },
  },
  solrock: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 338, name: "Solrock" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Rock Throw", "rock", "projectile")],
      3: [S("Solar Beam", "grass", "beam")],
    },
  },
  barboach: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 339, name: "Barboach" }, { dex: 340, name: "Whiscash" }],
    skills: {
      1: [S("Water Gun", "water", "beam"), S("Mud-Slap", "ground", "projectile")],
      2: [S("Water Pulse", "water", "projectile"), S("Mud Bomb", "ground", "projectile")],
      3: [S("Earthquake", "ground", "nova"), S("Aqua Tail", "water", "dash")],
    },
  },
  corphish: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 341, name: "Corphish" }, { dex: 342, name: "Crawdaunt" }],
    skills: {
      1: [S("Knock Off", "dark", "projectile"), S("Bubble", "water", "cone")],
      2: [S("Bubble Beam", "water", "cone"), S("Swift", "normal", "nova")],
      3: [S("Crabhammer", "water", "dash"), S("Crunch", "dark", "dash")],
    },
  },
  baltoy: {
    color: "#d2a45a", el: "ground",
    forms: [{ dex: 343, name: "Baltoy" }, { dex: 344, name: "Claydol" }],
    skills: {
      1: [S("Mud-Slap", "ground", "projectile"), S("Rapid Spin", "normal", "dash")],
      2: [S("Rock Tomb", "rock", "projectile"), S("Ancient Power", "rock", "nova")],
      3: [S("Earth Power", "ground", "projectile"), S("Hyper Beam", "normal", "beam")],
    },
  },
  lileep: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 345, name: "Lileep" }, { dex: 346, name: "Cradily" }],
    skills: {
      1: [S("Astonish", "ghost", "dash"), S("Constrict", "normal", "chain")],
      2: [S("Acid", "poison", "nova"), S("Astonish", "ghost", "dash")],
      3: [S("Energy Ball", "grass", "projectile"), S("Ancient Power", "rock", "nova")],
    },
  },
  anorith: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 347, name: "Anorith" }, { dex: 348, name: "Armaldo" }],
    skills: {
      1: [S("Rock Blast", "rock", "projectile"), S("Fury Cutter", "bug", "dash")],
      2: [S("Metal Claw", "steel", "dash"), S("Water Gun", "water", "beam")],
      3: [S("X-Scissor", "bug", "dash"), S("Crush Claw", "normal", "dash")],
    },
  },
  feebas: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 349, name: "Feebas" }, { dex: 350, name: "Milotic" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Water Gun", "water", "beam")],
      2: [S("Body Slam", "normal", "dash"), S("Water Pulse", "water", "projectile")],
      3: [S("Hyper Beam", "normal", "beam"), S("Hydro Pump", "water", "beam")],
    },
  },
  castform: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 351, name: "Castform" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Powder Snow", "ice", "cone")],
      3: [S("Water Gun", "water", "beam")],
    },
  },
  kecleon: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 352, name: "Kecleon" }],
    skills: {
      1: [S("Lick", "ghost", "chain")],
      2: [S("Feint", "normal", "dash")],
      3: [S("Sucker Punch", "dark", "dash")],
    },
  },
  shuppet: {
    color: "#8a63c9", el: "ghost",
    forms: [{ dex: 353, name: "Shuppet" }, { dex: 354, name: "Banette" }],
    skills: {
      1: [S("Shadow Sneak", "ghost", "dash"), S("Knock Off", "dark", "projectile")],
      2: [S("Feint Attack", "dark", "dash"), S("Shadow Sneak", "ghost", "dash")],
      3: [S("Sucker Punch", "dark", "dash"), S("Shadow Ball", "ghost", "projectile")],
    },
  },
  duskull: {
    color: "#8a63c9", el: "ghost",
    forms: [{ dex: 355, name: "Duskull" }, { dex: 356, name: "Dusclops" }, { dex: 477, name: "Dusknoir" }],
    skills: {
      1: [S("Astonish", "ghost", "dash"), S("Bind", "normal", "chain"), S("Shadow Sneak", "ghost", "dash")],
      2: [S("Pursuit", "dark", "dash"), S("Shadow Punch", "ghost", "dash"), S("Fire Punch", "fire", "dash")],
      3: [S("Payback", "dark", "dash"), S("Thunder Punch", "electric", "dash"), S("Ice Punch", "ice", "dash")],
    },
  },
  tropius: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 357, name: "Tropius" }],
    skills: {
      1: [S("Razor Leaf", "grass", "cone")],
      2: [S("Air Slash", "flying", "projectile")],
      3: [S("Leaf Storm", "grass", "nova")],
    },
  },
  absol: {
    color: "#6b5a73", el: "dark",
    forms: [{ dex: 359, name: "Absol" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash")],
      2: [S("Slash", "normal", "dash")],
      3: [S("Sucker Punch", "dark", "dash")],
    },
  },
  wynaut: {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 360, name: "Wynaut" }, { dex: 202, name: "Wobbuffet" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Tackle", "normal", "dash")],
      2: [S("Body Slam", "normal", "dash"), S("Body Slam", "normal", "dash")],
      3: [S("Hyper Beam", "normal", "beam"), S("Hyper Beam", "normal", "beam")],
    },
  },
  snorunt: {
    color: "#8fe8f5", el: "ice",
    forms: [{ dex: 361, name: "Snorunt" }, { dex: 362, name: "Glalie" }],
    skills: {
      1: [S("Ice Shard", "ice", "projectile"), S("Icy Wind", "ice", "cone")],
      2: [S("Ice Fang", "ice", "dash"), S("Headbutt", "normal", "dash")],
      3: [S("Blizzard", "ice", "nova"), S("Ice Beam", "ice", "beam")],
    },
  },
  spheal: {
    color: "#8fe8f5", el: "ice",
    forms: [{ dex: 363, name: "Spheal" }, { dex: 364, name: "Sealeo" }, { dex: 365, name: "Walrein" }],
    skills: {
      1: [S("Powder Snow", "ice", "cone"), S("Ice Ball", "ice", "projectile"), S("Ice Fang", "ice", "dash")],
      2: [S("Snore", "normal", "projectile"), S("Water Gun", "water", "beam"), S("Aurora Beam", "ice", "beam")],
      3: [S("Blizzard", "ice", "nova"), S("Body Slam", "normal", "dash"), S("Crunch", "dark", "dash")],
    },
  },
  clamperl: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 366, name: "Clamperl" }, { dex: 367, name: "Huntail" }],
    skills: {
      1: [S("Whirlpool", "water", "nova"), S("Bite", "dark", "dash")],
      2: [S("Clamp", "water", "chain"), S("Brine", "water", "projectile")],
      3: [S("Water Gun", "water", "beam"), S("Hydro Pump", "water", "beam")],
    },
  },
  gorebyss: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 368, name: "Gorebyss" }],
    skills: {
      1: [S("Confusion", "psychic", "projectile")],
      2: [S("Dive", "water", "dash")],
      3: [S("Hydro Pump", "water", "beam")],
    },
  },
  relicanth: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 369, name: "Relicanth" }],
    skills: {
      1: [S("Water Gun", "water", "beam")],
      2: [S("Dive", "water", "dash")],
      3: [S("Head Smash", "rock", "nova")],
    },
  },
  luvdisc: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 370, name: "Luvdisc" }],
    skills: {
      1: [S("Tackle", "normal", "dash")],
      2: [S("Water Pulse", "water", "projectile")],
      3: [S("Take Down", "normal", "dash")],
    },
  },
  bagon: {
    color: "#7a5cff", el: "dragon",
    forms: [{ dex: 371, name: "Bagon" }, { dex: 372, name: "Shelgon" }, { dex: 373, name: "Salamence" }],
    skills: {
      1: [S("Ember", "fire", "projectile"), S("Rage", "normal", "dash"), S("Bite", "dark", "dash")],
      2: [S("Headbutt", "normal", "dash"), S("Dragon Breath", "dragon", "cone"), S("Thunder Fang", "electric", "dash")],
      3: [S("Double-Edge", "normal", "nova"), S("Dragon Claw", "dragon", "dash"), S("Fly", "flying", "dash")],
    },
  },
  beldum: {
    color: "#b9c4d6", el: "steel",
    forms: [{ dex: 374, name: "Beldum" }, { dex: 375, name: "Metang" }, { dex: 376, name: "Metagross" }],
    skills: {
      1: [S("Take Down", "normal", "dash"), S("Bullet Punch", "steel", "dash"), S("Pursuit", "dark", "dash")],
      2: [S("Body Slam", "normal", "dash"), S("Zen Headbutt", "psychic", "dash"), S("Psychic", "psychic", "beam")],
      3: [S("Hyper Beam", "normal", "beam"), S("Hyper Beam", "normal", "beam"), S("Meteor Mash", "steel", "nova")],
    },
  },
  starly: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 396, name: "Starly" }, { dex: 397, name: "Staravia" }, { dex: 398, name: "Staraptor" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Tackle", "normal", "dash"), S("Quick Attack", "normal", "dash")],
      2: [S("Aerial Ace", "flying", "dash"), S("Wing Attack", "flying", "dash"), S("Aerial Ace", "flying", "dash")],
      3: [S("Brave Bird", "flying", "dash"), S("Take Down", "normal", "dash"), S("Close Combat", "fighting", "dash")],
    },
  },
  bidoof: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 399, name: "Bidoof" }, { dex: 400, name: "Bibarel" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Rollout", "rock", "nova")],
      2: [S("Hyper Fang", "normal", "dash"), S("Headbutt", "normal", "dash")],
      3: [S("Superpower", "fighting", "dash"), S("Take Down", "normal", "dash")],
    },
  },
  kricketot: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 401, name: "Kricketot" }, { dex: 402, name: "Kricketune" }],
    skills: {
      1: [S("Bug Bite", "bug", "dash"), S("Leech Life", "bug", "chain")],
      2: [S("Body Slam", "normal", "dash"), S("Night Slash", "dark", "dash")],
      3: [S("Hyper Beam", "normal", "beam"), S("Bug Buzz", "bug", "cone")],
    },
  },
  shinx: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 403, name: "Shinx" }, { dex: 404, name: "Luxio" }, { dex: 405, name: "Luxray" }],
    skills: {
      1: [S("Bite", "dark", "dash"), S("Tackle", "normal", "dash"), S("Bite", "dark", "dash")],
      2: [S("Thunder Fang", "electric", "dash"), S("Spark", "electric", "chain"), S("Thunder Fang", "electric", "dash")],
      3: [S("Discharge", "electric", "nova"), S("Crunch", "dark", "dash"), S("Discharge", "electric", "nova")],
    },
  },
  budew: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 406, name: "Budew" }, { dex: 315, name: "Roselia" }, { dex: 407, name: "Roserade" }],
    skills: {
      1: [S("Absorb", "grass", "beam"), S("Poison Sting", "poison", "projectile"), S("Poison Sting", "poison", "projectile")],
      2: [S("Mega Drain", "grass", "beam"), S("Magical Leaf", "grass", "chain"), S("Mega Drain", "grass", "beam")],
      3: [S("Hyper Beam", "normal", "beam"), S("Petal Dance", "grass", "nova"), S("Magical Leaf", "grass", "chain")],
    },
  },
  cranidos: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 408, name: "Cranidos" }, { dex: 409, name: "Rampardos" }],
    skills: {
      1: [S("Assurance", "dark", "dash"), S("Pursuit", "dark", "dash")],
      2: [S("Headbutt", "normal", "dash"), S("Ancient Power", "rock", "nova")],
      3: [S("Head Smash", "rock", "nova"), S("Take Down", "normal", "dash")],
    },
  },
  shieldon: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 410, name: "Shieldon" }, { dex: 411, name: "Bastiodon" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Tackle", "normal", "dash")],
      2: [S("Iron Head", "steel", "dash"), S("Ancient Power", "rock", "nova")],
      3: [S("Take Down", "normal", "dash"), S("Iron Head", "steel", "dash")],
    },
  },
  burmy: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 412, name: "Burmy" }, { dex: 413, name: "Wormadam" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Confusion", "psychic", "projectile")],
      2: [S("Bug Bite", "bug", "dash"), S("Razor Leaf", "grass", "cone")],
      3: [S("Hyper Beam", "normal", "beam"), S("Leaf Storm", "grass", "nova")],
    },
  },
  mothim: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 414, name: "Mothim" }],
    skills: {
      1: [S("Gust", "flying", "cone")],
      2: [S("Silver Wind", "bug", "cone")],
      3: [S("Bug Buzz", "bug", "cone")],
    },
  },
  combee: {
    color: "#a8c63a", el: "bug",
    forms: [{ dex: 415, name: "Combee" }, { dex: 416, name: "Vespiquen" }],
    skills: {
      1: [S("Gust", "flying", "cone"), S("Poison Sting", "poison", "projectile")],
      2: [S("Bug Bite", "bug", "dash"), S("Pursuit", "dark", "dash")],
      3: [S("Hyper Beam", "normal", "beam"), S("Attack Order", "bug", "dash")],
    },
  },
  pachirisu: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 417, name: "Pachirisu" }],
    skills: {
      1: [S("Swift", "normal", "nova")],
      2: [S("Spark", "electric", "chain")],
      3: [S("Last Resort", "normal", "dash")],
    },
  },
  buizel: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 418, name: "Buizel" }, { dex: 419, name: "Floatzel" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Whirlpool", "water", "nova")],
      2: [S("Pursuit", "dark", "dash"), S("Aqua Jet", "water", "dash")],
      3: [S("Razor Wind", "normal", "cone"), S("Crunch", "dark", "dash")],
    },
  },
  cherubi: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 420, name: "Cherubi" }, { dex: 421, name: "Cherrim" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Tackle", "normal", "dash")],
      2: [S("Take Down", "normal", "dash"), S("Magical Leaf", "grass", "chain")],
      3: [S("Solar Beam", "grass", "beam"), S("Petal Dance", "grass", "nova")],
    },
  },
  shellos: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 422, name: "Shellos" }, { dex: 423, name: "Gastrodon" }],
    skills: {
      1: [S("Water Pulse", "water", "projectile"), S("Mud-Slap", "ground", "projectile")],
      2: [S("Mud Bomb", "ground", "projectile"), S("Water Pulse", "water", "projectile")],
      3: [S("Muddy Water", "water", "nova"), S("Body Slam", "normal", "dash")],
    },
  },
  drifloon: {
    color: "#8a63c9", el: "ghost",
    forms: [{ dex: 425, name: "Drifloon" }, { dex: 426, name: "Drifblim" }],
    skills: {
      1: [S("Astonish", "ghost", "dash"), S("Constrict", "normal", "chain")],
      2: [S("Payback", "dark", "dash"), S("Gust", "flying", "cone")],
      3: [S("Shadow Ball", "ghost", "projectile"), S("Ominous Wind", "ghost", "cone")],
    },
  },
  buneary: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 427, name: "Buneary" }, { dex: 428, name: "Lopunny" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Quick Attack", "normal", "dash")],
      2: [S("Dizzy Punch", "normal", "dash"), S("Pound", "normal", "dash")],
      3: [S("Bounce", "flying", "nova"), S("Jump Kick", "fighting", "dash")],
    },
  },
  glameow: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 431, name: "Glameow" }, { dex: 432, name: "Purugly" }],
    skills: {
      1: [S("Fake Out", "normal", "dash"), S("Fury Swipes", "normal", "chain")],
      2: [S("Feint Attack", "dark", "dash"), S("Scratch", "normal", "dash")],
      3: [S("Sucker Punch", "dark", "dash"), S("Body Slam", "normal", "dash")],
    },
  },
  chingling: {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 433, name: "Chingling" }, { dex: 358, name: "Chimecho" }],
    skills: {
      1: [S("Astonish", "ghost", "dash"), S("Wrap", "normal", "chain")],
      2: [S("Confusion", "psychic", "projectile"), S("Uproar", "normal", "cone")],
      3: [S("Last Resort", "normal", "dash"), S("Double-Edge", "normal", "nova")],
    },
  },
  stunky: {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 434, name: "Stunky" }, { dex: 435, name: "Skuntank" }],
    skills: {
      1: [S("Scratch", "normal", "dash"), S("Fury Swipes", "normal", "chain")],
      2: [S("Feint", "normal", "dash"), S("Slash", "normal", "dash")],
      3: [S("Night Slash", "dark", "dash"), S("Flamethrower", "fire", "beam")],
    },
  },
  bronzor: {
    color: "#b9c4d6", el: "steel",
    forms: [{ dex: 436, name: "Bronzor" }, { dex: 437, name: "Bronzong" }],
    skills: {
      1: [S("Confusion", "psychic", "projectile"), S("Tackle", "normal", "dash")],
      2: [S("Payback", "dark", "dash"), S("Confusion", "psychic", "projectile")],
      3: [S("Extrasensory", "psychic", "projectile"), S("Feint Attack", "dark", "dash")],
    },
  },
  bonsly: {
    color: "#b8a86b", el: "rock",
    forms: [{ dex: 438, name: "Bonsly" }, { dex: 185, name: "Sudowoodo" }],
    skills: {
      1: [S("Rock Tomb", "rock", "projectile"), S("Rock Throw", "rock", "projectile")],
      2: [S("Rock Slide", "rock", "cone"), S("Slam", "normal", "dash")],
      3: [S("Double-Edge", "normal", "nova"), S("Wood Hammer", "grass", "nova")],
    },
  },
  "mime-jr": {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 439, name: "Mime Jr." }, { dex: 122, name: "Mr. Mime" }],
    skills: {
      1: [S("Double Slap", "normal", "chain"), S("Double Slap", "normal", "chain")],
      2: [S("Psybeam", "psychic", "beam"), S("Confusion", "psychic", "projectile")],
      3: [S("Psychic", "psychic", "beam"), S("Magical Leaf", "grass", "chain")],
    },
  },
  happiny: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 440, name: "Happiny" }, { dex: 113, name: "Chansey" }, { dex: 242, name: "Blissey" }],
    skills: {
      1: [S("Pound", "normal", "dash"), S("Double Slap", "normal", "chain"), S("Double Slap", "normal", "chain")],
      2: [S("Body Slam", "normal", "dash"), S("Egg Bomb", "normal", "projectile"), S("Egg Bomb", "normal", "projectile")],
      3: [S("Hyper Beam", "normal", "beam"), S("Double-Edge", "normal", "nova"), S("Double-Edge", "normal", "nova")],
    },
  },
  chatot: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 441, name: "Chatot" }],
    skills: {
      1: [S("Peck", "flying", "dash")],
      2: [S("Uproar", "normal", "cone")],
      3: [S("Hyper Voice", "normal", "cone")],
    },
  },
  spiritomb: {
    color: "#8a63c9", el: "ghost",
    forms: [{ dex: 442, name: "Spiritomb" }],
    skills: {
      1: [S("Shadow Sneak", "ghost", "dash")],
      2: [S("Ominous Wind", "ghost", "cone")],
      3: [S("Dream Eater", "psychic", "beam")],
    },
  },
  gible: {
    color: "#7a5cff", el: "dragon",
    forms: [{ dex: 443, name: "Gible" }, { dex: 444, name: "Gabite" }, { dex: 445, name: "Garchomp" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Sand Tomb", "ground", "nova"), S("Fire Fang", "fire", "dash")],
      2: [S("Dragon Claw", "dragon", "dash"), S("Slash", "normal", "dash"), S("Dig", "ground", "dash")],
      3: [S("Dragon Rush", "dragon", "nova"), S("Take Down", "normal", "dash"), S("Crunch", "dark", "dash")],
    },
  },
  munchlax: {
    color: "#e6e0d0", el: "normal",
    forms: [{ dex: 446, name: "Munchlax" }, { dex: 143, name: "Snorlax" }],
    skills: {
      1: [S("Rollout", "rock", "nova"), S("Lick", "ghost", "chain")],
      2: [S("Tackle", "normal", "dash"), S("Snore", "normal", "projectile")],
      3: [S("Last Resort", "normal", "dash"), S("Giga Impact", "normal", "nova")],
    },
  },
  riolu: {
    color: "#d9452f", el: "fighting",
    forms: [{ dex: 447, name: "Riolu" }, { dex: 448, name: "Lucario" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash"), S("Bone Rush", "ground", "dash")],
      2: [S("Feint", "normal", "dash"), S("Dark Pulse", "dark", "projectile")],
      3: [S("Force Palm", "fighting", "dash"), S("Close Combat", "fighting", "dash")],
    },
  },
  hippopotas: {
    color: "#d2a45a", el: "ground",
    forms: [{ dex: 449, name: "Hippopotas" }, { dex: 450, name: "Hippowdon" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Sand Tomb", "ground", "nova")],
      2: [S("Crunch", "dark", "dash"), S("Thunder Fang", "electric", "dash")],
      3: [S("Double-Edge", "normal", "nova"), S("Earthquake", "ground", "nova")],
    },
  },
  skorupi: {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 451, name: "Skorupi" }, { dex: 452, name: "Drapion" }],
    skills: {
      1: [S("Poison Sting", "poison", "projectile"), S("Knock Off", "dark", "projectile")],
      2: [S("Bite", "dark", "dash"), S("Fire Fang", "fire", "dash")],
      3: [S("Crunch", "dark", "dash"), S("Cross Poison", "poison", "dash")],
    },
  },
  croagunk: {
    color: "#b45fd1", el: "poison",
    forms: [{ dex: 453, name: "Croagunk" }, { dex: 454, name: "Toxicroak" }],
    skills: {
      1: [S("Mud-Slap", "ground", "projectile"), S("Poison Sting", "poison", "projectile")],
      2: [S("Revenge", "fighting", "dash"), S("Feint Attack", "dark", "dash")],
      3: [S("Sludge Bomb", "poison", "projectile"), S("Poison Jab", "poison", "dash")],
    },
  },
  carnivine: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 455, name: "Carnivine" }],
    skills: {
      1: [S("Vine Whip", "grass", "chain")],
      2: [S("Feint Attack", "dark", "dash")],
      3: [S("Power Whip", "grass", "chain")],
    },
  },
  finneon: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 456, name: "Finneon" }, { dex: 457, name: "Lumineon" }],
    skills: {
      1: [S("Pound", "normal", "dash"), S("Whirlpool", "water", "nova")],
      2: [S("Water Pulse", "water", "projectile"), S("Gust", "flying", "cone")],
      3: [S("Bounce", "flying", "nova"), S("U-turn", "bug", "dash")],
    },
  },
  mantyke: {
    color: "#3fa7ff", el: "water",
    forms: [{ dex: 458, name: "Mantyke" }, { dex: 226, name: "Mantine" }],
    skills: {
      1: [S("Tackle", "normal", "dash"), S("Bubble", "water", "cone")],
      2: [S("Bubble Beam", "water", "cone"), S("Psybeam", "psychic", "beam")],
      3: [S("Hydro Pump", "water", "beam"), S("Take Down", "normal", "dash")],
    },
  },
  snover: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 459, name: "Snover" }, { dex: 460, name: "Abomasnow" }],
    skills: {
      1: [S("Ice Shard", "ice", "projectile"), S("Powder Snow", "ice", "cone")],
      2: [S("Icy Wind", "ice", "cone"), S("Razor Leaf", "grass", "cone")],
      3: [S("Blizzard", "ice", "nova"), S("Wood Hammer", "grass", "nova")],
    },
  },
  leafeon: {
    color: "#59d36b", el: "grass",
    forms: [{ dex: 470, name: "Leafeon" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash")],
      2: [S("Magical Leaf", "grass", "chain")],
      3: [S("Last Resort", "normal", "dash")],
    },
  },
  glaceon: {
    color: "#8fe8f5", el: "ice",
    forms: [{ dex: 471, name: "Glaceon" }],
    skills: {
      1: [S("Quick Attack", "normal", "dash")],
      2: [S("Bite", "dark", "dash")],
      3: [S("Last Resort", "normal", "dash")],
    },
  },
  gallade: {
    color: "#ff5fa2", el: "psychic",
    forms: [{ dex: 475, name: "Gallade" }],
    skills: {
      1: [S("False Swipe", "normal", "dash")],
      2: [S("Night Slash", "dark", "dash")],
      3: [S("Close Combat", "fighting", "dash")],
    },
  },
  froslass: {
    color: "#8fe8f5", el: "ice",
    forms: [{ dex: 478, name: "Froslass" }],
    skills: {
      1: [S("Powder Snow", "ice", "cone")],
      2: [S("Icy Wind", "ice", "cone")],
      3: [S("Blizzard", "ice", "nova")],
    },
  },
  rotom: {
    color: "#ffe45c", el: "electric",
    forms: [{ dex: 479, name: "Rotom" }],
    skills: {
      1: [S("Thunder Shock", "electric", "chain")],
      2: [S("Shock Wave", "electric", "chain")],
      3: [S("Discharge", "electric", "nova")],
    },
  },
};

/** Thứ tự dòng sinh ra (theo dex dạng đầu). */
export const GENERATED_ORDER: string[] = ["caterpie", "weedle", "pidgey", "rattata", "spearow", "ekans", "sandshrew", "nidoran-f", "nidoran-m", "vulpix", "zubat", "oddish", "paras", "venonat", "diglett", "meowth", "psyduck", "mankey", "growlithe", "poliwag", "abra", "machop", "bellsprout", "tentacool", "geodude", "ponyta", "slowpoke", "magnemite", "farfetchd", "doduo", "seel", "grimer", "shellder", "onix", "drowzee", "krabby", "voltorb", "exeggcute", "cubone", "hitmonchan", "lickitung", "koffing", "rhyhorn", "tangela", "kangaskhan", "horsea", "goldeen", "staryu", "scyther", "pinsir", "tauros", "magikarp", "lapras", "ditto", "eevee", "jolteon", "flareon", "porygon", "omanyte", "kabuto", "aerodactyl", "dratini", "sentret", "hoothoot", "ledyba", "spinarak", "chinchou", "pichu", "cleffa", "igglybuff", "togepi", "natu", "mareep", "bellossom", "politoed", "hoppip", "aipom", "sunkern", "yanma", "wooper", "espeon", "umbreon", "murkrow", "slowking", "misdreavus", "unown", "girafarig", "pineco", "dunsparce", "gligar", "snubbull", "qwilfish", "shuckle", "heracross", "sneasel", "teddiursa", "slugma", "swinub", "corsola", "remoraid", "delibird", "skarmory", "houndour", "phanpy", "stantler", "smeargle", "tyrogue", "hitmontop", "smoochum", "elekid", "magby", "miltank", "larvitar", "poochyena", "zigzagoon", "wurmple", "cascoon", "lotad", "seedot", "taillow", "wingull", "ralts", "surskit", "shroomish", "slakoth", "nincada", "shedinja", "whismur", "makuhita", "azurill", "nosepass", "skitty", "sableye", "mawile", "aron", "meditite", "electrike", "plusle", "minun", "volbeat", "illumise", "gulpin", "carvanha", "wailmer", "numel", "torkoal", "spoink", "spinda", "trapinch", "cacnea", "swablu", "zangoose", "seviper", "lunatone", "solrock", "barboach", "corphish", "baltoy", "lileep", "anorith", "feebas", "castform", "kecleon", "shuppet", "duskull", "tropius", "absol", "wynaut", "snorunt", "spheal", "clamperl", "gorebyss", "relicanth", "luvdisc", "bagon", "beldum", "starly", "bidoof", "kricketot", "shinx", "budew", "cranidos", "shieldon", "burmy", "mothim", "combee", "pachirisu", "buizel", "cherubi", "shellos", "drifloon", "buneary", "glameow", "chingling", "stunky", "bronzor", "bonsly", "mime-jr", "happiny", "chatot", "spiritomb", "gible", "munchlax", "riolu", "hippopotas", "skorupi", "croagunk", "carnivine", "finneon", "mantyke", "snover", "leafeon", "glaceon", "gallade", "froslass", "rotom"];

/** Chỉ số base [HP, Def, SpDef] của các dạng sinh ra + của các dòng viết tay còn thiếu (Johto/Hoenn starter). */
export const GENERATED_STATS: Record<number, [number, number, number]> = {
  10: [45, 35, 20], // caterpie
  11: [50, 55, 25], // metapod
  12: [60, 50, 80], // butterfree
  13: [40, 30, 20], // weedle
  14: [45, 50, 25], // kakuna
  15: [65, 40, 80], // beedrill
  16: [40, 40, 35], // pidgey
  17: [63, 55, 50], // pidgeotto
  18: [83, 75, 70], // pidgeot
  19: [30, 35, 35], // rattata
  20: [55, 60, 70], // raticate
  21: [40, 30, 31], // spearow
  22: [65, 65, 61], // fearow
  23: [35, 44, 54], // ekans
  24: [60, 69, 79], // arbok
  25: [35, 40, 50], // pikachu
  26: [60, 55, 80], // raichu
  27: [50, 85, 30], // sandshrew
  28: [75, 110, 55], // sandslash
  29: [55, 52, 40], // nidoran-f
  30: [70, 67, 55], // nidorina
  31: [90, 87, 85], // nidoqueen
  32: [46, 40, 40], // nidoran-m
  33: [61, 57, 55], // nidorino
  34: [81, 77, 75], // nidoking
  35: [70, 48, 65], // clefairy
  36: [95, 73, 90], // clefable
  37: [38, 40, 65], // vulpix
  38: [73, 75, 100], // ninetales
  39: [115, 20, 25], // jigglypuff
  40: [140, 45, 50], // wigglytuff
  41: [40, 35, 40], // zubat
  42: [75, 70, 75], // golbat
  43: [45, 55, 65], // oddish
  44: [60, 70, 75], // gloom
  45: [75, 85, 90], // vileplume
  46: [35, 55, 55], // paras
  47: [60, 80, 80], // parasect
  48: [60, 50, 55], // venonat
  49: [70, 60, 75], // venomoth
  50: [10, 25, 45], // diglett
  51: [35, 50, 70], // dugtrio
  52: [40, 35, 40], // meowth
  53: [65, 60, 65], // persian
  54: [50, 48, 50], // psyduck
  55: [80, 78, 80], // golduck
  56: [40, 35, 45], // mankey
  57: [65, 60, 70], // primeape
  58: [55, 45, 50], // growlithe
  59: [90, 80, 80], // arcanine
  60: [40, 40, 40], // poliwag
  61: [65, 65, 50], // poliwhirl
  62: [90, 95, 90], // poliwrath
  63: [25, 15, 55], // abra
  64: [40, 30, 70], // kadabra
  65: [55, 45, 95], // alakazam
  66: [70, 50, 35], // machop
  67: [80, 70, 60], // machoke
  68: [90, 80, 85], // machamp
  69: [50, 35, 30], // bellsprout
  70: [65, 50, 45], // weepinbell
  71: [80, 65, 70], // victreebel
  72: [40, 35, 100], // tentacool
  73: [80, 65, 120], // tentacruel
  74: [40, 100, 30], // geodude
  75: [55, 115, 45], // graveler
  76: [80, 130, 65], // golem
  77: [50, 55, 65], // ponyta
  78: [65, 70, 80], // rapidash
  79: [90, 65, 40], // slowpoke
  80: [95, 110, 80], // slowbro
  81: [25, 70, 55], // magnemite
  82: [50, 95, 70], // magneton
  83: [52, 55, 62], // farfetchd
  84: [35, 45, 35], // doduo
  85: [60, 70, 60], // dodrio
  86: [65, 55, 70], // seel
  87: [90, 80, 95], // dewgong
  88: [80, 50, 50], // grimer
  89: [105, 75, 100], // muk
  90: [30, 100, 25], // shellder
  91: [50, 180, 45], // cloyster
  95: [35, 160, 45], // onix
  96: [60, 45, 90], // drowzee
  97: [85, 70, 115], // hypno
  98: [30, 90, 25], // krabby
  99: [55, 115, 50], // kingler
  100: [40, 50, 55], // voltorb
  101: [60, 70, 80], // electrode
  102: [60, 80, 45], // exeggcute
  103: [95, 85, 75], // exeggutor
  104: [50, 95, 50], // cubone
  105: [60, 110, 80], // marowak
  106: [50, 53, 110], // hitmonlee
  107: [50, 79, 110], // hitmonchan
  108: [90, 75, 75], // lickitung
  109: [40, 95, 45], // koffing
  110: [65, 120, 70], // weezing
  111: [80, 95, 30], // rhyhorn
  112: [105, 120, 45], // rhydon
  113: [250, 5, 105], // chansey
  114: [65, 115, 40], // tangela
  115: [105, 80, 80], // kangaskhan
  116: [30, 70, 25], // horsea
  117: [55, 95, 45], // seadra
  118: [45, 60, 50], // goldeen
  119: [80, 65, 80], // seaking
  120: [30, 55, 55], // staryu
  121: [60, 85, 85], // starmie
  122: [40, 65, 120], // mr-mime
  123: [70, 80, 80], // scyther
  124: [65, 35, 95], // jynx
  125: [65, 57, 85], // electabuzz
  126: [65, 57, 85], // magmar
  127: [65, 100, 70], // pinsir
  128: [75, 95, 70], // tauros
  129: [20, 55, 20], // magikarp
  130: [95, 79, 100], // gyarados
  131: [130, 80, 95], // lapras
  132: [48, 48, 48], // ditto
  133: [55, 50, 65], // eevee
  134: [130, 60, 95], // vaporeon
  135: [65, 60, 95], // jolteon
  136: [65, 60, 110], // flareon
  137: [65, 70, 75], // porygon
  138: [35, 100, 55], // omanyte
  139: [70, 125, 70], // omastar
  140: [30, 90, 45], // kabuto
  141: [60, 105, 70], // kabutops
  142: [80, 65, 75], // aerodactyl
  143: [160, 65, 110], // snorlax
  147: [41, 45, 50], // dratini
  148: [61, 65, 70], // dragonair
  149: [91, 95, 100], // dragonite
  152: [45, 65, 65], // chikorita
  153: [60, 80, 80], // bayleef
  154: [80, 100, 100], // meganium
  155: [39, 43, 50], // cyndaquil
  156: [58, 58, 65], // quilava
  157: [78, 78, 85], // typhlosion
  158: [50, 64, 48], // totodile
  159: [65, 80, 63], // croconaw
  160: [85, 100, 83], // feraligatr
  161: [35, 34, 45], // sentret
  162: [85, 64, 55], // furret
  163: [60, 30, 56], // hoothoot
  164: [100, 50, 96], // noctowl
  165: [40, 30, 80], // ledyba
  166: [55, 50, 110], // ledian
  167: [40, 40, 40], // spinarak
  168: [70, 70, 70], // ariados
  169: [85, 80, 80], // crobat
  170: [75, 38, 56], // chinchou
  171: [125, 58, 76], // lanturn
  172: [20, 15, 35], // pichu
  173: [50, 28, 55], // cleffa
  174: [90, 15, 20], // igglybuff
  175: [35, 65, 65], // togepi
  176: [55, 85, 105], // togetic
  177: [40, 45, 45], // natu
  178: [65, 70, 70], // xatu
  179: [55, 40, 45], // mareep
  180: [70, 55, 60], // flaaffy
  181: [90, 85, 90], // ampharos
  182: [75, 95, 100], // bellossom
  183: [70, 50, 50], // marill
  184: [100, 80, 80], // azumarill
  185: [70, 115, 65], // sudowoodo
  186: [90, 75, 100], // politoed
  187: [35, 40, 55], // hoppip
  188: [55, 50, 65], // skiploom
  189: [75, 70, 95], // jumpluff
  190: [55, 55, 55], // aipom
  191: [30, 30, 30], // sunkern
  192: [75, 55, 85], // sunflora
  193: [65, 45, 45], // yanma
  194: [55, 45, 25], // wooper
  195: [95, 85, 65], // quagsire
  196: [65, 60, 95], // espeon
  197: [95, 110, 130], // umbreon
  198: [60, 42, 42], // murkrow
  199: [95, 80, 110], // slowking
  200: [60, 60, 85], // misdreavus
  201: [48, 48, 48], // unown
  202: [190, 58, 58], // wobbuffet
  203: [70, 65, 65], // girafarig
  204: [50, 90, 35], // pineco
  205: [75, 140, 60], // forretress
  206: [100, 70, 65], // dunsparce
  207: [65, 105, 65], // gligar
  208: [75, 200, 65], // steelix
  209: [60, 50, 40], // snubbull
  210: [90, 75, 60], // granbull
  211: [65, 85, 55], // qwilfish
  212: [70, 100, 80], // scizor
  213: [20, 230, 230], // shuckle
  214: [80, 75, 95], // heracross
  215: [55, 55, 75], // sneasel
  216: [60, 50, 50], // teddiursa
  217: [90, 75, 75], // ursaring
  218: [40, 40, 40], // slugma
  219: [60, 120, 80], // magcargo
  220: [50, 40, 30], // swinub
  221: [100, 80, 60], // piloswine
  222: [65, 95, 95], // corsola
  223: [35, 35, 35], // remoraid
  224: [75, 75, 75], // octillery
  225: [45, 45, 45], // delibird
  226: [85, 70, 140], // mantine
  227: [65, 140, 70], // skarmory
  228: [45, 30, 50], // houndour
  229: [75, 50, 80], // houndoom
  230: [75, 95, 95], // kingdra
  231: [90, 60, 40], // phanpy
  232: [90, 120, 60], // donphan
  233: [85, 90, 95], // porygon2
  234: [73, 62, 65], // stantler
  235: [55, 35, 45], // smeargle
  236: [35, 35, 35], // tyrogue
  237: [50, 95, 110], // hitmontop
  238: [45, 15, 65], // smoochum
  239: [45, 37, 55], // elekid
  240: [45, 37, 55], // magby
  241: [95, 105, 70], // miltank
  242: [255, 10, 135], // blissey
  246: [50, 50, 50], // larvitar
  247: [70, 70, 70], // pupitar
  248: [100, 110, 100], // tyranitar
  252: [40, 35, 55], // treecko
  253: [50, 45, 65], // grovyle
  254: [70, 65, 85], // sceptile
  255: [45, 40, 50], // torchic
  256: [60, 60, 60], // combusken
  257: [80, 70, 70], // blaziken
  261: [35, 35, 30], // poochyena
  262: [70, 70, 60], // mightyena
  263: [38, 41, 41], // zigzagoon
  264: [78, 61, 61], // linoone
  265: [45, 35, 30], // wurmple
  266: [50, 55, 25], // silcoon
  267: [60, 50, 50], // beautifly
  268: [50, 55, 25], // cascoon
  269: [60, 70, 90], // dustox
  270: [40, 30, 50], // lotad
  271: [60, 50, 70], // lombre
  272: [80, 70, 100], // ludicolo
  273: [40, 50, 30], // seedot
  274: [70, 40, 40], // nuzleaf
  275: [90, 60, 60], // shiftry
  276: [40, 30, 30], // taillow
  277: [60, 60, 50], // swellow
  278: [40, 30, 30], // wingull
  279: [60, 100, 70], // pelipper
  280: [28, 25, 35], // ralts
  281: [38, 35, 55], // kirlia
  282: [68, 65, 115], // gardevoir
  283: [40, 32, 52], // surskit
  284: [70, 62, 82], // masquerain
  285: [60, 60, 60], // shroomish
  286: [60, 80, 60], // breloom
  287: [60, 60, 35], // slakoth
  288: [80, 80, 55], // vigoroth
  289: [150, 100, 65], // slaking
  290: [31, 90, 30], // nincada
  291: [61, 45, 50], // ninjask
  292: [1, 45, 30], // shedinja
  293: [64, 23, 23], // whismur
  294: [84, 43, 43], // loudred
  295: [104, 63, 73], // exploud
  296: [72, 30, 30], // makuhita
  297: [144, 60, 60], // hariyama
  298: [50, 40, 40], // azurill
  299: [30, 135, 90], // nosepass
  300: [50, 45, 35], // skitty
  301: [70, 65, 55], // delcatty
  302: [50, 75, 65], // sableye
  303: [50, 85, 55], // mawile
  304: [50, 100, 40], // aron
  305: [60, 140, 50], // lairon
  306: [70, 180, 60], // aggron
  307: [30, 55, 55], // meditite
  308: [60, 75, 75], // medicham
  309: [40, 40, 40], // electrike
  310: [70, 60, 60], // manectric
  311: [60, 40, 75], // plusle
  312: [60, 50, 85], // minun
  313: [65, 75, 85], // volbeat
  314: [65, 75, 85], // illumise
  315: [50, 45, 80], // roselia
  316: [70, 53, 53], // gulpin
  317: [100, 83, 83], // swalot
  318: [45, 20, 20], // carvanha
  319: [70, 40, 40], // sharpedo
  320: [130, 35, 35], // wailmer
  321: [170, 45, 45], // wailord
  322: [60, 40, 45], // numel
  323: [70, 70, 75], // camerupt
  324: [70, 140, 70], // torkoal
  325: [60, 35, 80], // spoink
  326: [80, 65, 110], // grumpig
  327: [60, 60, 60], // spinda
  328: [45, 45, 45], // trapinch
  329: [50, 50, 50], // vibrava
  330: [80, 80, 80], // flygon
  331: [50, 40, 40], // cacnea
  332: [70, 60, 60], // cacturne
  333: [45, 60, 75], // swablu
  334: [75, 90, 105], // altaria
  335: [73, 60, 60], // zangoose
  336: [73, 60, 60], // seviper
  337: [90, 65, 85], // lunatone
  338: [90, 85, 65], // solrock
  339: [50, 43, 41], // barboach
  340: [110, 73, 71], // whiscash
  341: [43, 65, 35], // corphish
  342: [63, 85, 55], // crawdaunt
  343: [40, 55, 70], // baltoy
  344: [60, 105, 120], // claydol
  345: [66, 77, 87], // lileep
  346: [86, 97, 107], // cradily
  347: [45, 50, 50], // anorith
  348: [75, 100, 80], // armaldo
  349: [20, 20, 55], // feebas
  350: [95, 79, 125], // milotic
  351: [70, 70, 70], // castform
  352: [60, 70, 120], // kecleon
  353: [44, 35, 33], // shuppet
  354: [64, 65, 63], // banette
  355: [20, 90, 90], // duskull
  356: [40, 130, 130], // dusclops
  357: [99, 83, 87], // tropius
  358: [75, 80, 90], // chimecho
  359: [65, 60, 60], // absol
  360: [95, 48, 48], // wynaut
  361: [50, 50, 50], // snorunt
  362: [80, 80, 80], // glalie
  363: [70, 50, 50], // spheal
  364: [90, 70, 70], // sealeo
  365: [110, 90, 90], // walrein
  366: [35, 85, 55], // clamperl
  367: [55, 105, 75], // huntail
  368: [55, 105, 75], // gorebyss
  369: [100, 130, 65], // relicanth
  370: [43, 55, 65], // luvdisc
  371: [45, 60, 30], // bagon
  372: [65, 100, 50], // shelgon
  373: [95, 80, 80], // salamence
  374: [40, 80, 60], // beldum
  375: [60, 100, 80], // metang
  376: [80, 130, 90], // metagross
  396: [40, 30, 30], // starly
  397: [55, 50, 40], // staravia
  398: [85, 70, 60], // staraptor
  399: [59, 40, 40], // bidoof
  400: [79, 60, 60], // bibarel
  401: [37, 41, 41], // kricketot
  402: [77, 51, 51], // kricketune
  403: [45, 34, 34], // shinx
  404: [60, 49, 49], // luxio
  405: [80, 79, 79], // luxray
  406: [40, 35, 70], // budew
  407: [60, 65, 105], // roserade
  408: [67, 40, 30], // cranidos
  409: [97, 60, 50], // rampardos
  410: [30, 118, 88], // shieldon
  411: [60, 168, 138], // bastiodon
  412: [40, 45, 45], // burmy
  413: [60, 85, 105], // wormadam
  414: [70, 50, 50], // mothim
  415: [30, 42, 42], // combee
  416: [70, 102, 102], // vespiquen
  417: [60, 70, 90], // pachirisu
  418: [55, 35, 30], // buizel
  419: [85, 55, 50], // floatzel
  420: [45, 45, 53], // cherubi
  421: [70, 70, 78], // cherrim
  422: [76, 48, 62], // shellos
  423: [111, 68, 82], // gastrodon
  424: [75, 66, 66], // ambipom
  425: [90, 34, 44], // drifloon
  426: [150, 44, 54], // drifblim
  427: [55, 44, 56], // buneary
  428: [65, 84, 96], // lopunny
  429: [60, 60, 105], // mismagius
  430: [100, 52, 52], // honchkrow
  431: [49, 42, 37], // glameow
  432: [71, 64, 59], // purugly
  433: [45, 50, 50], // chingling
  434: [63, 47, 41], // stunky
  435: [103, 67, 61], // skuntank
  436: [57, 86, 86], // bronzor
  437: [67, 116, 116], // bronzong
  438: [50, 95, 45], // bonsly
  439: [20, 45, 90], // mime-jr
  440: [100, 5, 65], // happiny
  441: [76, 45, 42], // chatot
  442: [50, 108, 108], // spiritomb
  443: [58, 45, 45], // gible
  444: [68, 65, 55], // gabite
  445: [108, 95, 85], // garchomp
  446: [135, 40, 85], // munchlax
  447: [40, 40, 40], // riolu
  448: [70, 70, 70], // lucario
  449: [68, 78, 42], // hippopotas
  450: [108, 118, 72], // hippowdon
  451: [40, 90, 55], // skorupi
  452: [70, 110, 75], // drapion
  453: [48, 40, 40], // croagunk
  454: [83, 65, 65], // toxicroak
  455: [74, 72, 72], // carnivine
  456: [49, 56, 61], // finneon
  457: [69, 76, 86], // lumineon
  458: [45, 50, 120], // mantyke
  459: [60, 50, 60], // snover
  460: [90, 75, 85], // abomasnow
  461: [70, 65, 85], // weavile
  462: [70, 115, 90], // magnezone
  463: [110, 95, 95], // lickilicky
  464: [115, 130, 55], // rhyperior
  465: [100, 125, 50], // tangrowth
  466: [75, 67, 85], // electivire
  467: [75, 67, 95], // magmortar
  468: [85, 95, 115], // togekiss
  469: [86, 86, 56], // yanmega
  470: [65, 130, 65], // leafeon
  471: [65, 110, 95], // glaceon
  472: [75, 125, 75], // gliscor
  473: [110, 80, 60], // mamoswine
  474: [85, 70, 75], // porygon-z
  475: [68, 65, 115], // gallade
  476: [60, 145, 150], // probopass
  477: [45, 135, 135], // dusknoir
  478: [70, 70, 70], // froslass
  479: [50, 77, 77], // rotom
};
