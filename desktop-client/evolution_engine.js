// evolution_engine.js - DelugeRPG Pokemon Evolution & Moveset Advisor Engine
// Analyzes optimal evolution paths, evaluates collection ownership, and recommends movesets
// Strictly 100% 7-bit clean ASCII

const teamEngine = require('./team_engine.js');
let skillsMap = null;
try {
  skillsMap = require('./skills_database.json').moves || {};
} catch (e) {
  skillsMap = {};
}

let speciesTypesDb = null;
let normalizedSpeciesTypesMap = null;
function getSpeciesTypesDb() {
  if (speciesTypesDb) return speciesTypesDb;
  try {
    speciesTypesDb = require('./species_types_data.json') || {};
  } catch (e) {
    speciesTypesDb = {};
  }
  return speciesTypesDb;
}

function getNormalizedSpeciesTypesMap() {
  if (normalizedSpeciesTypesMap) return normalizedSpeciesTypesMap;
  const db = getSpeciesTypesDb();
  normalizedSpeciesTypesMap = {};
  for (const [k, v] of Object.entries(db)) {
    normalizedSpeciesTypesMap[k.toLowerCase().replace(/[^a-z0-9]/g, '')] = v;
  }
  return normalizedSpeciesTypesMap;
}

let gymSpeciesTypesMap = null;
function getGymSpeciesTypesMap() {
  if (gymSpeciesTypesMap) return gymSpeciesTypesMap;
  gymSpeciesTypesMap = {};
  try {
    const gl = require('./gym_leaders.json');
    Object.keys(gl).forEach(k => {
      if (Array.isArray(gl[k])) {
        gl[k].forEach(t => {
          if (Array.isArray(t.roster)) {
            t.roster.forEach(p => {
              if (p && p.name && Array.isArray(p.types) && p.types.length > 0) {
                const norm = String(p.name).toLowerCase().trim();
                if (!gymSpeciesTypesMap[norm]) gymSpeciesTypesMap[norm] = p.types;
              }
            });
          }
        });
      }
    });
  } catch (e) {
    gymSpeciesTypesMap = {};
  }
  return gymSpeciesTypesMap;
}

// -----------------------------------------------------------------------------
// 1. EVOLUTION FAMILIES DATABASE (Branching and Popular Evolution Lines)
// -----------------------------------------------------------------------------
const EVOLUTION_FAMILIES = {
  // Branching Lines
  eevee: {
    base: 'Eevee',
    stages: ['Eevee'],
    branches: [
      { name: 'Vaporeon', types: ['Water'], bst: 525, gmax: false, mega: false, role: 'Bulky Water Tank', keyMoves: ['Hydro Pump', 'Surf', 'Ice Beam', 'Earthquake'] },
      { name: 'Jolteon', types: ['Electric'], bst: 525, gmax: false, mega: false, role: 'High-Speed Electric Sweeper', keyMoves: ['Thunderbolt', 'Thunder', 'Shadow Ball', 'Signal Beam'] },
      { name: 'Flareon', types: ['Fire'], bst: 525, gmax: false, mega: false, role: 'High Attack Fire Striker', keyMoves: ['Flare Blitz', 'Fire Blast', 'Superpower', 'Iron Tail'] },
      { name: 'Espeon', types: ['Psychic'], bst: 525, gmax: false, mega: false, role: 'Fast Special Sweeper', keyMoves: ['Psychic', 'Psyshock', 'Shadow Ball', 'Dazzling Gleam'] },
      { name: 'Umbreon', types: ['Dark'], bst: 525, gmax: false, mega: false, role: 'High Defensive Stall', keyMoves: ['Dark Pulse', 'Foul Play', 'Psychic', 'Iron Tail'] },
      { name: 'Leafeon', types: ['Grass'], bst: 525, gmax: false, mega: false, role: 'Physical Grass Sweeper', keyMoves: ['Leaf Blade', 'Solar Blade', 'X-Scissor', 'Iron Tail'] },
      { name: 'Glaceon', types: ['Ice'], bst: 525, gmax: false, mega: false, role: 'Special Ice Attacker', keyMoves: ['Ice Beam', 'Blizzard', 'Shadow Ball', 'Water Pulse'] },
      { name: 'Sylveon', types: ['Fairy'], bst: 525, gmax: false, mega: false, role: 'Anti-Dragon Fairy Sweeper', keyMoves: ['Moonblast', 'Hyper Voice', 'Mystical Fire', 'Psyshock'] }
    ]
  },
  applin: {
    base: 'Applin',
    stages: ['Applin'],
    branches: [
      { name: 'Flapple', types: ['Grass', 'Dragon'], bst: 485, gmax: true, mega: false, role: 'G-Max Physical Striker', keyMoves: ['Grav Apple', 'Outrage', 'Dragon Rush', 'Acrobatics'] },
      { name: 'Appletun', types: ['Grass', 'Dragon'], bst: 485, gmax: true, mega: false, role: 'G-Max Bulky Tank', keyMoves: ['Apple Acid', 'Dragon Pulse', 'Energy Ball', 'Recover'] },
      { name: 'Dipplin', types: ['Grass', 'Dragon'], bst: 485, gmax: false, mega: false, role: 'Eviscerating Support', keyMoves: ['Syrup Bomb', 'Dragon Pulse', 'Energy Ball', 'Giga Drain'] },
      { name: 'Hydrapple', types: ['Grass', 'Dragon'], bst: 540, gmax: false, mega: false, role: 'Top BST Multi-Head Sweeper', keyMoves: ['Fickle Beam', 'Energy Ball', 'Dragon Pulse', 'Earth Power'] }
    ]
  },
  tyrogue: {
    base: 'Tyrogue',
    stages: ['Tyrogue'],
    branches: [
      { name: 'Hitmonlee', types: ['Fighting'], bst: 455, gmax: false, mega: false, role: 'High Attack Kick Specialist', keyMoves: ['High Jump Kick', 'Close Combat', 'Stone Edge', 'Knock Off'] },
      { name: 'Hitmonchan', types: ['Fighting'], bst: 455, gmax: false, mega: false, role: 'Elemental Punch Coverage', keyMoves: ['Drain Punch', 'Fire Punch', 'Ice Punch', 'Thunder Punch'] },
      { name: 'Hitmontop', types: ['Fighting'], bst: 455, gmax: false, mega: false, role: 'Technician Rapid Spinner', keyMoves: ['Triple Axel', 'Close Combat', 'Sucker Punch', 'Stone Edge'] }
    ]
  },
  slowpoke: {
    base: 'Slowpoke',
    stages: ['Slowpoke'],
    branches: [
      { name: 'Slowbro', types: ['Water', 'Psychic'], bst: 490, gmax: false, mega: true, role: 'Mega Capable Physical Wall', keyMoves: ['Scald', 'Psychic', 'Ice Beam', 'Flamethrower'] },
      { name: 'Slowking', types: ['Water', 'Psychic'], bst: 490, gmax: false, mega: false, role: 'Special Defense Wall', keyMoves: ['Surf', 'Psychic', 'Ice Beam', 'Fire Blast'] }
    ]
  },
  'galarian slowpoke': {
    base: 'Galarian Slowpoke',
    stages: ['Galarian Slowpoke'],
    branches: [
      { name: 'Galarian Slowbro', types: ['Poison', 'Psychic'], bst: 490, gmax: false, mega: false, role: 'Quick Draw Poison/Psychic Attacker', keyMoves: ['Shell Side Arm', 'Psychic', 'Sludge Bomb', 'Flamethrower'] },
      { name: 'Galarian Slowking', types: ['Poison', 'Psychic'], bst: 490, gmax: false, mega: false, role: 'Curious Medicine Special Wall', keyMoves: ['Eerie Spell', 'Sludge Bomb', 'Psychic', 'Flamethrower'] }
    ]
  },
  scyther: {
    base: 'Scyther',
    stages: ['Scyther'],
    branches: [
      { name: 'Scizor', minLevel: 1, types: ['Bug', 'Steel'], bst: 500, gmax: false, mega: true, role: 'Mega Capable Steel Sweeper', keyMoves: ['Bullet Punch', 'X-Scissor', 'Close Combat', 'Acrobatics'] },
      { name: 'Kleavor', minLevel: 1, types: ['Bug', 'Rock'], bst: 500, gmax: false, mega: false, role: 'Stone Axe Hazard Sweeper', keyMoves: ['Stone Axe', 'X-Scissor', 'Close Combat', 'Night Slash'] }
    ]
  },
  mareep: {
    base: 'Mareep',
    stages: ['Mareep', 'Flaaffy', 'Ampharos'],
    branches: [
      { name: 'Flaaffy', minLevel: 15, types: ['Electric'], bst: 365, gmax: false, mega: false, role: 'Electric Wool Sweeper', keyMoves: ['Thunderbolt', 'Power Gem', 'Signal Beam', 'Cotton Guard'] },
      { name: 'Ampharos', minLevel: 30, types: ['Electric'], bst: 510, gmax: false, mega: true, role: 'Mega Capable Electric Special Sweeper', keyMoves: ['Thunderbolt', 'Dragon Pulse', 'Focus Blast', 'Signal Beam'] }
    ]
  },
  swablu: {
    base: 'Swablu',
    stages: ['Swablu', 'Altaria'],
    branches: [
      { name: 'Altaria', minLevel: 35, types: ['Dragon', 'Flying'], bst: 490, gmax: false, mega: true, role: 'Mega Capable Pixilate Dragon', keyMoves: ['Dragon Pulse', 'Moonblast', 'Earthquake', 'Flamethrower'] }
    ]
  },
  buneary: {
    base: 'Buneary',
    stages: ['Buneary', 'Lopunny'],
    branches: [
      { name: 'Lopunny', minLevel: 20, types: ['Normal'], bst: 480, gmax: false, mega: true, role: 'Mega Scrappy Normal Striker', keyMoves: ['High Jump Kick', 'Return', 'Close Combat', 'Ice Punch'] }
    ]
  },
  poliwag: {
    base: 'Poliwag',
    stages: ['Poliwag', 'Poliwhirl'],
    branches: [
      { name: 'Poliwrath', types: ['Water', 'Fighting'], bst: 510, gmax: false, mega: false, role: 'Dynamic Punch Striker', keyMoves: ['Dynamic Punch', 'Waterfall', 'Ice Punch', 'Earthquake'] },
      { name: 'Politoed', types: ['Water'], bst: 500, gmax: false, mega: false, role: 'Drizzle Water Supporter', keyMoves: ['Hydro Pump', 'Surf', 'Ice Beam', 'Psychic'] }
    ]
  },
  ralts: {
    base: 'Ralts',
    stages: ['Ralts', 'Kirlia'],
    branches: [
      { name: 'Gardevoir', types: ['Psychic', 'Fairy'], bst: 518, gmax: false, mega: true, role: 'Mega Pixilate Special Sweeper', keyMoves: ['Moonblast', 'Psychic', 'Shadow Ball', 'Thunderbolt'] },
      { name: 'Gallade', types: ['Psychic', 'Fighting'], bst: 518, gmax: false, mega: true, role: 'Mega Sharpness Blade Sweeper', keyMoves: ['Sacred Sword', 'Psycho Cut', 'Leaf Blade', 'Night Slash'] }
    ]
  },
  charcadet: {
    base: 'Charcadet',
    stages: ['Charcadet'],
    branches: [
      { name: 'Ceruledge', types: ['Fire', 'Ghost'], bst: 525, gmax: false, mega: false, role: 'Bitter Blade Self-Healing Sweeper', keyMoves: ['Bitter Blade', 'Poltergeist', 'Shadow Sneak', 'Close Combat'] },
      { name: 'Armarouge', types: ['Fire', 'Psychic'], bst: 525, gmax: false, mega: false, role: 'Armor Cannon Artillery', keyMoves: ['Armor Cannon', 'Psychic', 'Energy Ball', 'Aura Sphere'] }
    ]
  },
  kubfu: {
    base: 'Kubfu',
    stages: ['Kubfu'],
    branches: [
      { name: 'Urshifu (Single Strike)', types: ['Fighting', 'Dark'], bst: 550, gmax: true, mega: false, role: 'G-Max Wicked Blow Guard-Breaker', keyMoves: ['Wicked Blow', 'Close Combat', 'Poison Jab', 'Iron Head'] },
      { name: 'Urshifu (Rapid Strike)', types: ['Fighting', 'Water'], bst: 550, gmax: true, mega: false, role: 'G-Max Surging Strikes Multi-Hit', keyMoves: ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'Ice Punch'] }
    ]
  },
  snorunt: {
    base: 'Snorunt',
    stages: ['Snorunt'],
    branches: [
      { name: 'Glalie', types: ['Ice'], bst: 480, gmax: false, mega: true, role: 'Mega Refrigerate Explosion Sweeper', keyMoves: ['Ice Beam', 'Blizzard', 'Earthquake', 'Shadow Ball'] },
      { name: 'Froslass', types: ['Ice', 'Ghost'], bst: 480, gmax: false, mega: false, role: 'High Speed Ghost Striker', keyMoves: ['Ice Beam', 'Shadow Ball', 'Thunderbolt', 'Psychic'] }
    ]
  },
  oddish: {
    base: 'Oddish',
    stages: ['Oddish', 'Gloom'],
    branches: [
      { name: 'Vileplume', types: ['Grass', 'Poison'], bst: 490, gmax: false, mega: false, role: 'Sludge Bomb Special Striker', keyMoves: ['Sludge Bomb', 'Energy Ball', 'Giga Drain', 'Moonblast'] },
      { name: 'Bellossom', types: ['Grass'], bst: 490, gmax: false, mega: false, role: 'Quiver Dance Grass Sweeper', keyMoves: ['Energy Ball', 'Moonblast', 'Sludge Bomb', 'Dazzling Gleam'] }
    ]
  },
  wurmple: {
    base: 'Wurmple',
    stages: ['Wurmple', 'Silcoon', 'Cascoon'],
    branches: [
      { name: 'Beautifly', types: ['Bug', 'Flying'], bst: 395, gmax: false, mega: false, role: 'Quiver Dance Attacker', keyMoves: ['Bug Buzz', 'Air Cutter', 'Energy Ball', 'Psychic'] },
      { name: 'Dustox', types: ['Bug', 'Poison'], bst: 385, gmax: false, mega: false, role: 'Shield Dust Defensive Wall', keyMoves: ['Bug Buzz', 'Sludge Bomb', 'Shadow Ball', 'Psychic'] }
    ]
  },
  cosmog: {
    base: 'Cosmog',
    stages: ['Cosmog', 'Cosmoem'],
    branches: [
      { name: 'Solgaleo', types: ['Psychic', 'Steel'], bst: 680, gmax: false, mega: false, role: 'Sunsteel Strike Legendary Wallbreaker', keyMoves: ['Sunsteel Strike', 'Zen Headbutt', 'Earthquake', 'Flare Blitz'] },
      { name: 'Lunala', types: ['Psychic', 'Ghost'], bst: 680, gmax: false, mega: false, role: 'Moongeist Beam Legendary Sweeper', keyMoves: ['Moongeist Beam', 'Psychic', 'Ice Beam', 'Thunderbolt'] }
    ]
  },
  rockruff: {
    base: 'Rockruff',
    stages: ['Rockruff'],
    branches: [
      { name: 'Lycanroc (Midday)', types: ['Rock'], bst: 487, gmax: false, mega: false, role: 'Accelerock Priority Striker', keyMoves: ['Accelerock', 'Stone Edge', 'Close Combat', 'Crunch'] },
      { name: 'Lycanroc (Dusk)', types: ['Rock'], bst: 487, gmax: false, mega: false, role: 'Tough Claws Physical Sweeper', keyMoves: ['Stone Edge', 'Close Combat', 'Crunch', 'Iron Head'] },
      { name: 'Lycanroc (Midnight)', types: ['Rock'], bst: 487, gmax: false, mega: false, role: 'No Guard Stone Edge Attacker', keyMoves: ['Stone Edge', 'Iron Head', 'Play Rough', 'Close Combat'] }
    ]
  },
  clamperl: {
    base: 'Clamperl',
    stages: ['Clamperl'],
    branches: [
      { name: 'Huntail', types: ['Water'], bst: 485, gmax: false, mega: false, role: 'Deep Sea Tooth Physical Sweeper', keyMoves: ['Waterfall', 'Crunch', 'Ice Fang', 'Aqua Tail'] },
      { name: 'Gorebyss', types: ['Water'], bst: 485, gmax: false, mega: false, role: 'Deep Sea Scale Special Sweeper', keyMoves: ['Hydro Pump', 'Ice Beam', 'Psychic', 'Shadow Ball'] }
    ]
  },
  toxel: {
    base: 'Toxel',
    stages: ['Toxel'],
    branches: [
      { name: 'Toxtricity (Amped)', types: ['Electric', 'Poison'], bst: 502, gmax: true, mega: false, role: 'G-Max Punk Rock Sound Sweeper', keyMoves: ['Boomburst', 'Overdrive', 'Sludge Bomb', 'Volt Switch'] },
      { name: 'Toxtricity (Low Key)', types: ['Electric', 'Poison'], bst: 502, gmax: true, mega: false, role: 'G-Max Punk Rock Sound Sweeper', keyMoves: ['Boomburst', 'Overdrive', 'Sludge Wave', 'Hex'] }
    ]
  },
  sneasel: {
    base: 'Sneasel',
    stages: ['Sneasel'],
    branches: [
      { name: 'Weavile', types: ['Dark', 'Ice'], bst: 510, gmax: false, mega: false, role: 'High Speed Physical Assassin', keyMoves: ['Triple Axel', 'Knock Off', 'Ice Shard', 'Poison Jab'] }
    ]
  },
  'hisuian sneasel': {
    base: 'Hisuian Sneasel',
    stages: ['Hisuian Sneasel'],
    branches: [
      { name: 'Sneasler', types: ['Poison', 'Fighting'], bst: 510, gmax: false, mega: false, role: 'Dire Claw Unburden Sweeper', keyMoves: ['Dire Claw', 'Close Combat', 'Acrobatics', 'Night Slash'] }
    ]
  },
  wooper: {
    base: 'Wooper',
    stages: ['Wooper'],
    branches: [
      { name: 'Quagsire', types: ['Water', 'Ground'], bst: 430, gmax: false, mega: false, role: 'Unaware Defensive Tank', keyMoves: ['Earthquake', 'Scald', 'Waterfall', 'Ice Beam'] }
    ]
  },
  'paldean wooper': {
    base: 'Paldean Wooper',
    stages: ['Paldean Wooper'],
    branches: [
      { name: 'Clodsire', types: ['Poison', 'Ground'], bst: 430, gmax: false, mega: false, role: 'Water Absorb Special Sponge', keyMoves: ['Earthquake', 'Poison Jab', 'Megahorn', 'Stone Edge'] }
    ]
  },
  meowth: {
    base: 'Meowth',
    stages: ['Meowth'],
    branches: [
      { name: 'Persian', types: ['Normal'], bst: 440, gmax: false, mega: false, role: 'Technician Speedster', keyMoves: ['Fake Out', 'Slash', 'Play Rough', 'Bite'] }
    ]
  },
  'alolan meowth': {
    base: 'Alolan Meowth',
    stages: ['Alolan Meowth'],
    branches: [
      { name: 'Alolan Persian', types: ['Dark'], bst: 440, gmax: false, mega: false, role: 'Fur Coat Dark Tank', keyMoves: ['Dark Pulse', 'Thunderbolt', 'Power Gem', 'Shadow Ball'] }
    ]
  },
  'galarian meowth': {
    base: 'Galarian Meowth',
    stages: ['Galarian Meowth'],
    branches: [
      { name: 'Perrserker', types: ['Steel'], bst: 440, gmax: false, mega: false, role: 'Steely Spirit Steel Booster', keyMoves: ['Iron Head', 'Close Combat', 'Seed Bomb', 'Shadow Claw'] }
    ]
  },

  // Popular Linear Lines (Starters, Pseudos & High BST)
  charmander: {
    base: 'Charmander',
    stages: ['Charmander', 'Charmeleon'],
    branches: [
      { name: 'Charizard', types: ['Fire', 'Flying'], bst: 534, gmax: true, mega: true, role: 'Mega & G-Max Fire Sweeper', keyMoves: ['Flamethrower', 'Fire Blast', 'Hurricane', 'Solar Beam'] }
    ]
  },
  bulbasaur: {
    base: 'Bulbasaur',
    stages: ['Bulbasaur', 'Ivysaur'],
    branches: [
      { name: 'Venusaur', types: ['Grass', 'Poison'], bst: 525, gmax: true, mega: true, role: 'Mega & G-Max Sun Tank', keyMoves: ['Energy Ball', 'Sludge Bomb', 'Earth Power', 'Giga Drain'] }
    ]
  },
  squirtle: {
    base: 'Squirtle',
    stages: ['Squirtle', 'Wartortle'],
    branches: [
      { name: 'Blastoise', types: ['Water'], bst: 530, gmax: true, mega: true, role: 'Mega Launcher & G-Max Sweeper', keyMoves: ['Hydro Pump', 'Surf', 'Ice Beam', 'Aura Sphere'] }
    ]
  },
  cyndaquil: {
    base: 'Cyndaquil',
    stages: ['Cyndaquil', 'Quilava'],
    branches: [
      { name: 'Typhlosion', types: ['Fire'], bst: 534, gmax: false, mega: false, role: 'Eruption Fire Sweeper', keyMoves: ['Eruption', 'Flamethrower', 'Focus Blast', 'Extrasensory'] }
    ]
  },
  totodile: {
    base: 'Totodile',
    stages: ['Totodile', 'Croconaw'],
    branches: [
      { name: 'Feraligatr', types: ['Water'], bst: 530, gmax: false, mega: false, role: 'Sheer Force Physical Sweeper', keyMoves: ['Waterfall', 'Ice Punch', 'Crunch', 'Earthquake'] }
    ]
  },
  treecko: {
    base: 'Treecko',
    stages: ['Treecko', 'Grovyle'],
    branches: [
      { name: 'Sceptile', types: ['Grass'], bst: 530, gmax: false, mega: true, role: 'Mega Dragon/Grass Speed Sweeper', keyMoves: ['Leaf Storm', 'Dragon Pulse', 'Energy Ball', 'Focus Blast'] }
    ]
  },
  torchic: {
    base: 'Torchic',
    stages: ['Torchic', 'Combusken'],
    branches: [
      { name: 'Blaziken', types: ['Fire', 'Fighting'], bst: 530, gmax: false, mega: true, role: 'Mega Speed Boost Sweeper', keyMoves: ['Flare Blitz', 'Close Combat', 'High Jump Kick', 'Stone Edge'] }
    ]
  },
  mudkip: {
    base: 'Mudkip',
    stages: ['Mudkip', 'Marshtomp'],
    branches: [
      { name: 'Swampert', types: ['Water', 'Ground'], bst: 535, gmax: false, mega: true, role: 'Mega Swift Swim Bulky Sweeper', keyMoves: ['Earthquake', 'Waterfall', 'Ice Punch', 'Superpower'] }
    ]
  },
  turtwig: {
    base: 'Turtwig',
    stages: ['Turtwig', 'Grotle'],
    branches: [
      { name: 'Torterra', types: ['Grass', 'Ground'], bst: 525, gmax: false, mega: false, role: 'Wood Hammer Ground Tank', keyMoves: ['Wood Hammer', 'Earthquake', 'Stone Edge', 'Crunch'] }
    ]
  },
  chimchar: {
    base: 'Chimchar',
    stages: ['Chimchar', 'Monferno'],
    branches: [
      { name: 'Infernape', types: ['Fire', 'Fighting'], bst: 534, gmax: false, mega: false, role: 'Iron Fist Mixed Sweeper', keyMoves: ['Flare Blitz', 'Close Combat', 'Mach Punch', 'Grass Knot'] }
    ]
  },
  piplup: {
    base: 'Piplup',
    stages: ['Piplup', 'Prinplup'],
    branches: [
      { name: 'Empoleon', types: ['Water', 'Steel'], bst: 530, gmax: false, mega: false, role: 'Competitive Steel/Water Tank', keyMoves: ['Hydro Pump', 'Flash Cannon', 'Ice Beam', 'Grass Knot'] }
    ]
  },
  snivy: {
    base: 'Snivy',
    stages: ['Snivy', 'Servine'],
    branches: [
      { name: 'Serperior', types: ['Grass'], bst: 528, gmax: false, mega: false, role: 'Contrary Leaf Storm Sweeper', keyMoves: ['Leaf Storm', 'Dragon Pulse', 'Giga Drain', 'Hidden Power Fire'] }
    ]
  },
  chespin: {
    base: 'Chespin',
    stages: ['Chespin', 'Quilladin'],
    branches: [
      { name: 'Chesnaught', types: ['Grass', 'Fighting'], bst: 530, gmax: false, mega: false, role: 'Bulletproof Physical Tank', keyMoves: ['Wood Hammer', 'Close Combat', 'Hammer Arm', 'Spiky Shield'] }
    ]
  },
  froakie: {
    base: 'Froakie',
    stages: ['Froakie', 'Frogadier'],
    branches: [
      { name: 'Greninja', types: ['Water', 'Dark'], bst: 530, gmax: false, mega: false, role: 'Protean / Battle Bond Sweeper', keyMoves: ['Hydro Pump', 'Dark Pulse', 'Ice Beam', 'Gunk Shot'] }
    ]
  },
  grookey: {
    base: 'Grookey',
    stages: ['Grookey', 'Thwackey'],
    branches: [
      { name: 'Rillaboom', types: ['Grass'], bst: 530, gmax: true, mega: false, role: 'G-Max Grassy Surge Sweeper', keyMoves: ['Grassy Glide', 'Wood Hammer', 'Earthquake', 'Knock Off'] }
    ]
  },
  scorbunny: {
    base: 'Scorbunny',
    stages: ['Scorbunny', 'Raboot'],
    branches: [
      { name: 'Cinderace', types: ['Fire'], bst: 530, gmax: true, mega: false, role: 'G-Max Libero Sweeper', keyMoves: ['Pyro Ball', 'High Jump Kick', 'Gunk Shot', 'Iron Head'] }
    ]
  },
  sobble: {
    base: 'Sobble',
    stages: ['Sobble', 'Drizzile'],
    branches: [
      { name: 'Inteleon', types: ['Water'], bst: 530, gmax: true, mega: false, role: 'G-Max Sniper Attacker', keyMoves: ['Snipe Shot', 'Hydro Pump', 'Ice Beam', 'Air Slash'] }
    ]
  },
  sprigatito: {
    base: 'Sprigatito',
    stages: ['Sprigatito', 'Floragato'],
    branches: [
      { name: 'Meowscarada', types: ['Grass', 'Dark'], bst: 530, gmax: false, mega: false, role: 'Flower Trick Protean Sweeper', keyMoves: ['Flower Trick', 'Knock Off', 'Play Rough', 'U-turn'] }
    ]
  },
  fuecoco: {
    base: 'Fuecoco',
    stages: ['Fuecoco', 'Crocalor'],
    branches: [
      { name: 'Skeledirge', types: ['Fire', 'Ghost'], bst: 530, gmax: false, mega: false, role: 'Torch Song Unaware Tank', keyMoves: ['Torch Song', 'Shadow Ball', 'Earth Power', 'Solar Beam'] }
    ]
  },
  quaxly: {
    base: 'Quaxly',
    stages: ['Quaxly', 'Quaxwell'],
    branches: [
      { name: 'Quaquaval', types: ['Water', 'Fighting'], bst: 530, gmax: false, mega: false, role: 'Aqua Step Moxie Sweeper', keyMoves: ['Aqua Step', 'Close Combat', 'Brave Bird', 'Ice Spinner'] }
    ]
  },
  dratini: {
    base: 'Dratini',
    stages: ['Dratini', 'Dragonair'],
    branches: [
      { name: 'Dragonite', types: ['Dragon', 'Flying'], bst: 600, gmax: false, mega: false, role: 'Multiscale Pseudo-Legendary', keyMoves: ['Outrage', 'Dragon Claw', 'Hurricane', 'Extreme Speed'] }
    ]
  },
  larvitar: {
    base: 'Larvitar',
    stages: ['Larvitar', 'Pupitar'],
    branches: [
      { name: 'Tyranitar', types: ['Rock', 'Dark'], bst: 600, gmax: false, mega: true, role: 'Mega Sand Stream Juggernaut', keyMoves: ['Stone Edge', 'Crunch', 'Earthquake', 'Fire Punch'] }
    ]
  },
  bagon: {
    base: 'Bagon',
    stages: ['Bagon', 'Shelgon'],
    branches: [
      { name: 'Salamence', types: ['Dragon', 'Flying'], bst: 600, gmax: false, mega: true, role: 'Mega Aerilate Dragon Sweeper', keyMoves: ['Dragon Pulse', 'Hurricane', 'Fire Blast', 'Hydro Pump'] }
    ]
  },
  beldum: {
    base: 'Beldum',
    stages: ['Beldum', 'Metang'],
    branches: [
      { name: 'Metagross', types: ['Steel', 'Psychic'], bst: 600, gmax: false, mega: true, role: 'Mega Tough Claws Behemoth', keyMoves: ['Meteor Mash', 'Zen Headbutt', 'Earthquake', 'Bullet Punch'] }
    ]
  },
  gible: {
    base: 'Gible',
    stages: ['Gible', 'Gabite'],
    branches: [
      { name: 'Garchomp', types: ['Dragon', 'Ground'], bst: 600, gmax: false, mega: true, role: 'Mega Ground Dragon Sweeper', keyMoves: ['Earthquake', 'Dragon Claw', 'Stone Edge', 'Fire Blast'] }
    ]
  },
  dreepy: {
    base: 'Dreepy',
    stages: ['Dreepy', 'Drakloak'],
    branches: [
      { name: 'Dragapult', types: ['Dragon', 'Ghost'], bst: 600, gmax: false, mega: false, role: 'High Speed Infiltrator', keyMoves: ['Dragon Darts', 'Shadow Ball', 'Flamethrower', 'Thunderbolt'] }
    ]
  },
  frigibax: {
    base: 'Frigibax',
    stages: ['Frigibax', 'Arctibax'],
    branches: [
      { name: 'Baxcalibur', types: ['Dragon', 'Ice'], bst: 600, gmax: false, mega: false, role: 'Thermal Exchange Glaive Rush', keyMoves: ['Glaive Rush', 'Icicle Crash', 'Earthquake', 'Dragon Dance'] }
    ]
  },
  gastly: {
    base: 'Gastly',
    stages: ['Gastly', 'Haunter'],
    branches: [
      { name: 'Gengar', types: ['Ghost', 'Poison'], bst: 500, gmax: true, mega: true, role: 'Mega & G-Max Shadow Sweeper', keyMoves: ['Shadow Ball', 'Sludge Bomb', 'Thunderbolt', 'Focus Blast'] }
    ]
  },
  magikarp: {
    base: 'Magikarp',
    stages: ['Magikarp'],
    branches: [
      { name: 'Gyarados', types: ['Water', 'Flying'], bst: 540, gmax: false, mega: true, role: 'Mega Mold Breaker Water Sweeper', keyMoves: ['Waterfall', 'Crunch', 'Earthquake', 'Ice Fang'] }
    ]
  },
  abra: {
    base: 'Abra',
    stages: ['Abra', 'Kadabra'],
    branches: [
      { name: 'Alakazam', types: ['Psychic'], bst: 500, gmax: false, mega: true, role: 'Mega Magic Guard Special Cannon', keyMoves: ['Psychic', 'Psyshock', 'Shadow Ball', 'Focus Blast'] }
    ]
  },
  machop: {
    base: 'Machop',
    stages: ['Machop', 'Machoke'],
    branches: [
      { name: 'Machamp', types: ['Fighting'], bst: 505, gmax: true, mega: false, role: 'G-Max No Guard Dynamic Punch', keyMoves: ['Dynamic Punch', 'Stone Edge', 'Knock Off', 'Poison Jab'] }
    ]
  },
  onix: {
    base: 'Onix',
    stages: ['Onix'],
    branches: [
      { name: 'Steelix', minLevel: 1, types: ['Steel', 'Ground'], bst: 510, gmax: false, mega: true, role: 'Mega Sand Force Steel Wall', keyMoves: ['Earthquake', 'Heavy Slam', 'Stone Edge', 'Fire Fang'] }
    ]
  },
  pidgey: {
    base: 'Pidgey',
    stages: ['Pidgey', 'Pidgeotto', 'Pidgeot'],
    branches: [
      { name: 'Pidgeotto', minLevel: 18, types: ['Normal', 'Flying'], bst: 349, gmax: false, mega: false, role: 'Mid-Stage Aviator', keyMoves: ['Air Slash', 'Quick Attack', 'Wing Attack', 'Roost'] },
      { name: 'Pidgeot', minLevel: 36, types: ['Normal', 'Flying'], bst: 479, gmax: false, mega: true, role: 'Mega No Guard Hurricane Sweeper', keyMoves: ['Hurricane', 'Heat Wave', 'U-turn', 'Roost'] }
    ]
  },
  weedle: {
    base: 'Weedle',
    stages: ['Weedle', 'Kakuna', 'Beedrill'],
    branches: [
      { name: 'Kakuna', minLevel: 7, types: ['Bug', 'Poison'], bst: 205, gmax: false, mega: false, role: 'Cocoon Stage', keyMoves: ['Harden', 'Poison Sting', 'Bug Bite', 'Electroweb'] },
      { name: 'Beedrill', minLevel: 10, types: ['Bug', 'Poison'], bst: 395, gmax: false, mega: true, role: 'Mega Adaptability Stinger Sweeper', keyMoves: ['Poison Jab', 'X-Scissor', 'Drill Run', 'U-turn'] }
    ]
  },
  rhyhorn: {
    base: 'Rhyhorn',
    stages: ['Rhyhorn', 'Rhydon'],
    branches: [
      { name: 'Rhyperior', types: ['Ground', 'Rock'], bst: 535, gmax: false, mega: false, role: 'Solid Rock Physical Fortress', keyMoves: ['Earthquake', 'Stone Edge', 'Megahorn', 'Ice Punch'] }
    ]
  },
  mankey: {
    base: 'Mankey',
    stages: ['Mankey', 'Primeape'],
    branches: [
      { name: 'Annihilape', types: ['Fighting', 'Ghost'], bst: 535, gmax: false, mega: false, role: 'Rage Fist Ghost Sweeper', keyMoves: ['Rage Fist', 'Close Combat', 'Drain Punch', 'Gunk Shot'] }
    ]
  },
  pawniard: {
    base: 'Pawniard',
    stages: ['Pawniard', 'Bisharp'],
    branches: [
      { name: 'Kingambit', types: ['Dark', 'Steel'], bst: 550, gmax: false, mega: false, role: 'Supreme Overlord Kowtow Cleave', keyMoves: ['Kowtow Cleave', 'Iron Head', 'Sucker Punch', 'Low Kick'] }
    ]
  },
  duraludon: {
    base: 'Duraludon',
    stages: ['Duraludon'],
    branches: [
      { name: 'Archaludon', types: ['Steel', 'Dragon'], bst: 600, gmax: false, mega: false, role: 'Stamina Electro Shot Juggernaut', keyMoves: ['Electro Shot', 'Flash Cannon', 'Draco Meteor', 'Body Press'] }
    ]
  },
  tinkatink: {
    base: 'Tinkatink',
    stages: ['Tinkatink', 'Tinkatuff'],
    branches: [
      { name: 'Tinkaton', types: ['Fairy', 'Steel'], bst: 506, gmax: false, mega: false, role: 'Gigaton Hammer Dragon Slayer', keyMoves: ['Gigaton Hammer', 'Play Rough', 'Knock Off', 'Stone Edge'] }
    ]
  },
  rookidee: {
    base: 'Rookidee',
    stages: ['Rookidee', 'Corvisquire'],
    branches: [
      { name: 'Corviknight', types: ['Flying', 'Steel'], bst: 495, gmax: true, mega: false, role: 'G-Max Mirror Armor Wall', keyMoves: ['Brave Bird', 'Iron Head', 'Body Press', 'U-turn'] }
    ]
  },
  impidimp: {
    base: 'Impidimp',
    stages: ['Impidimp', 'Morgrem'],
    branches: [
      { name: 'Grimmsnarl', types: ['Dark', 'Fairy'], bst: 510, gmax: true, mega: false, role: 'G-Max Prankster Screen Sweeper', keyMoves: ['Spirit Break', 'Darkest Lariat', 'Play Rough', 'Hammer Arm'] }
    ]
  },
  hatenna: {
    base: 'Hatenna',
    stages: ['Hatenna', 'Hattrem'],
    branches: [
      { name: 'Hatterene', types: ['Psychic', 'Fairy'], bst: 510, gmax: true, mega: false, role: 'G-Max Magic Bounce Sweeper', keyMoves: ['Dazzling Gleam', 'Psychic', 'Mystical Fire', 'Shadow Ball'] }
    ]
  },
  pinsir: {
    base: 'Pinsir',
    stages: ['Pinsir'],
    branches: [
      { name: 'Mega Pinsir', types: ['Bug', 'Flying'], bst: 600, mega: true, minLevel: 100, role: 'Aerilate Mega Striker', keyMoves: ['X-Scissor', 'Quick Attack', 'Close Combat', 'Stone Edge'] }
    ]
  },
  houndour: {
    base: 'Houndour',
    stages: ['Houndour', 'Houndoom'],
    branches: [
      { name: 'Houndoom', types: ['Dark', 'Fire'], bst: 500, minLevel: 24, role: 'Dark/Fire Special Sweeper', keyMoves: ['Flamethrower', 'Dark Pulse', 'Fire Blast', 'Sludge Bomb'] },
      { name: 'Mega Houndoom', types: ['Dark', 'Fire'], bst: 600, mega: true, minLevel: 100, role: 'Solar Power Special Sweeper', keyMoves: ['Flamethrower', 'Dark Pulse', 'Fire Blast', 'Solar Beam'] }
    ]
  },
  kangaskhan: {
    base: 'Kangaskhan',
    stages: ['Kangaskhan'],
    branches: [
      { name: 'Mega Kangaskhan', types: ['Normal'], bst: 590, mega: true, minLevel: 100, role: 'Parental Bond Multi-Hit Sweeper', keyMoves: ['Body Slam', 'Earthquake', 'Sucker Punch', 'Drain Punch'] }
    ]
  },
  aerodactyl: {
    base: 'Aerodactyl',
    stages: ['Aerodactyl'],
    branches: [
      { name: 'Mega Aerodactyl', types: ['Rock', 'Flying'], bst: 615, mega: true, minLevel: 100, role: 'Tough Claws Rock/Flying Sweeper', keyMoves: ['Stone Edge', 'Dual Wingbeat', 'Earthquake', 'Crunch'] }
    ]
  },
  audino: {
    base: 'Audino',
    stages: ['Audino'],
    branches: [
      { name: 'Mega Audino', types: ['Normal', 'Fairy'], bst: 545, mega: true, minLevel: 100, role: 'Healer Bulky Wall', keyMoves: ['Moonblast', 'Hyper Voice', 'Dazzling Gleam', 'Flamethrower'] }
    ]
  },
  meditite: {
    base: 'Meditite',
    stages: ['Meditite', 'Medicham'],
    branches: [
      { name: 'Medicham', types: ['Fighting', 'Psychic'], bst: 410, mega: true, minLevel: 37, role: 'Pure Power Physical Sweeper', keyMoves: ['High Jump Kick', 'Zen Headbutt', 'Ice Punch', 'Bullet Punch'] },
      { name: 'Mega Medicham', types: ['Fighting', 'Psychic'], bst: 510, mega: true, minLevel: 100, role: 'Pure Power Mega Sweeper', keyMoves: ['High Jump Kick', 'Zen Headbutt', 'Ice Punch', 'Close Combat'] }
    ]
  },
  electrike: {
    base: 'Electrike',
    stages: ['Electrike', 'Manectric'],
    branches: [
      { name: 'Manectric', types: ['Electric'], bst: 475, mega: true, minLevel: 26, role: 'Lightning Rod Electric Sweeper', keyMoves: ['Thunderbolt', 'Flamethrower', 'Volt Switch', 'Overheat'] },
      { name: 'Mega Manectric', types: ['Electric'], bst: 575, mega: true, minLevel: 100, role: 'Intimidate High-Speed Electric Sweeper', keyMoves: ['Thunderbolt', 'Flamethrower', 'Volt Switch', 'Hidden Power'] }
    ]
  },
  doduo: {
    base: 'Doduo',
    stages: ['Doduo'],
    branches: [
      { name: 'Dodrio', types: ['Normal', 'Flying'], bst: 470, minLevel: 31, role: 'Early Bird Flying Sweeper', keyMoves: ['Brave Bird', 'Tri Attack', 'Jump Kick', 'Drill Peck'] }
    ]
  },
  taillow: {
    base: 'Taillow',
    stages: ['Taillow'],
    branches: [
      { name: 'Swellow', types: ['Normal', 'Flying'], bst: 455, minLevel: 22, role: 'Guts Facade Sweeper', keyMoves: ['Brave Bird', 'Facade', 'U-turn', 'Quick Attack'] }
    ]
  },
  hoppip: {
    base: 'Hoppip',
    stages: ['Hoppip', 'Skiploom'],
    branches: [
      { name: 'Skiploom', types: ['Grass', 'Flying'], bst: 340, minLevel: 18, role: 'Chlorophyll Grass Scout', keyMoves: ['Mega Drain', 'Acrobatics', 'Bullet Seed', 'Fairy Wind'] },
      { name: 'Jumpluff', types: ['Grass', 'Flying'], bst: 460, minLevel: 27, role: 'High Speed Infiltrator', keyMoves: ['Giga Drain', 'Acrobatics', 'Energy Ball', 'Dazzling Gleam'] }
    ]
  },
  pidove: {
    base: 'Pidove',
    stages: ['Pidove', 'Tranquill'],
    branches: [
      { name: 'Tranquill', types: ['Normal', 'Flying'], bst: 358, minLevel: 21, role: 'Super Luck Flying Striker', keyMoves: ['Air Cutter', 'Quick Attack', 'Roost', 'Facade'] },
      { name: 'Unfezant', types: ['Normal', 'Flying'], bst: 488, minLevel: 32, role: 'Super Luck High Attack Sweeper', keyMoves: ['Brave Bird', 'Return', 'U-turn', 'Night Slash'] }
    ]
  },
  poipole: {
    base: 'Poipole',
    stages: ['Poipole'],
    branches: [
      { name: 'Naganadel', types: ['Poison', 'Dragon'], bst: 540, minLevel: 1, role: 'Beast Boost Dragon/Poison Sweeper', keyMoves: ['Sludge Wave', 'Draco Meteor', 'Fire Blast', 'Thunderbolt'] }
    ]
  },
  meltan: {
    base: 'Meltan',
    stages: ['Meltan'],
    branches: [
      { name: 'Melmetal', types: ['Steel'], bst: 600, minLevel: 1, role: 'Iron Fist Double Iron Bash Sweeper', keyMoves: ['Double Iron Bash', 'Earthquake', 'Thunder Punch', 'Superpower'] }
    ]
  },
  typenull: {
    base: 'Type: Null',
    stages: ['Type: Null'],
    branches: [
      { name: 'Silvally', types: ['Normal'], bst: 570, minLevel: 1, role: 'RKS System Multi-Type Sweeper', keyMoves: ['Multi-Attack', 'Parting Shot', 'Iron Head', 'Flamethrower'] }
    ]
  },
  "galarian farfetch'd": {
    base: "Galarian Farfetch'd",
    stages: ["Galarian Farfetch'd"],
    branches: [
      { name: "Sirfetch'd", types: ['Fighting'], bst: 507, minLevel: 1, role: 'Scrappy Meteor Assault Sweeper', keyMoves: ['Meteor Assault', 'Close Combat', 'Brave Bird', 'First Impression'] }
    ]
  },
  rayquaza: {
    base: 'Rayquaza',
    stages: ['Rayquaza'],
    branches: [
      { name: 'Mega Rayquaza', types: ['Dragon', 'Flying'], bst: 780, mega: true, minLevel: 100, role: 'Delta Stream God-Tier Sweeper', keyMoves: ['Dragon Ascent', 'Extreme Speed', 'Earthquake', 'V-create'] }
    ]
  },
  venusaur: {
    base: 'Venusaur',
    stages: ['Venusaur'],
    branches: [
      { name: 'Mega Venusaur', types: ['Grass', 'Poison'], bst: 625, mega: true, minLevel: 100, role: 'Thick Fat Bulky Tank', keyMoves: ['Giga Drain', 'Sludge Bomb', 'Earthquake', 'Synthesis'] }
    ]
  }
};

// -----------------------------------------------------------------------------
// 2. DELUGE BEST ATTACKS PER TYPE (SERVER-WIDE PEAK MOVES REGARDLESS OF COST)
// -----------------------------------------------------------------------------
const TOP_STAB_MOVES = {
  Normal: ['Boomburst', 'Blood Moon', 'Double-Edge', 'Tera Starstorm', 'Extreme Speed', 'Hyper Voice'],
  Fire: ['V-create', 'Eruption', 'Mind Blown', 'Overheat', 'Burn Up', 'Blue Flare', 'Armor Cannon', 'Flare Blitz', 'Flamethrower'],
  Water: ['Water Spout', 'Wave Crash', 'Steam Eruption', 'Origin Pulse', 'Surging Strikes', 'Hydro Pump', 'Surf'],
  Grass: ['Chloroblast', 'Leaf Storm', 'Seed Flare', 'Wood Hammer', 'Power Whip', 'Ivy Cudgel', 'Energy Ball'],
  Electric: ['Bolt Strike', 'Fusion Bolt', 'Volt Tackle', 'Double Shock', 'Plasma Fists', 'Thunderbolt'],
  Ice: ['Glacial Lance', 'Triple Axel', 'Ice Hammer', 'Mountain Gale', 'Ice Beam', 'Icicle Crash'],
  Fighting: ['Focus Punch', 'High Jump Kick', 'Close Combat', 'Superpower', 'Collision Course', 'Aura Sphere'],
  Poison: ['Belch', 'Gunk Shot', 'Malignant Chain', 'Noxious Torque', 'Sludge Wave', 'Sludge Bomb'],
  Ground: ['Headlong Rush', 'Precipice Blades', 'Earthquake', 'High Horsepower', 'Earth Power'],
  Flying: ['Dragon Ascent', 'Brave Bird', 'Aeroblast', 'Beak Blast', 'Bleakwind Storm'],
  Psychic: ['Psycho Boost', 'Psystrike', 'Photon Geyser', 'Freezing Glare', 'Psychic', 'Psyshock'],
  Bug: ['Megahorn', 'Attack Order', 'Bug Buzz', 'First Impression', 'Pollen Puff', 'X-Scissor'],
  Rock: ['Head Smash', 'Diamond Storm', 'Mighty Cleave', 'Stone Edge', 'Power Gem'],
  Ghost: ['Astral Barrage', 'Poltergeist', 'Moongeist Beam', 'Spectral Thief', 'Shadow Ball'],
  Dragon: ['Dragon Energy', 'Draco Meteor', 'Glaive Rush', 'Clanging Scales', 'Spacial Rend', 'Core Enforcer', 'Dragon Pulse'],
  Steel: ['Gigaton Hammer', 'Steel Beam', 'Steel Roller', 'Doom Desire', 'Double Iron Bash', 'Make It Rain', 'Sunsteel Strike', 'Iron Head'],
  Dark: ['Hyperspace Fury', 'Foul Play', 'Fiery Wrath', 'Darkest Lariat', 'Kowtow Cleave', 'Wicked Blow', 'Dark Pulse', 'Crunch'],
  Fairy: ['Light of Ruin', 'Fleur Cannon', 'Sparkly Swirl', 'Magical Torque', 'Moonblast', 'Play Rough', 'Dazzling Gleam']
};

// Counters to cover defensive weaknesses in priority order (strictly non-STAB)
const WEAKNESS_COVERAGE_MAP = {
  Normal: ['Fighting'],
  Fire: ['Ground', 'Water', 'Rock'],
  Water: ['Grass', 'Electric'],
  Grass: ['Fire', 'Ice', 'Flying', 'Bug'],
  Electric: ['Ground'],
  Ice: ['Fighting', 'Fire', 'Rock', 'Steel'],
  Fighting: ['Fairy', 'Psychic', 'Flying'],
  Poison: ['Ground', 'Psychic'],
  Ground: ['Ice', 'Water', 'Grass'],
  Flying: ['Electric', 'Ice', 'Rock'],
  Psychic: ['Ghost', 'Dark', 'Bug'],
  Bug: ['Fire', 'Flying', 'Rock'],
  Rock: ['Fighting', 'Ground', 'Water', 'Steel'],
  Ghost: ['Dark', 'Ghost'],
  Dragon: ['Fairy', 'Ice', 'Dragon'],
  Steel: ['Fire', 'Fighting', 'Ground'],
  Dark: ['Fighting', 'Fairy', 'Bug'],
  Fairy: ['Steel', 'Poison']
};

// -----------------------------------------------------------------------------
// 3. EVOLUTION ENGINE HELPER FUNCTIONS
// -----------------------------------------------------------------------------

const SPECIES_DEFAULT_TYPES = {
  latios: ['Dragon', 'Psychic'],
  latias: ['Dragon', 'Psychic'],
  mewtwo: ['Psychic'],
  mew: ['Psychic'],
  articuno: ['Ice', 'Flying'],
  zapdos: ['Electric', 'Flying'],
  moltres: ['Fire', 'Flying'],
  raikou: ['Electric'],
  entei: ['Fire'],
  suicune: ['Water'],
  lugia: ['Psychic', 'Flying'],
  'ho-oh': ['Fire', 'Flying'],
  celebi: ['Psychic', 'Grass'],
  regirock: ['Rock'],
  regice: ['Ice'],
  registeel: ['Steel'],
  kyogre: ['Water'],
  groudon: ['Ground'],
  rayquaza: ['Dragon', 'Flying'],
  jirachi: ['Steel', 'Psychic'],
  deoxys: ['Psychic'],
  dialga: ['Steel', 'Dragon'],
  palkia: ['Water', 'Dragon'],
  heatran: ['Fire', 'Steel'],
  regigigas: ['Normal'],
  giratina: ['Ghost', 'Dragon'],
  cresselia: ['Psychic'],
  phione: ['Water'],
  manaphy: ['Water'],
  darkrai: ['Dark'],
  shaymin: ['Grass'],
  arceus: ['Normal'],
  victini: ['Psychic', 'Fire'],
  cobalion: ['Steel', 'Fighting'],
  terrakion: ['Rock', 'Fighting'],
  virizion: ['Grass', 'Fighting'],
  tornadus: ['Flying'],
  thundurus: ['Electric', 'Flying'],
  reshiram: ['Dragon', 'Fire'],
  zekrom: ['Dragon', 'Electric'],
  landorus: ['Ground', 'Flying'],
  kyurem: ['Dragon', 'Ice'],
  keldeo: ['Water', 'Fighting'],
  meloetta: ['Normal', 'Psychic'],
  genesect: ['Bug', 'Steel'],
  xerneas: ['Fairy'],
  yveltal: ['Dark', 'Flying'],
  zygarde: ['Dragon', 'Ground'],
  diancie: ['Rock', 'Fairy'],
  hoopa: ['Psychic', 'Ghost'],
  volcanion: ['Fire', 'Water'],
  silvally: ['Normal'],
  'type: null': ['Normal'],
  'tapu koko': ['Electric', 'Fairy'],
  'tapu lele': ['Psychic', 'Fairy'],
  'tapu bulu': ['Grass', 'Fairy'],
  'tapu fini': ['Water', 'Fairy'],
  solgaleo: ['Psychic', 'Steel'],
  lunala: ['Psychic', 'Ghost'],
  nihilego: ['Rock', 'Poison'],
  buzzwole: ['Bug', 'Fighting'],
  pheromosa: ['Bug', 'Fighting'],
  xurkitree: ['Electric'],
  celesteela: ['Steel', 'Flying'],
  kartana: ['Grass', 'Steel'],
  guzzlord: ['Dark', 'Dragon'],
  necrozma: ['Psychic'],
  magearna: ['Steel', 'Fairy'],
  marshadow: ['Fighting', 'Ghost'],
  poipole: ['Poison'],
  naganadel: ['Poison', 'Dragon'],
  stakataka: ['Rock', 'Steel'],
  blacephalon: ['Fire', 'Ghost'],
  zeraora: ['Electric'],
  meltan: ['Steel'],
  melmetal: ['Steel'],
  zacian: ['Fairy', 'Steel'],
  zamazenta: ['Fighting', 'Steel'],
  eternatus: ['Poison', 'Dragon'],
  kubfu: ['Fighting'],
  urshifu: ['Fighting', 'Dark'],
  zarude: ['Dark', 'Grass'],
  regieleki: ['Electric'],
  regidrago: ['Dragon'],
  glastrier: ['Ice'],
  spectrier: ['Ghost'],
  calyrex: ['Psychic', 'Grass'],
  enamorus: ['Fairy', 'Flying'],
  'wo-chien': ['Dark', 'Grass'],
  'chien-pao': ['Dark', 'Ice'],
  'ting-lu': ['Dark', 'Ground'],
  'chi-yu': ['Dark', 'Fire'],
  koraidon: ['Fighting', 'Dragon'],
  miraidon: ['Electric', 'Dragon'],
  okidogi: ['Poison', 'Fighting'],
  munkidori: ['Poison', 'Psychic'],
  fezandipiti: ['Poison', 'Fairy'],
  ogerpon: ['Grass', 'Water'],
  terapagos: ['Normal'],
  pecharunt: ['Poison', 'Ghost'],
  'great tusk': ['Ground', 'Fighting'],
  'scream tail': ['Fairy', 'Psychic'],
  'brute bonnet': ['Grass', 'Dark'],
  'flutter mane': ['Ghost', 'Fairy'],
  'slither wing': ['Bug', 'Fighting'],
  'sandy shocks': ['Electric', 'Ground'],
  'iron treads': ['Ground', 'Steel'],
  'iron bundle': ['Ice', 'Water'],
  'iron hands': ['Fighting', 'Electric'],
  'iron jugulis': ['Dark', 'Flying'],
  'iron moth': ['Fire', 'Poison'],
  'iron thorns': ['Rock', 'Electric'],
  'roaring moon': ['Dragon', 'Dark'],
  'iron valiant': ['Fairy', 'Fighting'],
  'walking wake': ['Water', 'Dragon'],
  'iron leaves': ['Grass', 'Psychic'],
  'gouging fire': ['Fire', 'Dragon'],
  'raging bolt': ['Electric', 'Dragon'],
  'iron boulder': ['Rock', 'Psychic'],
  'iron crown': ['Steel', 'Psychic'],
  pinsir: ['Bug'],
  'mega pinsir': ['Bug', 'Flying'],
  houndour: ['Dark', 'Fire'],
  houndoom: ['Dark', 'Fire'],
  'mega houndoom': ['Dark', 'Fire'],
  abra: ['Psychic'],
  kadabra: ['Psychic'],
  alakazam: ['Psychic'],
  'mega alakazam': ['Psychic'],
  bagon: ['Dragon'],
  shelgon: ['Dragon'],
  salamence: ['Dragon', 'Flying'],
  'mega salamence': ['Dragon', 'Flying'],
  beldum: ['Steel', 'Psychic'],
  metang: ['Steel', 'Psychic'],
  metagross: ['Steel', 'Psychic'],
  'mega metagross': ['Steel', 'Psychic'],
  mudkip: ['Water'],
  marshtomp: ['Water', 'Ground'],
  swampert: ['Water', 'Ground'],
  'mega swampert': ['Water', 'Ground'],
  froakie: ['Water'],
  frogadier: ['Water'],
  greninja: ['Water', 'Dark'],
  kangaskhan: ['Normal'],
  'mega kangaskhan': ['Normal'],
  aerodactyl: ['Rock', 'Flying'],
  'mega aerodactyl': ['Rock', 'Flying'],
  audino: ['Normal'],
  'mega audino': ['Normal', 'Fairy'],
  meditite: ['Fighting', 'Psychic'],
  medicham: ['Fighting', 'Psychic'],
  'mega medicham': ['Fighting', 'Psychic'],
  slowpoke: ['Water', 'Psychic'],
  slowbro: ['Water', 'Psychic'],
  'mega slowbro': ['Water', 'Psychic'],
  slowking: ['Water', 'Psychic'],
  snorunt: ['Ice'],
  glalie: ['Ice'],
  'mega glalie': ['Ice'],
  froslass: ['Ice', 'Ghost'],
  doduo: ['Normal', 'Flying'],
  dodrio: ['Normal', 'Flying'],
  taillow: ['Normal', 'Flying'],
  swellow: ['Normal', 'Flying'],
  hoppip: ['Grass', 'Flying'],
  skiploom: ['Grass', 'Flying'],
  jumpluff: ['Grass', 'Flying'],
  pidove: ['Normal', 'Flying'],
  tranquill: ['Normal', 'Flying'],
  unfezant: ['Normal', 'Flying'],
  electrike: ['Electric'],
  manectric: ['Electric'],
  'mega manectric': ['Electric'],
  cosmog: ['Psychic'],
  cosmoem: ['Psychic'],
  solgaleo: ['Psychic', 'Steel'],
  lunala: ['Psychic', 'Ghost'],
  poipole: ['Poison'],
  naganadel: ['Poison', 'Dragon'],
  meltan: ['Steel'],
  melmetal: ['Steel'],
  'type: null': ['Normal'],
  silvally: ['Normal'],
  "farfetch'd": ['Normal', 'Flying'],
  "sirfetch'd": ['Fighting'],
  onix: ['Rock', 'Ground'],
  steelix: ['Steel', 'Ground'],
  'mega steelix': ['Steel', 'Ground'],
  scyther: ['Bug', 'Flying'],
  scizor: ['Bug', 'Steel'],
  'mega scizor': ['Bug', 'Steel'],
  kleavor: ['Bug', 'Rock'],
  charmander: ['Fire'],
  charmeleon: ['Fire'],
  charizard: ['Fire', 'Flying'],
  'mega charizard x': ['Fire', 'Dragon'],
  'mega charizard y': ['Fire', 'Flying'],
  venusaur: ['Grass', 'Poison'],
  'mega venusaur': ['Grass', 'Poison'],
  blastoise: ['Water'],
  'mega blastoise': ['Water'],
  rayquaza: ['Dragon', 'Flying'],
  'mega rayquaza': ['Dragon', 'Flying']
};

function resolvePokemonTypes(pokemonOrName, collection = []) {
  if (pokemonOrName && typeof pokemonOrName === 'object' && Array.isArray(pokemonOrName.types) && pokemonOrName.types.length > 0 && pokemonOrName.types[0] !== 'Normal') {
    return pokemonOrName.types;
  }
  const rawName = typeof pokemonOrName === 'string' ? pokemonOrName : (pokemonOrName ? (pokemonOrName.name || pokemonOrName.fullName) : '');
  const rawClean = cleanSpeciesKey(rawName);
  const rc = cleanNameWithoutVariant(rawName);
  const cleanRc = rawClean.replace(/\s*\([^)]*\)/g, '').trim();
  const base = getBaseSpecies(rawName).toLowerCase().trim();
  const cleanBase = base.replace(/^mega\s+/i, '').replace(/\s+mega$/i, '').trim();

  const normRc = rc.replace(/[^a-z0-9]/g, '');
  const normCleanRc = cleanRc.replace(/[^a-z0-9]/g, '');
  const normBase = base.replace(/[^a-z0-9]/g, '');
  const normCleanBase = cleanBase.replace(/[^a-z0-9]/g, '');

  // 1. Direct query against comprehensive 896-species database with full regional & form priority
  const stDb = getSpeciesTypesDb();
  const stNorm = getNormalizedSpeciesTypesMap();

  if (stDb[rawClean]) return stDb[rawClean];
  if (stNorm[normRc]) return stNorm[normRc];
  if (stDb[cleanRc]) return stDb[cleanRc];
  if (stNorm[normCleanRc]) return stNorm[normCleanRc];
  if (stDb[base]) return stDb[base];
  if (stNorm[normBase]) return stNorm[normBase];
  if (stDb[cleanBase]) return stDb[cleanBase];
  if (stNorm[normCleanBase]) return stNorm[normCleanBase];

  // 2. Check STAGE_TRANSITIONS for specific branch/mega match (longest specific match)
  let bestStageMatch = null;
  let bestStageLen = 0;
  for (const k of Object.keys(STAGE_TRANSITIONS)) {
    for (const tr of STAGE_TRANSITIONS[k]) {
      const tc = cleanNameWithoutVariant(tr.name);
      if (tc === rc && Array.isArray(tr.types) && tr.types.length > 0) return tr.types;
      if (rc.includes(tc) && tc.length > bestStageLen && Array.isArray(tr.types) && tr.types.length > 0) {
        bestStageMatch = tr;
        bestStageLen = tc.length;
      }
    }
  }
  if (bestStageMatch && bestStageMatch.types) return bestStageMatch.types;

  // 3. Check SPECIES_DEFAULT_TYPES
  if (SPECIES_DEFAULT_TYPES[rawClean]) return SPECIES_DEFAULT_TYPES[rawClean];
  if (SPECIES_DEFAULT_TYPES[cleanRc]) return SPECIES_DEFAULT_TYPES[cleanRc];
  if (SPECIES_DEFAULT_TYPES[base]) return SPECIES_DEFAULT_TYPES[base];
  if (SPECIES_DEFAULT_TYPES[cleanBase]) return SPECIES_DEFAULT_TYPES[cleanBase];

  // 4. Check EVOLUTION_FAMILIES
  const fam = findFamily(base) || findFamily(cleanBase);
  if (fam) {
    const matchBranch = fam.branches && fam.branches.find(b => b.name.toLowerCase() === base || b.name.toLowerCase() === cleanBase);
    if (matchBranch && matchBranch.types) return matchBranch.types;
    if (fam.base.toLowerCase() !== base && fam.base.toLowerCase() !== cleanBase) {
      if (Array.isArray(fam.stages) && fam.stages.some(s => s.toLowerCase() === base || s.toLowerCase() === cleanBase)) {
        if (fam.branches && fam.branches.length > 0 && fam.branches[0].types) return fam.branches[0].types;
      }
    }
  }

  // 5. Check collection
  if (Array.isArray(collection) && collection.length > 0) {
    const cClean = cleanName(rawName);
    const matched = collection.find(p => {
      const pClean = cleanName(p.name || '');
      return pClean === cClean || pClean.includes(cClean) || cClean.includes(pClean);
    });
    if (matched && Array.isArray(matched.types) && matched.types.length > 0) {
      return matched.types;
    }
  }

  // 6. Check gym leaders database canonical types
  const gymMap = getGymSpeciesTypesMap();
  if (gymMap[rawClean]) return gymMap[rawClean];
  if (gymMap[cleanRc]) return gymMap[cleanRc];
  if (gymMap[base]) return gymMap[base];
  if (gymMap[cleanBase]) return gymMap[cleanBase];

  // 7. Return existing object types if any
  if (pokemonOrName && typeof pokemonOrName === 'object' && Array.isArray(pokemonOrName.types) && pokemonOrName.types.length > 0) {
    return pokemonOrName.types;
  }

  return ['Normal'];
}

function cleanSpeciesKey(n) {
  if (!n) return '';
  return String(n).toLowerCase()
    .replace(/^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|retro|chrome|negative)\s+/i, '')
    .trim();
}

function cleanNameWithoutVariant(n) {
  if (!n) return '';
  return String(n).toLowerCase()
    .replace(/^(normal|shiny|metallic|ghostly|dark|shadow|mirage|retro|chrome|negative)\s+/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function cleanName(n) {
  if (!n) return '';
  return String(n).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function getBaseSpecies(name) {
  return teamEngine.getBaseSpecies(name);
}

// Find matching evolution family for any stage or species
function findFamily(speciesOrName) {
  if (!speciesOrName) return null;
  const raw = typeof speciesOrName === 'object' ? (speciesOrName.name || '') : String(speciesOrName);
  const base = getBaseSpecies(raw).toLowerCase();
  const cleanNoVar = cleanSpeciesKey(raw);
  const cName = cleanName(raw);
  const isRegional = /\b(?:alolan|galarian|hisuian|paldean)\b/i.test(cleanNoVar);

  // Direct key check (never fall back from a regional form to a base-region family)
  if (EVOLUTION_FAMILIES[cleanNoVar]) return EVOLUTION_FAMILIES[cleanNoVar];
  if (!isRegional && EVOLUTION_FAMILIES[base]) return EVOLUTION_FAMILIES[base];

  // Scan all families for matching base, stage, or branch
  for (const key of Object.keys(EVOLUTION_FAMILIES)) {
    const fam = EVOLUTION_FAMILIES[key];
    if (fam.base.toLowerCase() === cleanNoVar || (!isRegional && (fam.base.toLowerCase() === base || cleanName(fam.base) === cName))) {
      return fam;
    }
    if (Array.isArray(fam.stages) && fam.stages.some(s => s.toLowerCase() === cleanNoVar || (!isRegional && (s.toLowerCase() === base || cleanName(s) === cName)))) {
      return fam;
    }
    if (Array.isArray(fam.branches) && fam.branches.some(b => b.name.toLowerCase() === cleanNoVar || (!isRegional && (b.name.toLowerCase() === base || cleanName(b.name) === cName)))) {
      return fam;
    }
  }

  // Construct dynamic family from STAGE_TRANSITIONS for all evolving species (excluding G-Max Challenge forms)
  const rawTrList = isRegional ? STAGE_TRANSITIONS[cleanNoVar] : (STAGE_TRANSITIONS[cleanNoVar] || STAGE_TRANSITIONS[base]);
  const trList = Array.isArray(rawTrList) ? rawTrList.filter(t => !/\bg-?max\b/i.test(t.name)) : null;
  if (Array.isArray(trList) && trList.length > 0) {
    const capBase = raw.replace(/^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|retro|chrome|negative)\s+/i, '').trim() || base;
    return {
      base: capBase,
      stages: [capBase],
      branches: trList.map(t => ({
        name: t.name,
        minLevel: t.minLevel || 20,
        types: t.types || resolvePokemonTypes(t.name),
        bst: t.bst || 500,
        gmax: Boolean(t.gmax),
        mega: Boolean(t.mega),
        role: t.role || 'Evolution Stage',
        keyMoves: t.keyMoves || []
      }))
    };
  }

  return null;
}

const GMAX_CAPABLE_SPECIES = {
  venusaur: 'G-Max Venusaur',
  charizard: 'G-Max Charizard',
  blastoise: 'G-Max Blastoise',
  butterfree: 'G-Max Butterfree',
  pikachu: 'G-Max Pikachu',
  meowth: 'G-Max Meowth',
  machamp: 'G-Max Machamp',
  gengar: 'G-Max Gengar',
  kingler: 'G-Max Kingler',
  lapras: 'G-Max Lapras',
  eevee: 'G-Max Eevee',
  snorlax: 'G-Max Snorlax',
  garbodor: 'G-Max Garbodor',
  melmetal: 'G-Max Melmetal',
  rillaboom: 'G-Max Rillaboom',
  cinderace: 'G-Max Cinderace',
  inteleon: 'G-Max Inteleon',
  corviknight: 'G-Max Corviknight',
  orbeetle: 'G-Max Orbeetle',
  drednaw: 'G-Max Drednaw',
  coalossal: 'G-Max Coalossal',
  flapple: 'G-Max Flapple',
  appletun: 'G-Max Appletun',
  sandaconda: 'G-Max Sandaconda',
  toxtricity: 'G-Max Toxtricity',
  centiskorch: 'G-Max Centiskorch',
  hatterene: 'G-Max Hatterene',
  grimmsnarl: 'G-Max Grimmsnarl',
  alcremie: 'G-Max Alcremie',
  copperajah: 'G-Max Copperajah',
  duraludon: 'G-Max Duraludon',
  urshifu: 'G-Max Urshifu'
};

function resolveDirectGmaxKey(speciesOrName) {
  if (!speciesOrName) return null;
  const raw = typeof speciesOrName === 'object' ? (speciesOrName.name || '') : String(speciesOrName);
  if (/\b(?:alolan|galarian|hisuian|paldean)\b/i.test(raw)) return null;
  const clean = cleanSpeciesKey(raw);
  if (GMAX_CAPABLE_SPECIES[clean]) return clean;
  const noParens = clean.replace(/\s*\([^)]*\)/g, '').trim();
  if (GMAX_CAPABLE_SPECIES[noParens]) return noParens;
  return null;
}

function getGmaxFormForSpecies(speciesOrName) {
  if (!speciesOrName) return null;
  const raw = typeof speciesOrName === 'object' ? (speciesOrName.name || '') : String(speciesOrName);
  if (/\b(?:alolan|galarian|hisuian|paldean)\b/i.test(raw)) return null;
  const directKey = resolveDirectGmaxKey(raw);
  if (directKey) return GMAX_CAPABLE_SPECIES[directKey];
  const fam = findFamily(speciesOrName);
  if (fam && Array.isArray(fam.stages)) {
    for (const st of fam.stages) {
      const stKey = cleanSpeciesKey(st);
      if (GMAX_CAPABLE_SPECIES[stKey]) return GMAX_CAPABLE_SPECIES[stKey];
    }
  }
  if (fam && Array.isArray(fam.branches)) {
    for (const br of fam.branches) {
      const brKey = cleanSpeciesKey(br.name);
      if (GMAX_CAPABLE_SPECIES[brKey]) return GMAX_CAPABLE_SPECIES[brKey];
    }
  }
  return null;
}

// Check collection ownership for a specific evolved form
function checkEvolutionOwnership(evolutionName, userCollection, explicitVariant) {
  if (!Array.isArray(userCollection) || userCollection.length === 0 || !evolutionName) {
    return {
      isOwned: false,
      hasExactOwned: false,
      count: 0,
      bestLevel: 0,
      highestVariant: 'None',
      summaryLabel: '[NOT OWNED]',
      bestPoke: null,
      hasMegaOwned: false,
      hasGmaxOwned: false,
      ownedMega: null,
      ownedGmax: null
    };
  }

  const VARIANT_PREFIX_REGEX = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i;
  const hasExplicitVariant = Boolean((explicitVariant && typeof explicitVariant === 'string' && explicitVariant.trim()) || String(evolutionName).match(VARIANT_PREFIX_REGEX));

  const eq = teamEngine.evaluateOwnershipAndMegaEquivalence(evolutionName, userCollection, explicitVariant);
  const isTargetMega = teamEngine.isActualMegaEvolution(evolutionName);
  const isTargetGmax = teamEngine.isAlreadyGmax(evolutionName);
  const hasFormQualifier = /\([^)]+\)/.test(String(evolutionName));
  const hasRegionalQualifier = /\b(?:alolan|galarian|hisuian|paldean)\b/i.test(String(evolutionName));

  let isActuallyOwned = false;
  let resolvedExactPoke = null;
  if (isTargetMega) {
    const hasBranchSuffix = /\b[XY]\b/i.test(evolutionName);
    isActuallyOwned = hasBranchSuffix ? Boolean(eq.hasExactOwned) : Boolean(eq.hasExactOwned || eq.hasMegaOwned);
  } else if (isTargetGmax) {
    isActuallyOwned = eq.hasGmaxOwned || eq.hasExactOwned;
  } else if (hasExplicitVariant) {
    isActuallyOwned = eq.hasExactOwned || eq.hasMegaOwned || eq.hasGmaxOwned;
  } else {
    isActuallyOwned = eq.isOwned || eq.hasExactOwned || eq.hasMegaOwned || eq.hasGmaxOwned;
  }

  let hasExactMatch = Boolean(eq.hasExactOwned);
  if (!hasExactMatch && !isTargetMega && !isTargetGmax && !hasFormQualifier && !hasRegionalQualifier) {
    const targetVarMatch = String(explicitVariant || (String(evolutionName).match(VARIANT_PREFIX_REGEX) || ['', 'Normal'])[1] || 'Normal').trim().toLowerCase();
    const normTargetVar = (targetVarMatch === 'ghost') ? 'ghostly' : targetVarMatch;
    const targetCleanNoParens = cleanSpeciesKey(String(evolutionName).replace(VARIANT_PREFIX_REGEX, '').trim());
    const formMatch = userCollection.find(p => {
      if (!p || !p.name) return false;
      if (teamEngine.isActualMegaEvolution(p.name) || teamEngine.isAlreadyGmax(p)) return false;
      if (/\b(?:alolan|galarian|hisuian|paldean)\b/i.test(p.name)) return false;
      let pv = (p.variant && String(p.variant).trim().toLowerCase() !== 'normal') ? String(p.variant).trim().toLowerCase() : '';
      if (!pv) {
        const vm = p.name.match(VARIANT_PREFIX_REGEX);
        pv = vm ? vm[1].toLowerCase() : 'normal';
      }
      if (pv === 'ghost') pv = 'ghostly';
      if (pv !== normTargetVar) return false;
      const pNoVar = p.name.replace(VARIANT_PREFIX_REGEX, '').trim();
      if (!/\([^)]+\)/.test(pNoVar)) return false;
      const pNoParens = cleanSpeciesKey(pNoVar.replace(/\s*\([^)]*\)/g, '').trim());
      return pNoParens && pNoParens === targetCleanNoParens;
    });
    if (formMatch) {
      hasExactMatch = true;
      isActuallyOwned = true;
      resolvedExactPoke = formMatch;
    }
  }

  if (!isActuallyOwned) {
    return {
      isOwned: false,
      hasExactOwned: false,
      count: 0,
      bestLevel: 0,
      highestVariant: 'None',
      summaryLabel: '[NOT OWNED]',
      bestPoke: null,
      hasMegaOwned: false,
      hasGmaxOwned: false,
      ownedMega: null,
      ownedGmax: null
    };
  }

  const best = resolvedExactPoke || eq.ownedPokemon;
  const variant = best.variant || 'Normal';
  const level = best.level || 100;
  const formattedFullName = (best.name.toLowerCase().startsWith(variant.toLowerCase() + ' ') || variant === 'Normal')
    ? best.name
    : `${variant} ${best.name}`;

  let summaryLabel = `[OWNED - Lv ${level} ${formattedFullName}]`;
  if (!resolvedExactPoke && eq.hasMegaOwned) {
    summaryLabel = `[OWNED - Lv ${level} ${formattedFullName} (MEGA)]`;
  } else if (!resolvedExactPoke && eq.hasGmaxOwned) {
    summaryLabel = `[OWNED - Lv ${level} ${formattedFullName} (G-MAX)]`;
  }

  return {
    isOwned: true,
    hasExactOwned: hasExactMatch,
    count: 1,
    bestLevel: level,
    highestVariant: variant,
    summaryLabel: summaryLabel,
    bestPoke: best,
    hasMegaOwned: Boolean(!resolvedExactPoke && eq.hasMegaOwned),
    hasGmaxOwned: Boolean(!resolvedExactPoke && eq.hasGmaxOwned),
    ownedMega: (!resolvedExactPoke && eq.hasMegaOwned) ? eq.ownedPokemon : null,
    ownedGmax: (!resolvedExactPoke && eq.hasGmaxOwned) ? eq.ownedPokemon : null,
    warningType: resolvedExactPoke ? 'EXACT_ALREADY_OWNED' : eq.type,
    alertTitle: eq.alertTitle,
    alertMessage: eq.alertMessage
  };
}

function checkGmaxPrerequisite(pokemonOrName, userCollection, explicitVariant) {
  if (!pokemonOrName) return { hasGmaxForm: false, isBlockedForGmax: false };
  const rawName = (typeof pokemonOrName === 'string') ? pokemonOrName : (pokemonOrName.name || '');
  const VARIANT_PREFIX_REGEX = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i;
  let variant = explicitVariant;
  if (!variant) {
    const vM = rawName.match(VARIANT_PREFIX_REGEX);
    variant = vM ? (vM[1].toLowerCase() === 'ghost' ? 'Ghostly' : vM[1].charAt(0).toUpperCase() + vM[1].slice(1).toLowerCase()) : 'Normal';
  }
  const cleanSpecies = cleanSpeciesKey(rawName);
  const directKey = resolveDirectGmaxKey(rawName);
  const isDirectlyGmaxCapable = Boolean(directKey);
  const gmaxBaseName = getGmaxFormForSpecies(rawName);
  if (!gmaxBaseName) {
    return { hasGmaxForm: false, isBlockedForGmax: false };
  }

  const targetGmaxFullName = (variant && variant !== 'Normal')
    ? `${variant} ${gmaxBaseName}`
    : gmaxBaseName;

  if (!isDirectlyGmaxCapable) {
    // Pre-evolution stage (e.g. Bulbasaur, Ivysaur, Charmander, Charmeleon, Gastly, Sobble):
    // Evolving forward is a required progression towards G-Max, NEVER block pre-evolutions!
    return {
      hasGmaxForm: true,
      isPreEvolution: true,
      gmaxTarget: targetGmaxFullName,
      hasGmaxOwned: false,
      baseCopiesCount: 1,
      isBlockedForGmax: false,
      blockReason: ''
    };
  }

  const gmaxOwn = checkEvolutionOwnership(targetGmaxFullName, userCollection, variant);
  const hasGmaxOwned = Boolean(gmaxOwn.hasGmaxOwned || gmaxOwn.hasExactOwned || gmaxOwn.isOwned);

  // Count how many copies of this base pokemon in this variant the user owns
  let baseCopiesCount = 0;
  if (Array.isArray(userCollection)) {
    baseCopiesCount = userCollection.filter(p => {
      if (!p || !p.name) return false;
      const pClean = cleanSpeciesKey(p.name);
      const pVar = (p.variant || 'Normal').toLowerCase();
      const targetVar = (variant || 'Normal').toLowerCase();
      const varMatch = (pVar === targetVar || (pVar === 'normal' && targetVar === 'normal'));
      const speciesMatch = pClean === cleanSpecies || (directKey && !cleanSpecies.includes('(') && resolveDirectGmaxKey(p.name) === directKey);
      return speciesMatch && varMatch;
    }).length;
  }

  // If user does NOT own G-Max form yet, and has 1 or fewer base copies:
  // Must preserve base pokemon for G-Max (do not evolve into Mega if G-Max is unowned)!
  const isBlockedForGmax = !hasGmaxOwned && baseCopiesCount <= 1;

  return {
    hasGmaxForm: true,
    isPreEvolution: false,
    gmaxTarget: targetGmaxFullName,
    hasGmaxOwned,
    baseCopiesCount,
    isBlockedForGmax,
    blockReason: isBlockedForGmax
      ? `Hold ${rawName} for G-Max Challenge! Evolving into Mega will consume your only base Pokemon before obtaining ${targetGmaxFullName}.`
      : ''
  };
}

// -----------------------------------------------------------------------------
// 4. EVOLUTION PATH ANALYSIS (Deluge Viability + Ownership Smart Boost)
// -----------------------------------------------------------------------------
function analyzeEvolutionPath(pokemonName, userCollection) {
  const family = findFamily(pokemonName);
  const baseName = pokemonName ? getBaseSpecies(pokemonName) : 'Unknown';
  const cleanNoVar = cleanSpeciesKey(pokemonName);

  const VARIANT_PREFIX_REGEX = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i;
  let variant = null;
  const vMatch = pokemonName ? String(pokemonName).match(VARIANT_PREFIX_REGEX) : null;
  if (vMatch) {
    variant = (vMatch[1].toLowerCase() === 'ghost') ? 'Ghostly' : (vMatch[1].charAt(0).toUpperCase() + vMatch[1].slice(1).toLowerCase());
  }

  const gmaxPrereq = checkGmaxPrerequisite(pokemonName, userCollection, variant);

  const isTerminalForm = Boolean(
    /\b(?:Mega|Primal)\s+/i.test(cleanNoVar) ||
    /\bG-Max\b/i.test(cleanNoVar) ||
    /\bEternamax\b/i.test(cleanNoVar)
  );
  const isPreStage = Boolean(
    family && (
      (family.base && (family.base.toLowerCase() === cleanNoVar || family.base.toLowerCase() === baseName.toLowerCase())) ||
      (Array.isArray(family.stages) && family.stages.some(s => s.toLowerCase() === cleanNoVar || s.toLowerCase() === baseName.toLowerCase()))
    )
  );
  const isAlreadyFinalBranch = Boolean(
    !isPreStage &&
    family &&
    Array.isArray(family.branches) &&
    family.branches.some(b => b.name.toLowerCase() === cleanNoVar || b.name.toLowerCase() === baseName.toLowerCase())
  );

  const isRegional = /\b(?:alolan|galarian|hisuian|paldean)\b/i.test(cleanNoVar);
  const directTransitions = isTerminalForm
    ? []
    : ((isRegional ? STAGE_TRANSITIONS[cleanNoVar] : (STAGE_TRANSITIONS[cleanNoVar] || STAGE_TRANSITIONS[baseName.toLowerCase()])) || [])
        .filter(t => !/\bg-?max\b/i.test(t.name));
  const directSet = new Set(directTransitions.map(t => t.name.toLowerCase()));

  let rawBranches = (isTerminalForm || isAlreadyFinalBranch)
    ? []
    : (family && Array.isArray(family.branches) ? family.branches.slice() : []);
  if (cleanNoVar && rawBranches.length > 0) {
    const earlierSet = new Set([cleanNoVar]);
    if (family && Array.isArray(family.stages)) {
      const sIdx = family.stages.findIndex(s => s.toLowerCase() === cleanNoVar);
      if (sIdx !== -1) {
        for (let i = 0; i <= sIdx; i++) earlierSet.add(family.stages[i].toLowerCase());
      }
    }
    rawBranches = rawBranches.filter(b => !earlierSet.has(b.name.toLowerCase()) && !/\bg-?max\b/i.test(b.name));
  }
  if (!isTerminalForm && (rawBranches.length === 0 || !EVOLUTION_FAMILIES[cleanNoVar])) {
    for (const tr of directTransitions) {
      if (tr.name.toLowerCase() !== cleanNoVar && tr.name.toLowerCase() !== baseName.toLowerCase() && !/\bg-?max\b/i.test(tr.name) && !rawBranches.some(b => b.name.toLowerCase() === tr.name.toLowerCase())) {
        rawBranches.push({
          name: tr.name,
          minLevel: tr.minLevel || 20,
          types: tr.types || resolvePokemonTypes(tr.name),
          bst: tr.bst || 500,
          gmax: Boolean(tr.gmax),
          mega: Boolean(tr.mega),
          role: tr.role || 'Evolution Stage',
          keyMoves: tr.keyMoves || []
        });
      }
    }
  }

  if (!family || rawBranches.length === 0) {
    // Pokemon has no direct evolutions (standalone or G-Max-Challenge-only final stage)
    const fullBaseName = (variant && variant !== 'Normal' && !baseName.toLowerCase().startsWith(variant.toLowerCase() + ' '))
      ? `${variant} ${baseName}`
      : baseName;
    const ownership = checkEvolutionOwnership(fullBaseName, userCollection, variant);
    const requiresGmaxChallenge = Boolean(gmaxPrereq && gmaxPrereq.hasGmaxForm && !gmaxPrereq.isPreEvolution);
    return {
      status: requiresGmaxChallenge ? 'GMAX_CHALLENGE_ONLY' : 'SINGLE_STAGE',
      pokemon: fullBaseName,
      family: null,
      branches: [],
      bestBranch: null,
      isBlockedForGmax: Boolean(gmaxPrereq && gmaxPrereq.isBlockedForGmax),
      gmaxTarget: (gmaxPrereq && gmaxPrereq.gmaxTarget) || null,
      requiresGmaxChallenge: requiresGmaxChallenge,
      ownedBranchesCount: ownership.isOwned ? 1 : 0,
      totalBranchesCount: 1,
      recommendationReason: requiresGmaxChallenge
        ? `${fullBaseName} requires G-Max Challenge for ${(gmaxPrereq && gmaxPrereq.gmaxTarget) || 'G-Max Form'} (not directly evolvable).`
        : `${fullBaseName} does not have further branching evolutionary paths in standard DelugeRPG.`
    };
  }

  const branches = rawBranches.map(branch => {
    const fullBranchName = (variant && variant !== 'Normal' && !branch.name.toLowerCase().startsWith(variant.toLowerCase() + ' '))
      ? `${variant} ${branch.name}`
      : branch.name;
    const ownership = checkEvolutionOwnership(fullBranchName, userCollection, variant);
    const isBranchMega = branch.mega && /\b[XY]\b/i.test(branch.name);
    const isDuplicate = isBranchMega
      ? Boolean(ownership.hasExactOwned)
      : (branch.mega
          ? Boolean(ownership.hasMegaOwned || ownership.hasExactOwned)
          : (branch.gmax
              ? Boolean(ownership.hasGmaxOwned || ownership.hasExactOwned)
              : Boolean(ownership.hasExactOwned)));
    const isImmediateStage = directSet.has(branch.name.toLowerCase());
    const bTypes = branch.types || resolvePokemonTypes(branch.name);
    const defProfile = teamEngine.getDefensiveProfile(bTypes);

    // Deluge Combat Viability Scoring:
    // Base Stat Total
    let combatScore = branch.bst || 500;
    // G-Max capability bonus
    if (branch.gmax) combatScore += 80;
    // Mega capability bonus
    if (branch.mega) combatScore += 100;
    // Defense rating (penalize quad weaknesses, reward resistances)
    combatScore -= (defProfile.quadWeaknesses.length * 50);
    combatScore += (defProfile.resists.length * 10);
    combatScore += (defProfile.immunities.length * 20);

    // Ownership Prioritization & Hardening:
    // Give unowned branches a huge +500 boost so user expands their Pokedex!
    // Penalize heavily if the user already owns the Mega Evolution, G-Max, or species
    let priorityScore = combatScore;
    if (!ownership.isOwned) {
      priorityScore += 500;
    } else if (ownership.hasMegaOwned || ownership.hasGmaxOwned) {
      priorityScore -= 2000; // Never recommend duplicating a species whose Mega or G-Max is owned
    } else {
      priorityScore -= 1000; // Avoid duplicate species
    }

    // G-Max Precedence Rule: If the base Pokemon must be held for G-Max Challenge, penalize evolving into non-GMax
    if (gmaxPrereq.isBlockedForGmax && !branch.gmax) {
      priorityScore -= 5000;
    }

    return {
      name: branch.name,
      fullName: fullBranchName,
      types: bTypes,
      bst: branch.bst || 500,
      minLevel: branch.minLevel || (branch.mega ? 100 : 1),
      gmax: Boolean(branch.gmax),
      mega: Boolean(branch.mega),
      role: branch.role,
      keyMoves: branch.keyMoves || [],
      isDuplicate,
      isImmediateStage,
      ownership,
      combatScore,
      priorityScore
    };
  });

  // Sort by priorityScore descending
  branches.sort((a, b) => b.priorityScore - a.priorityScore);

  const bestBranch = branches[0];
  const ownedBranchesCount = branches.filter(b => b.ownership.isOwned).length;
  const totalBranchesCount = branches.length;

  let recommendationReason = '';
  if (gmaxPrereq.isBlockedForGmax) {
    recommendationReason = gmaxPrereq.blockReason;
  } else if (ownedBranchesCount === 0) {
    recommendationReason = `None owned yet. ${bestBranch.name} is the highest-value combat choice (${bestBranch.types.join('/')}, BST ${bestBranch.bst}${bestBranch.gmax ? ', G-Max Capable' : ''}${bestBranch.mega ? ', Mega Capable' : ''}).`;
  } else if (ownedBranchesCount === totalBranchesCount) {
    const pinnacleBranch = branches.find(b => b.ownership && (b.ownership.hasMegaOwned || b.ownership.hasGmaxOwned));
    if (pinnacleBranch) {
      const ownedPinnacle = pinnacleBranch.ownership.ownedMega || pinnacleBranch.ownership.ownedGmax;
      recommendationReason = `STOP: You already own all evolution forms (including ${ownedPinnacle ? ownedPinnacle.name : pinnacleBranch.name} Lv ${ownedPinnacle ? ownedPinnacle.level : 100})! Evolving will create a duplicate.`;
    } else {
      recommendationReason = `You already own all ${totalBranchesCount} evolution branches! For maximum combat output, prioritize ${bestBranch.name} (BST ${bestBranch.bst}).`;
    }
  } else if (!bestBranch.ownership.isOwned) {
    const ownedNames = branches.filter(b => b.ownership.isOwned).map(b => b.name).join(', ');
    recommendationReason = `You already own ${ownedNames}. Evolve into ${bestBranch.name} to fill your Pokedex with top-tier ${bestBranch.types.join('/')} STAB!`;
  } else {
    recommendationReason = `Recommended: ${bestBranch.name} based on Deluge combat viability.`;
  }

  return {
    status: gmaxPrereq.isBlockedForGmax ? 'BLOCKED_FOR_GMAX' : 'BRANCHING_FOUND',
    pokemon: baseName,
    family: family.base,
    branches,
    bestBranch,
    isBlockedForGmax: gmaxPrereq.isBlockedForGmax,
    gmaxTarget: gmaxPrereq.gmaxTarget,
    blockReason: gmaxPrereq.blockReason,
    ownedBranchesCount,
    totalBranchesCount,
    recommendationReason
  };
}

// -----------------------------------------------------------------------------
// 5. ATTACK MOVES ADVISOR (STAB, Coverage, Wallbreaker, Critique)
// -----------------------------------------------------------------------------
const CANONICAL_SPECIES_MOVES = {
  ogerpon: ['Ivy Cudgel', 'Wood Hammer', 'Superpower', 'Play Rough'],
  'brute bonnet': ['Seed Bomb', 'Sucker Punch', 'Close Combat', 'Leaf Storm'],
  victini: ['V-create', 'Fusion Flare', 'Zen Headbutt', 'Bolt Strike'],
  moltres: ['V-create', 'Dragon Ascent', 'Flamethrower', 'Earthquake'],
  'galarian moltres': ['Fiery Wrath', 'Dragon Ascent', 'Dark Pulse', 'Hurricane'],
  zapdos: ['Thunderbolt', 'Drill Peck', 'Heat Wave', 'Volt Switch'],
  'galarian zapdos': ['Thunderous Kick', 'Close Combat', 'Brave Bird', 'Stomp'],
  articuno: ['Ice Beam', 'Air Slash', 'Freeze-Dry', 'Blizzard'],
  'galarian articuno': ['Freezing Glare', 'Hurricane', 'Psychic', 'Shadow Ball'],
  comfey: ['Draining Kiss', 'Petal Blizzard', 'Energy Ball', 'Dazzling Gleam'],
  xurkitree: ['Thunderbolt', 'Energy Ball', 'Dazzling Gleam', 'Signal Beam'],
  zarude: ['Power Whip', 'Darkest Lariat', 'Close Combat', 'Hammer Arm'],
  'wo-chien': ['Leaf Storm', 'Dark Pulse', 'Power Whip', 'Foul Play'],
  'raging bolt': ['Thunderclap', 'Dragon Pulse', 'Thunderbolt', 'Weather Ball'],
  'walking wake': ['Hydro Steam', 'Dragon Pulse', 'Flamethrower', 'Hydro Pump'],
  'iron thorns': ['Stone Edge', 'Wild Charge', 'Earthquake', 'Ice Punch'],
  'iron bundle': ['Freeze-Dry', 'Hydro Pump', 'Ice Beam', 'Flip Turn'],
  'iron valiant': ['Close Combat', 'Moonblast', 'Spirit Break', 'Psycho Cut'],
  'roaring moon': ['Crunch', 'Dragon Claw', 'Earthquake', 'Iron Head'],
  'flutter mane': ['Moonblast', 'Shadow Ball', 'Mystical Fire', 'Power Gem'],
  'great tusk': ['Headlong Rush', 'Close Combat', 'Earthquake', 'Ice Spinner'],
  'ting-lu': ['Earthquake', 'Payback', 'Stone Edge', 'Heavy Slam'],
  'chien-pao': ['Icicle Crash', 'Crunch', 'Sacred Sword', 'Sucker Punch'],
  'chi-yu': ['Flamethrower', 'Dark Pulse', 'Overheat', 'Psychic'],
  koraidon: ['Collision Course', 'Flare Blitz', 'Dragon Claw', 'Drain Punch'],
  miraidon: ['Electro Drift', 'Dragon Pulse', 'Overheat', 'Dazzling Gleam'],
  zacian: ['Behemoth Blade', 'Play Rough', 'Close Combat', 'Wild Charge'],
  zamazenta: ['Behemoth Bash', 'Close Combat', 'Iron Head', 'Crunch'],
  eternatus: ['Dynamax Cannon', 'Sludge Wave', 'Flamethrower', 'Flash Cannon'],
  urshifu: ['Wicked Blow', 'Close Combat', 'Surging Strikes', 'Iron Head'],
  calyrex: ['Glacial Lance', 'Astral Barrage', 'Psychic', 'High Horsepower'],
  mewtwo: ['Psystrike', 'Aura Sphere', 'Shadow Ball', 'Ice Beam'],
  mew: ['Psychic', 'Aura Sphere', 'Shadow Ball', 'Thunderbolt'],
  lugia: ['Aeroblast', 'Psychic', 'Hydro Pump', 'Ice Beam'],
  'ho-oh': ['Sacred Fire', 'Brave Bird', 'Earthquake', 'Flare Blitz'],
  kyogre: ['Origin Pulse', 'Water Spout', 'Ice Beam', 'Thunder'],
  groudon: ['Precipice Blades', 'Fire Punch', 'Earthquake', 'Stone Edge'],
  rayquaza: ['Dragon Ascent', 'Extreme Speed', 'Earthquake', 'V-create'],
  dialga: ['Dragon Energy', 'Doom Desire', 'Dragon Pulse', 'Earth Power'],
  palkia: ['Spacial Rend', 'Hydro Pump', 'Dragon Pulse', 'Aura Sphere'],
  giratina: ['Astral Barrage', 'Dragon Energy', 'Earthquake', 'Aura Sphere'],
  arceus: ['Judgment', 'Extreme Speed', 'Earthquake', 'Shadow Ball'],
  reshiram: ['Blue Flare', 'Fusion Flare', 'Dragon Pulse', 'Earth Power'],
  zekrom: ['Bolt Strike', 'Fusion Bolt', 'Dragon Energy', 'Dragon Claw'],
  kyurem: ['Ice Beam', 'Dragon Pulse', 'Earth Power', 'Freeze-Dry'],
  xerneas: ['Light of Ruin', 'Moonblast', 'Thunderbolt', 'Psychic'],
  yveltal: ['Oblivion Wing', 'Dark Pulse', 'Sucker Punch', 'Heat Wave'],
  zygarde: ['Thousand Arrows', 'Core Enforcer', 'Earthquake', 'Dragon Energy'],
  solgaleo: ['Sunsteel Strike', 'Zen Headbutt', 'Earthquake', 'Flare Blitz'],
  lunala: ['Moongeist Beam', 'Psychic', 'Ice Beam', 'Aura Sphere'],
  necrozma: ['Psycho Boost', 'Photon Geyser', 'Earth Power', 'Dark Pulse'],
  nihilego: ['Sludge Wave', 'Power Gem', 'Thunderbolt', 'Dazzling Gleam'],
  buzzwole: ['Close Combat', 'Leech Life', 'Ice Punch', 'Earthquake'],
  pheromosa: ['High Jump Kick', 'Bug Buzz', 'Ice Beam', 'U-turn'],
  kartana: ['Leaf Blade', 'Sacred Sword', 'Smart Strike', 'Night Slash'],
  celesteela: ['Heavy Slam', 'Flamethrower', 'Air Slash', 'Giga Drain'],
  blacephalon: ['Mind Blown', 'Shadow Ball', 'Fire Blast', 'Dark Pulse'],
  stakataka: ['Doom Desire', 'Stone Edge', 'Earthquake', 'Superpower'],
  darkrai: ['Dark Pulse', 'Dream Eater', 'Ice Beam', 'Sludge Bomb'],
  deoxys: ['Psycho Boost', 'Superpower', 'Shadow Ball', 'Thunderbolt'],
  genesect: ['Techno Blast', 'Bug Buzz', 'Iron Head', 'Flamethrower'],
  marshadow: ['Spectral Thief', 'Close Combat', 'Shadow Sneak', 'Ice Punch'],
  zeraora: ['Plasma Fists', 'Close Combat', 'Knock Off', 'Fire Punch'],
  snorlax: ['Body Slam', 'Earthquake', 'Heavy Slam', 'Crunch'],
  dragonite: ['Dragon Energy', 'Dragon Claw', 'Extreme Speed', 'Earthquake'],
  tyranitar: ['Stone Edge', 'Crunch', 'Earthquake', 'Fire Punch'],
  metagross: ['Meteor Mash', 'Zen Headbutt', 'Earthquake', 'Bullet Punch'],
  salamence: ['Dragon Claw', 'Fly', 'Earthquake', 'Fire Blast'],
  garchomp: ['Earthquake', 'Dragon Claw', 'Stone Edge', 'Fire Fang'],
  lucario: ['Close Combat', 'Aura Sphere', 'Flash Cannon', 'Extreme Speed'],
  greninja: ['Hydro Pump', 'Dark Pulse', 'Ice Beam', 'Water Shuriken'],
  cinderace: ['Pyro Ball', 'High Jump Kick', 'Gunk Shot', 'Iron Head'],
  rillaboom: ['Drum Beating', 'Wood Hammer', 'High Horsepower', 'Knock Off'],
  inteleon: ['Snipe Shot', 'Hydro Pump', 'Ice Beam', 'Dark Pulse'],
  decidueye: ['Spirit Shackle', 'Leaf Blade', 'Brave Bird', 'Sucker Punch'],
  dragapult: ['Dragon Darts', 'Shadow Ball', 'Flamethrower', 'Thunderbolt'],
  baxcalibur: ['Glaive Rush', 'Icicle Crash', 'Earthquake', 'Dragon Claw'],
  volcarona: ['Bug Buzz', 'Fiery Dance', 'Giga Drain', 'Psychic'],
  hydreigon: ['Draco Meteor', 'Dark Pulse', 'Flash Cannon', 'Fire Blast'],
  blissey: ['Boomburst', 'Hyper Voice', 'Shadow Ball', 'Ice Beam'],
  corviknight: ['Brave Bird', 'Iron Head', 'Body Press', 'U-turn'],
  toxapex: ['Sludge Bomb', 'Scald', 'Venoshock', 'Hydro Pump'],
  gliscor: ['Earthquake', 'Dragon Ascent', 'Ice Fang', 'Knock Off'],
  ferrothorn: ['Power Whip', 'Doom Desire', 'Body Press', 'Iron Head'],
  heatran: ['Magma Storm', 'Flash Cannon', 'Earth Power', 'Eruption'],
  landorus: ['Earthquake', 'Headlong Rush', 'Stone Edge', 'Superpower'],
  tornadus: ['Bleakwind Storm', 'Hurricane', 'Heat Wave', 'Sludge Wave'],
  thundurus: ['Wildbolt Storm', 'Thunderbolt', 'Sludge Wave', 'Psychic'],
  enamorus: ['Springtide Storm', 'Moonblast', 'Earth Power', 'Mystical Fire']
};

const Z_MOVE_SET = new Set();
if (skillsMap) {
  for (const [skKey, skVal] of Object.entries(skillsMap)) {
    const rawKey = String(skKey || '');
    const rawName = String((skVal && skVal.name) || '');
    if (rawKey.startsWith('*') || rawName.startsWith('*')) {
      const cleanK = rawKey.replace(/^\*+/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanN = rawName.replace(/^\*+/, '').toLowerCase().trim();
      if (cleanK) Z_MOVE_SET.add(cleanK);
      if (cleanN) Z_MOVE_SET.add(cleanN);
    }
  }
}

function isZMoveName(moveName) {
  if (!moveName) return false;
  const raw = String(moveName).trim();
  if (!raw) return false;
  if (raw.startsWith('*') || /\u26a1|\[\s*z\s*-?\s*move\s*\]/i.test(raw)) return true;
  const lower = raw.replace(/^\*+/, '').toLowerCase().trim();
  const compact = lower.replace(/[^a-z0-9]/g, '');
  return Z_MOVE_SET.has(lower) || Z_MOVE_SET.has(compact);
}

function isFlawlessMove(m) {
  if (!m || isZMoveName(m)) return false;
  const rm = (teamEngine && typeof teamEngine.resolveMove === 'function')
    ? teamEngine.resolveMove(m)
    : null;
  if (!rm || rm.power <= 0) return false;
  if (rm.isStatus || rm.isRecharge || rm.isCharge || rm.isLocking || rm.isOhko || rm.isSuicide || rm.isFixedDamage) {
    return false;
  }
  if (rm.accuracy && rm.accuracy < 80) return false;
  return true;
}

const _variantBestTypeMoveCache = new Map();
const _optimalMovesTemplateCache = new Map();

function scoreMoveForVariantRaw(moveName, variantLower, isInverse) {
  if (!moveName || !isFlawlessMove(moveName)) return -1;
  const rm = teamEngine.resolveMove(moveName);
  if (!rm || rm.power <= 0) return -1;
  const acc = rm.accuracy || 100;
  const prioBonus = rm.isPriority ? 2 : 0;
  if (variantLower === 'dark' || variantLower === 'shadow') {
    const accFactor = acc >= 95 ? 1.02 : Math.pow(acc / 100, 0.25);
    return (rm.power * accFactor) + prioBonus;
  }
  if (variantLower === 'ghostly' || variantLower === 'chrome') {
    const accFactor = acc >= 95 ? 1.12 : Math.pow(acc / 100, 2.2);
    return (rm.power * accFactor) + prioBonus;
  }
  if (variantLower === 'shiny' || variantLower === 'metallic' || variantLower === 'mirage' || isInverse) {
    const accFactor = acc >= 95 ? 1.06 : Math.pow(acc / 100, 1.8);
    return (rm.power * accFactor) + prioBonus;
  }
  const accFactor = acc >= 95 ? 1.03 : Math.pow(acc / 100, 1.3);
  return (rm.power * accFactor) + prioBonus;
}

function getCachedBestVariantTypeMove(variantLower, isInverse, moveType) {
  const key = `${variantLower}|${isInverse ? '1' : '0'}|${moveType}`;
  if (_variantBestTypeMoveCache.has(key)) return _variantBestTypeMoveCache.get(key);
  let best = null;
  const pool = TOP_STAB_MOVES[moveType] || [];
  for (let i = 0; i < pool.length; i++) {
    const cand = pool[i];
    const s = scoreMoveForVariantRaw(cand, variantLower, isInverse);
    if (s > 0 && (!best || s > best.score)) {
      best = { name: cand, score: s };
    }
  }
  _variantBestTypeMoveCache.set(key, best);
  return best;
}

function recommendOptimalMoves(pokemonOrName, currentMoves = [], collection = [], options = {}) {
  let name = '';
  let existingMoves = [];
  let explicitVariant = (options && typeof options.variant === 'string') ? options.variant.trim() : '';

  if (typeof pokemonOrName === 'string') {
    name = pokemonOrName;
    existingMoves = currentMoves || [];
  } else if (pokemonOrName && typeof pokemonOrName === 'object') {
    name = pokemonOrName.name || pokemonOrName.fullName || 'Pokemon';
    existingMoves = pokemonOrName.moves || currentMoves || [];
    if (!explicitVariant && pokemonOrName.variant) {
      explicitVariant = String(pokemonOrName.variant).trim();
    }
  }

  const VARIANT_PREFIX_REGEX = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i;
  let variant = 'Normal';
  if (explicitVariant && explicitVariant.toLowerCase() !== 'normal') {
    variant = (explicitVariant.toLowerCase() === 'ghost')
      ? 'Ghostly'
      : (explicitVariant.charAt(0).toUpperCase() + explicitVariant.slice(1).toLowerCase());
  } else {
    const vMatch = String(name || '').match(VARIANT_PREFIX_REGEX);
    if (vMatch) {
      variant = (vMatch[1].toLowerCase() === 'ghost')
        ? 'Ghostly'
        : (vMatch[1].charAt(0).toUpperCase() + vMatch[1].slice(1).toLowerCase());
    }
  }
  const variantLower = variant.toLowerCase();
  const isInverse = Boolean(
    teamEngine && typeof teamEngine.isNegativePokemon === 'function' &&
    (teamEngine.isNegativePokemon(variant) || teamEngine.isNegativePokemon(name))
  );

  const types = resolvePokemonTypes(pokemonOrName, collection);
  const defProfile = teamEngine.getDefensiveProfile(types, isInverse);
  const primaryType = types[0] || 'Normal';
  const secondaryType = (types[1] && types[1] !== primaryType) ? types[1] : null;
  const stabTypes = secondaryType ? [primaryType, secondaryType] : [primaryType];

  // 1. Check if species has canonical keyMoves in CANONICAL_SPECIES_MOVES, STAGE_TRANSITIONS, or EVOLUTION_FAMILIES
  const cleanSpName = String(name || '').replace(/^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|retro|chrome|negative)\s+/i, '').toLowerCase().trim();
  const baseSp = (teamEngine && typeof teamEngine.getBaseSpecies === 'function')
    ? teamEngine.getBaseSpecies(name).toLowerCase()
    : cleanSpName;

  let canonicalKeyMoves = null;
  const isMegaPoke = /\bmega\b/i.test(name) || (teamEngine && teamEngine.isActualMegaEvolution && teamEngine.isActualMegaEvolution(name));

  if (!isMegaPoke && CANONICAL_SPECIES_MOVES[cleanSpName]) {
    canonicalKeyMoves = CANONICAL_SPECIES_MOVES[cleanSpName];
  } else if (!isMegaPoke && CANONICAL_SPECIES_MOVES[baseSp]) {
    canonicalKeyMoves = CANONICAL_SPECIES_MOVES[baseSp];
  }

  if (!canonicalKeyMoves) {
    const transitions = STAGE_TRANSITIONS[cleanSpName] || STAGE_TRANSITIONS[baseSp];
    if (transitions && transitions.length > 0) {
      if (isMegaPoke) {
        const megaTr = transitions.find(t => {
          if (!t || !t.mega || !t.keyMoves) return false;
          const tn = cleanNameWithoutVariant(t.name);
          return tn === cleanSpName || tn === baseSp;
        });
        if (megaTr) canonicalKeyMoves = megaTr.keyMoves;
      }
      if (!canonicalKeyMoves && !isMegaPoke && transitions[0].keyMoves) {
        canonicalKeyMoves = transitions[0].keyMoves;
      }
    }
  }

  if (!canonicalKeyMoves) {
    for (const k of Object.keys(STAGE_TRANSITIONS)) {
      const trList = STAGE_TRANSITIONS[k];
      const matchTr = trList.find(t => {
        if (!t || !t.keyMoves) return false;
        const tn = cleanNameWithoutVariant(t.name);
        return tn === cleanSpName || tn === baseSp;
      });
      if (matchTr && matchTr.keyMoves) {
        canonicalKeyMoves = matchTr.keyMoves;
        break;
      }
    }
  }

  if (!canonicalKeyMoves) {
    for (const k of Object.keys(EVOLUTION_FAMILIES)) {
      const fam = EVOLUTION_FAMILIES[k];
      const matchBr = fam.branches && fam.branches.find(b => {
        if (!b || !b.keyMoves) return false;
        const bn = cleanNameWithoutVariant(b.name);
        return bn === cleanSpName || bn === baseSp;
      });
      if (matchBr && matchBr.keyMoves) {
        canonicalKeyMoves = matchBr.keyMoves;
        break;
      }
    }
  }

  // -----------------------------------------------------------------------------
  // SERVER-WIDE OPTIMAL DELUGE MOVESET RECOMMENDATION (REGARDLESS OF POKEDOLLAR COST)
  // -----------------------------------------------------------------------------
  // Variant-aware + Type-aware (Singular or Dual-Type + Inverse for Negative class):
  //   - Dual-Type:     Primary STAB + Secondary STAB + Anti-Weakness + Wallbreaker
  //   - Singular Type: Primary STAB + Anti-Weakness + Resistor Breaker + Wallbreaker
  // Strictly 4 distinct move types with peak attack power (price disregarded).

  const availMovesList = (options && Array.isArray(options.availableMoves)) ? options.availableMoves : [];
  let availMap = null;
  if (availMovesList.length > 0) {
    availMap = new Map();
    for (const am of availMovesList) {
      const rawAm = (typeof am === 'string' ? am : (am && am.name ? am.name : '')).trim();
      if (!rawAm || isZMoveName(rawAm)) continue;
      const key = rawAm.toLowerCase();
      if (!availMap.has(key)) availMap.set(key, rawAm);
    }
    if (availMap.size === 0) availMap = null;
  }

  const isMoveAvailable = (moveName) => {
    if (!availMap) return true;
    return availMap.has(String(moveName || '').toLowerCase().trim());
  };

  const resolveAvailableCanonicalName = (moveName) => {
    if (!availMap) return moveName;
    return availMap.get(String(moveName || '').toLowerCase().trim()) || moveName;
  };

  const scoreMoveForVariant = (moveName) => {
    if (!moveName || !isMoveAvailable(moveName)) return -1;
    return scoreMoveForVariantRaw(moveName, variantLower, isInverse);
  };

  const nonFlawedEquipped = (existingMoves || []).map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : '')).trim()).filter(m => {
    if (!m || !isFlawlessMove(m)) return false;
    const rm = teamEngine.resolveMove(m);
    return rm && rm.power >= 85;
  });

  const canon = (canonicalKeyMoves || []).filter(m => {
    if (!m || !isFlawlessMove(m)) return false;
    const rm = teamEngine.resolveMove(m);
    return rm && rm.power >= 90;
  });

  // Fast memoized path: when unrestricted (box list / species strategy) and no canonical/equipped move beats standard pools
  const templateKey = `${variantLower}|${primaryType}|${secondaryType || ''}|${isInverse ? '1' : '0'}`;
  let hasCustomStrongerOverride = false;
  if (!availMap && (canon.length > 0 || nonFlawedEquipped.length > 0)) {
    const extraMoves = canon.concat(nonFlawedEquipped);
    for (let i = 0; i < extraMoves.length; i++) {
      const em = extraMoves[i];
      const rm = teamEngine.resolveMove(em);
      if (!rm || !rm.type) continue;
      const stdBest = getCachedBestVariantTypeMove(variantLower, isInverse, rm.type);
      const emScore = scoreMoveForVariantRaw(em, variantLower, isInverse);
      if (!stdBest || emScore > stdBest.score) {
        hasCustomStrongerOverride = true;
        break;
      }
    }
  }

  let optimalMoves = null;
  if (!availMap && !hasCustomStrongerOverride && _optimalMovesTemplateCache.has(templateKey)) {
    optimalMoves = _optimalMovesTemplateCache.get(templateKey).map(m => Object.assign({}, m));
  }

  if (!optimalMoves) {
    const availMovesByType = new Map();
    if (availMap) {
      for (const amName of availMap.values()) {
        if (!isFlawlessMove(amName)) continue;
        const rm = teamEngine.resolveMove(amName);
        if (!rm || !rm.type || rm.power < 60) continue;
        if (!availMovesByType.has(rm.type)) availMovesByType.set(rm.type, []);
        availMovesByType.get(rm.type).push(amName);
      }
    }

    const pickBestMoveForType = (moveType, usedNames = new Set()) => {
      if (!availMap && !hasCustomStrongerOverride) {
        const cachedBest = getCachedBestVariantTypeMove(variantLower, isInverse, moveType);
        if (cachedBest && !usedNames.has(cachedBest.name.toLowerCase())) {
          return cachedBest.name;
        }
      }
      const pool = [];
      const seen = new Set();
      const addCandidate = (m) => {
        if (!m) return;
        const k = String(m).toLowerCase().trim();
        if (!k || seen.has(k) || usedNames.has(k)) return;
        seen.add(k);
        if (!isFlawlessMove(m) || !isMoveAvailable(m)) return;
        const rm = teamEngine.resolveMove(m);
        if (rm && rm.type === moveType) {
          pool.push(resolveAvailableCanonicalName(m));
        }
      };
      (TOP_STAB_MOVES[moveType] || []).forEach(addCandidate);
      canon.forEach(addCandidate);
      nonFlawedEquipped.forEach(addCandidate);
      if (availMovesByType.has(moveType)) {
        availMovesByType.get(moveType).forEach(addCandidate);
      }
      pool.sort((a, b) => scoreMoveForVariant(b) - scoreMoveForVariant(a));
      if (pool.length > 0) return pool[0];
      const fallbackList = TOP_STAB_MOVES[moveType] || ['Boomburst'];
      return fallbackList.find(m => !usedNames.has(m.toLowerCase())) || fallbackList[0];
    };

    const ALL_TYPES = Object.keys(WEAKNESS_COVERAGE_MAP);
    const quadWeakSet = new Set(defProfile.quadWeaknesses || []);
    const weaknesses = Array.from(new Set([
      ...(defProfile.quadWeaknesses || []),
      ...(defProfile.weaknesses || [])
    ]));

    // Identify defending types where EVERY STAB fails to reach neutral damage under the Pokemon's rules (normal or Inverse)
    const stabResistedTargets = ALL_TYPES.filter(defType =>
      stabTypes.every(stabType => teamEngine.getTypeMultiplier(stabType, [defType], isInverse) < 1.0)
    );

    const pickBestCoverageType = (priorityTargets, coveredAtkTypes, excludedAtkTypes, usedNames) => {
      const alreadyCoveredDef = new Set();
      for (const defType of ALL_TYPES) {
        if (coveredAtkTypes.some(atkType => teamEngine.getTypeMultiplier(atkType, [defType], isInverse) >= 2.0)) {
          alreadyCoveredDef.add(defType);
        }
      }

      let bestType = null;
      let bestTotalScore = -Infinity;

      for (const atkType of ALL_TYPES) {
        if (excludedAtkTypes.has(atkType)) continue;
        if (!TOP_STAB_MOVES[atkType] && !availMovesByType.has(atkType)) continue;
        const topMove = pickBestMoveForType(atkType, usedNames);
        const moveScore = scoreMoveForVariant(topMove);
        if (moveScore <= 0) continue;

        let priorityHits = 0;
        let priorityBonus = 0;
        for (const pTarget of priorityTargets) {
          const mult = teamEngine.getTypeMultiplier(atkType, [pTarget], isInverse);
          if (mult >= 2.0) {
            priorityHits++;
            priorityBonus += quadWeakSet.has(pTarget) ? 120 : 75;
          }
        }

        let newTypesCovered = 0;
        for (const defType of ALL_TYPES) {
          if (!alreadyCoveredDef.has(defType) && teamEngine.getTypeMultiplier(atkType, [defType], isInverse) >= 2.0) {
            newTypesCovered++;
          }
        }

        const missPriorityPenalty = (priorityTargets.length > 0 && priorityHits === 0) ? -45 : 0;
        const totalScore = priorityBonus + (newTypesCovered * 14) + (moveScore * 0.55) + missPriorityPenalty;
        if (totalScore > bestTotalScore) {
          bestTotalScore = totalScore;
          bestType = atkType;
        }
      }

      if (bestType) return bestType;
      return ALL_TYPES.find(t => !excludedAtkTypes.has(t)) || 'Fighting';
    };

    const usedNames = new Set();
    const excludedTypes = new Set(stabTypes);
    const coveredTypes = [...stabTypes];

    const move1Name = pickBestMoveForType(primaryType, usedNames);
    usedNames.add(move1Name.toLowerCase());

    let rawOptimalMoves;
    if (secondaryType) {
      // Dual-Type layout: Primary STAB + Secondary STAB + Anti-Weakness + Universal Wallbreaker
      const move2Name = pickBestMoveForType(secondaryType, usedNames);
      usedNames.add(move2Name.toLowerCase());

      const slot3Type = pickBestCoverageType(weaknesses, coveredTypes, excludedTypes, usedNames);
      const move3Name = pickBestMoveForType(slot3Type, usedNames);
      excludedTypes.add(slot3Type);
      coveredTypes.push(slot3Type);
      usedNames.add(move3Name.toLowerCase());

      const uncoveredWeaknesses = weaknesses.filter(w =>
        !coveredTypes.some(atk => teamEngine.getTypeMultiplier(atk, [w], isInverse) >= 2.0)
      );
      const slot4Targets = Array.from(new Set([...uncoveredWeaknesses, ...stabResistedTargets]));
      const slot4Type = pickBestCoverageType(slot4Targets, coveredTypes, excludedTypes, usedNames);
      const move4Name = pickBestMoveForType(slot4Type, usedNames);

      rawOptimalMoves = [
        { name: move1Name, role: 'Primary STAB' },
        { name: move2Name, role: 'Secondary STAB' },
        { name: move3Name, role: isInverse ? 'Inverse Anti-Weakness' : 'Anti-Weakness Coverage' },
        { name: move4Name, role: isInverse ? 'Inverse Wallbreaker' : 'Universal Wallbreaker' }
      ];
    } else {
      // Singular-Type layout: Primary STAB + Anti-Weakness + Resistor Breaker + Universal Wallbreaker (4 distinct types)
      const slot2Type = pickBestCoverageType(weaknesses, coveredTypes, excludedTypes, usedNames);
      const move2Name = pickBestMoveForType(slot2Type, usedNames);
      excludedTypes.add(slot2Type);
      coveredTypes.push(slot2Type);
      usedNames.add(move2Name.toLowerCase());

      const uncoveredResistors = stabResistedTargets.filter(r =>
        !coveredTypes.some(atk => teamEngine.getTypeMultiplier(atk, [r], isInverse) >= 2.0)
      );
      const slot3Targets = uncoveredResistors.length > 0 ? uncoveredResistors : stabResistedTargets;
      const slot3Type = pickBestCoverageType(slot3Targets, coveredTypes, excludedTypes, usedNames);
      const move3Name = pickBestMoveForType(slot3Type, usedNames);
      excludedTypes.add(slot3Type);
      coveredTypes.push(slot3Type);
      usedNames.add(move3Name.toLowerCase());

      const remainingWeaknesses = weaknesses.filter(w =>
        !coveredTypes.some(atk => teamEngine.getTypeMultiplier(atk, [w], isInverse) >= 2.0)
      );
      const slot4Type = pickBestCoverageType(remainingWeaknesses, coveredTypes, excludedTypes, usedNames);
      const move4Name = pickBestMoveForType(slot4Type, usedNames);

      rawOptimalMoves = [
        { name: move1Name, role: 'Primary STAB' },
        { name: move2Name, role: isInverse ? 'Inverse Anti-Weakness' : 'Anti-Weakness Coverage' },
        { name: move3Name, role: isInverse ? 'Inverse Breaker' : 'Resistor Breaker' },
        { name: move4Name, role: isInverse ? 'Inverse Wallbreaker' : 'Universal Wallbreaker' }
      ];
    }

    optimalMoves = rawOptimalMoves.map(m => {
      const rm = teamEngine.resolveMove(m.name);
      return {
        name: m.name,
        type: rm.type || 'Normal',
        power: rm.power || 90,
        category: rm.category || 'Special',
        role: m.role
      };
    });

    if (!availMap && !hasCustomStrongerOverride) {
      _optimalMovesTemplateCache.set(templateKey, optimalMoves.map(m => Object.assign({}, m)));
    }
  }

  // Critique current moves with intelligent unequipped move recommendations
  const moveCritique = [];
  if (Array.isArray(existingMoves) && existingMoves.length > 0) {
    const existingCleanNames = existingMoves.map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : '')).toLowerCase().trim());
    const unequippedOptimal = optimalMoves.filter(om => !existingCleanNames.includes(om.name.toLowerCase()));
    let unequippedIdx = 0;

    existingMoves.forEach((m, idx) => {
      const rm = teamEngine.resolveMove(m);
      const repMove = (unequippedIdx < unequippedOptimal.length)
        ? unequippedOptimal[unequippedIdx++]
        : optimalMoves[idx % optimalMoves.length];

      if (rm.isStatus || rm.power === 0) {
        moveCritique.push({
          slot: idx + 1,
          move: rm.name,
          flaw: 'Status Move (Deals 0 damage in Deluge RPG)',
          recommendation: `Replace with ${repMove.name}`
        });
      } else if (rm.isOhko) {
        moveCritique.push({
          slot: idx + 1,
          move: rm.name,
          flaw: '30% Accuracy OHKO (70% miss penalty & level check fail)',
          recommendation: `Replace with reliable ${repMove.name}`
        });
      } else if (rm.isRecharge) {
        moveCritique.push({
          slot: idx + 1,
          move: rm.name,
          flaw: 'Turn-Skip Recharge penalty (halves effective DPS)',
          recommendation: `Replace with consistent ${repMove.name}`
        });
      } else if (rm.isCharge) {
        moveCritique.push({
          slot: idx + 1,
          move: rm.name,
          flaw: '2-Turn Charge Move (wastes full preparation turn)',
          recommendation: `Replace with instant ${repMove.name}`
        });
      } else if (rm.isLocking) {
        moveCritique.push({
          slot: idx + 1,
          move: rm.name,
          flaw: 'Self-locking move (forces lock and confusion trap)',
          recommendation: `Replace with ${repMove.name}`
        });
      } else if (rm.isFixedDamage) {
        moveCritique.push({
          slot: idx + 1,
          move: rm.name,
          flaw: 'Fixed Damage (only deals fixed HP regardless of stats)',
          recommendation: `Replace with ${repMove.name}`
        });
      } else if (rm.accuracy && rm.accuracy <= 55 && !rm.isOhko) {
        moveCritique.push({
          slot: idx + 1,
          move: rm.name,
          flaw: `${rm.accuracy}% Low Accuracy (misses almost half the time)`,
          recommendation: `Replace with reliable ${repMove.name}`
        });
      }
    });
  }

  return {
    pokemon: name,
    variant,
    isInverse,
    types,
    optimalMoves,
    moveCritique,
    summary: `Optimal ${variant} (${types.join('/')}${isInverse ? ' Inverse' : ''}) moveset with peak damage and 4-type coverage.`
  };
}

function getMoveType(moveName) {
  const rm = teamEngine.resolveMove(moveName);
  return rm.type || 'Normal';
}

// -----------------------------------------------------------------------------
// 6. CLEAN ASCII HTML CARD RENDERERS (Strict Zero-Glow & Zero Clutter)
// -----------------------------------------------------------------------------

function formatEvolutionCard(analysis) {
  if (!analysis || analysis.status === 'SINGLE_STAGE') {
    return `<div style="padding: 6px 8px; background: #070e1a; border: 1px solid #1a283e; border-radius: 4px; font-size: 10px; color: #8eaad0; box-shadow: none !important;">
      <div style="font-weight: 700; color: #e0ecfa; margin-bottom: 2px;">${analysis ? analysis.pokemon : 'Species'} Evolution</div>
      <div>${analysis ? analysis.recommendationReason : 'No branching evolutions found.'}</div>
    </div>`;
  }

  const branchesHtml = analysis.branches.map(b => {
    const isOwned = b.ownership.isOwned;
    const badgeColor = isOwned ? '#8eaad0' : '#10b981';
    const badgeBorder = isOwned ? '#243856' : '#059669';
    const tag = isOwned ? b.ownership.summaryLabel : '[NOT OWNED - RECOMMENDED]';

    return `<div style="display: flex; justify-content: space-between; align-items: center; padding: 4px 6px; background: #0e1b30; border: 1px solid #1a283e; border-radius: 4px; margin-top: 3px; box-shadow: none !important;">
      <div style="display: flex; flex-direction: column;">
        <div style="font-weight: 700; color: #e0ecfa; font-size: 10.5px;">${b.name} <span style="font-size: 9px; color: #8eaad0;">(${b.types.join('/')})</span></div>
        <div style="font-size: 9px; color: #8eaad0;">BST ${b.bst} | ${b.role}${b.gmax ? ' | G-Max' : ''}${b.mega ? ' | Mega' : ''}</div>
      </div>
      <span style="font-size: 9px; font-weight: 700; color: ${badgeColor}; border: 1px solid ${badgeBorder}; border-radius: 3px; padding: 1px 4px; white-space: nowrap;">${tag}</span>
    </div>`;
  }).join('');

  return `<div style="padding: 6px 8px; background: #070e1a; border: 1px solid #1a283e; border-radius: 4px; font-size: 10px; box-shadow: none !important;">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
      <span style="font-weight: 700; color: #388bfd; text-transform: uppercase; font-size: 9.5px;">Evolution Advisor: ${analysis.pokemon}</span>
      <span style="font-size: 9px; color: #8eaad0; font-weight: 600;">Owned: ${analysis.ownedBranchesCount}/${analysis.totalBranchesCount}</span>
    </div>
    <div style="color: #e0ecfa; font-size: 10px; margin-bottom: 4px; line-height: 1.3;">${analysis.recommendationReason}</div>
    <div style="display: flex; flex-direction: column; gap: 2px;">
      ${branchesHtml}
    </div>
  </div>`;
}

function formatMovesetCard(analysis) {
  if (!analysis) return '';

  const movesHtml = analysis.optimalMoves.map((m, idx) => {
    return `<div style="display: flex; justify-content: space-between; align-items: center; padding: 3px 6px; background: #0e1b30; border: 1px solid #1a283e; border-radius: 4px; margin-top: 2px; box-shadow: none !important;">
      <div>
        <span style="font-weight: 700; color: #e0ecfa; font-size: 10px;">${idx + 1}. ${m.name}</span>
        <span style="font-size: 9px; color: #8eaad0;"> (${m.type}) [${m.power} Pwr]</span>
      </div>
      <span style="font-size: 8.5px; font-weight: 600; color: #388bfd; border: 1px solid #1a283e; border-radius: 3px; padding: 1px 4px;">${m.role}</span>
    </div>`;
  }).join('');

  let critiqueHtml = '';
  if (analysis.moveCritique && analysis.moveCritique.length > 0) {
    const list = analysis.moveCritique.map(c => {
      return `<div style="font-size: 9px; color: #ef4444; margin-top: 2px;">&#9888; Slot ${c.slot} (${c.move}): ${c.flaw} &rarr; ${c.recommendation}</div>`;
    }).join('');
    critiqueHtml = `<div style="margin-top: 4px; padding-top: 4px; border-top: 1px solid #1a283e;">
      <div style="font-size: 9px; font-weight: 700; color: #ef4444; text-transform: uppercase;">Move Flaws Detected:</div>
      ${list}
    </div>`;
  }

  return `<div style="padding: 6px 8px; background: #070e1a; border: 1px solid #1a283e; border-radius: 4px; font-size: 10px; box-shadow: none !important;">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
      <span style="font-weight: 700; color: #10b981; text-transform: uppercase; font-size: 9.5px;">Recommended Moveset: ${analysis.pokemon}</span>
      <span style="font-size: 9px; color: #8eaad0; font-weight: 600;">${analysis.types.join('/')}</span>
    </div>
    <div style="display: flex; flex-direction: column; gap: 2px;">
      ${movesHtml}
    </div>
    ${critiqueHtml}
  </div>`;
}

function evaluateEvolutionMoveSelection(pokemonOrName, availableMovesInput = [], collection = []) {
  const pName = typeof pokemonOrName === 'string' ? pokemonOrName : (pokemonOrName ? (pokemonOrName.name || pokemonOrName.fullName) : 'Pokemon');
  const types = resolvePokemonTypes(pokemonOrName || pName, collection);
  const defProfile = (teamEngine && typeof teamEngine.getDefensiveProfile === 'function')
    ? teamEngine.getDefensiveProfile(types)
    : { quadWeaknesses: [], weaknesses: [] };
  const topWeakness = (defProfile.quadWeaknesses && defProfile.quadWeaknesses[0]) || (defProfile.weaknesses && defProfile.weaknesses[0]);

  let currentMoves = [];
  let evolutionMoves = [];
  let allCandMoves = [];

  if (availableMovesInput && typeof availableMovesInput === 'object' && !Array.isArray(availableMovesInput)) {
    currentMoves = Array.isArray(availableMovesInput.currentMoves) ? availableMovesInput.currentMoves : [];
    evolutionMoves = Array.isArray(availableMovesInput.evolutionMoves) ? availableMovesInput.evolutionMoves : [];
    allCandMoves = [...currentMoves, ...evolutionMoves];
  } else if (Array.isArray(availableMovesInput)) {
    allCandMoves = availableMovesInput;
    if (availableMovesInput.length === 8) {
      currentMoves = availableMovesInput.slice(0, 4).map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : '')));
      evolutionMoves = availableMovesInput.slice(4, 8).map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : '')));
    } else {
      availableMovesInput.forEach(m => {
        const raw = typeof m === 'string' ? m : (m && m.name ? m.name : '');
        if (m && m.source === 'current') currentMoves.push(raw);
        else if (m && m.source === 'evolution') evolutionMoves.push(raw);
      });
    }
  }

  // Fallback: If evolutionMoves is empty, check STAGE_TRANSITIONS for keyMoves
  if (evolutionMoves.length === 0) {
    const baseSp = (teamEngine && typeof teamEngine.getBaseSpecies === 'function')
      ? teamEngine.getBaseSpecies(pName).toLowerCase()
      : pName.toLowerCase();
    const transitions = STAGE_TRANSITIONS[baseSp];
    if (transitions && transitions.length > 0 && transitions[0].keyMoves) {
      evolutionMoves = transitions[0].keyMoves;
    } else {
      for (const k of Object.keys(STAGE_TRANSITIONS)) {
        const tr = STAGE_TRANSITIONS[k].find(t => t.name.toLowerCase() === baseSp || t.name.toLowerCase() === pName.toLowerCase());
        if (tr && tr.keyMoves) {
          evolutionMoves = tr.keyMoves;
          break;
        }
      }
    }
    if (allCandMoves.length === 0) {
      allCandMoves = [...currentMoves, ...evolutionMoves];
    }
  }

  // Detect duplicate attack moves across Current Attacks and Evolution's Attacks (including intra-list duplicates)
  const currentClean = currentMoves.map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : '')).trim()).filter(Boolean);
  const evolutionClean = evolutionMoves.map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : '')).trim()).filter(Boolean);
  const allCleanChoices = [...currentClean, ...evolutionClean];
  const choiceCountMap = new Map();
  allCleanChoices.forEach(m => {
    const k = m.toLowerCase();
    choiceCountMap.set(k, (choiceCountMap.get(k) || 0) + 1);
  });
  const duplicateChoices = [];
  const duplicateSet = new Set();
  allCleanChoices.forEach(m => {
    const k = m.toLowerCase();
    if ((choiceCountMap.get(k) || 0) > 1 && !duplicateSet.has(k)) {
      duplicateChoices.push(m);
      duplicateSet.add(k);
    }
  });

  const moveList = [];
  const seen = new Set();
  allCandMoves.forEach(m => {
    const rawName = typeof m === 'string' ? m : (m ? m.name : '');
    const clean = (rawName || '').trim();
    if (!clean || seen.has(clean.toLowerCase())) return;
    seen.add(clean.toLowerCase());

    const resolved = (teamEngine && typeof teamEngine.resolveMove === 'function')
      ? teamEngine.resolveMove(clean)
      : null;

    const normId = clean.toLowerCase().replace(/[^a-z0-9]/g, '');
    const skill = skillsMap ? skillsMap[normId] : null;

    let power = resolved ? (resolved.power || 0) : (skill ? (skill.power || 0) : 0);
    let type = resolved ? (resolved.type || 'Normal') : (skill ? (skill.type || 'Normal') : 'Normal');
    let accuracy = resolved ? (resolved.accuracy || 100) : 100;
    const isStatus = resolved ? resolved.isStatus : (power === 0);
    const isOhko = resolved ? resolved.isOhko : Boolean(skill && skill.special && skill.special.mechanic === 'ohko');
    const isFixed = resolved ? resolved.isFixedDamage : Boolean(skill && skill.special && skill.special.mechanic === 'fixed_damage');
    const isSuicide = resolved ? resolved.isSuicide : /explosion|self\-destruct|misty explosion/i.test(clean);
    const isRecharge = resolved ? (resolved.isRecharge || resolved.isCharge) : /hyper beam|giga impact|blast burn|frenzy plant|hydro cannon|solar beam/i.test(clean);
    const isLocking = resolved ? resolved.isLocking : /outrage|thrash|petal dance/i.test(clean);

    if (!resolved && !skill) {
      if (/thrash/i.test(clean)) { power = 120; type = 'Normal'; }
      else if (/dark pulse/i.test(clean)) { power = 80; type = 'Dark'; }
      else if (/rock slide/i.test(clean)) { power = 75; type = 'Rock'; }
      else if (/bite/i.test(clean)) { power = 60; type = 'Dark'; }
      else if (/payback/i.test(clean)) { power = 50; type = 'Dark'; }
      else if (/solar beam/i.test(clean)) { power = 120; type = 'Grass'; }
      else if (/petal blizzard/i.test(clean)) { power = 90; type = 'Grass'; }
      else if (/giga drain/i.test(clean)) { power = 75; type = 'Grass'; }
      else if (/razor leaf/i.test(clean)) { power = 55; type = 'Grass'; }
      else if (/bullet seed/i.test(clean)) { power = 75; type = 'Grass'; }
      else if (/tackle|scratch|pound/i.test(clean)) { power = 40; type = 'Normal'; }
      else if (/sleep powder|stun spore|poison powder|protect|leer|growl/i.test(clean)) { power = 0; type = 'Grass'; }
    }

    const isStab = types.some(t => t.toLowerCase() === type.toLowerCase());
    const isDup = duplicateSet.has(clean.toLowerCase());

    let effectiveScore = power;
    let flawReason = null;

    if (isStatus || power === 0) {
      effectiveScore = -999;
      flawReason = 'Status move (Deals 0 damage in DelugeRPG)';
    } else if (isOhko) {
      effectiveScore = -500;
      flawReason = 'OHKO move (only 30% accuracy, misses 70% of turns)';
    } else if (isFixed) {
      effectiveScore = -400;
      flawReason = /sonic/i.test(clean) ? 'Fixed 20 HP damage (negligible)' : 'Fixed 40 HP damage (negligible)';
    } else if (isSuicide) {
      effectiveScore = -350;
      flawReason = 'Self-KO suicide move';
    } else if (isRecharge) {
      effectiveScore = (power * 0.5) * (accuracy / 100);
      flawReason = 'Turn-skip / recharge penalty (wastes 1 full turn)';
    } else if (isLocking) {
      effectiveScore = (power * 0.6) * (accuracy / 100);
      flawReason = 'Self-locking move (forces 2-3 turn lock and confusion)';
    } else {
      let accFactor = accuracy / 100;
      if (accuracy <= 70) {
        accFactor *= 0.85;
        flawReason = `Low accuracy (${accuracy}%)`;
      }
      effectiveScore = power * accFactor;

      if (isStab) {
        effectiveScore *= 1.5;
      }
      if (topWeakness && WEAKNESS_COVERAGE_MAP) {
        const counters = Array.isArray(WEAKNESS_COVERAGE_MAP[topWeakness])
          ? WEAKNESS_COVERAGE_MAP[topWeakness]
          : [WEAKNESS_COVERAGE_MAP[topWeakness]];
        if (counters.includes(type)) {
          effectiveScore *= 1.25;
        }
      }
    }

    moveList.push({
      name: clean,
      power: power,
      type: type,
      accuracy: accuracy,
      isStab: isStab,
      isDuplicate: isDup,
      effectiveScore: effectiveScore,
      flawReason: flawReason
    });
  });

  // Sort candidates by effective score descending
  moveList.sort((a, b) => b.effectiveScore - a.effectiveScore);

  // Pick top 4, penalizing redundant weaker moves of identical typing if alternative coverage is present
  const top4 = [];
  const remaining = [];
  const pickedTypesCount = {};

  for (const m of moveList) {
    if (top4.length < 4) {
      const typeCount = pickedTypesCount[m.type] || 0;
      if (typeCount >= 2 && m.effectiveScore > 0) {
        remaining.push(m);
      } else {
        top4.push(m);
        pickedTypesCount[m.type] = typeCount + 1;
      }
    } else {
      remaining.push(m);
    }
  }

  while (top4.length < 4 && remaining.length > 0) {
    top4.push(remaining.shift());
  }

  const dropped = remaining.map(m => {
    let reason = m.flawReason || 'Lower base power';
    if (!m.flawReason) {
      if (m.isDuplicate) {
        reason = `Duplicate choice in form (${m.power} Pwr - tick only 1 checkbox)`;
      } else if (!m.isStab && m.power <= 50) {
        reason = `Weak non-STAB attack (${m.power} Pwr)`;
      } else if (top4.length > 0) {
        const lastTop = top4[top4.length - 1];
        const diff = lastTop.power - m.power;
        reason = `${m.power} Pwr (${diff > 0 ? diff + ' Pwr weaker than ' + lastTop.name : 'lower priority'})`;
      }
    }
    return {
      name: m.name,
      power: m.power,
      type: m.type,
      isDuplicate: m.isDuplicate,
      reason: reason
    };
  });

  const slotOrder = top4.map(m => m.name);

  return {
    targetPokemon: pName,
    types: types,
    currentChoices: currentClean,
    evolutionChoices: evolutionClean,
    duplicateChoices: duplicateChoices,
    recommendedMoves: top4,
    dropMoves: dropped,
    slotOrder: slotOrder
  };
}

// -----------------------------------------------------------------------------
// 5. STAGE TRANSITIONS & BOX EVOLUTION READINESS EVALUATOR
// -----------------------------------------------------------------------------
const STAGE_TRANSITIONS = {
  bulbasaur: [{ name: 'Ivysaur', minLevel: 16, types: ['Grass', 'Poison'], bst: 405, keyMoves: ['Razor Leaf', 'Solar Beam', 'Tackle', 'Poison Powder'] }],
  ivysaur: [{ name: 'Venusaur', minLevel: 32, types: ['Grass', 'Poison'], bst: 525, keyMoves: ['Energy Ball', 'Sludge Bomb', 'Earth Power', 'Giga Drain'] }],
  venusaur: [
    { name: 'Mega Venusaur', minLevel: 100, types: ['Grass', 'Poison'], bst: 625, mega: true, keyMoves: ['Energy Ball', 'Sludge Bomb', 'Earth Power', 'Synthesis'] },
    { name: 'G-Max Venusaur', minLevel: 100, types: ['Grass', 'Poison'], bst: 625, gmax: true, keyMoves: ['G-Max Vine Lash', 'Sludge Bomb', 'Earth Power', 'Giga Drain'] }
  ],
  charmander: [{ name: 'Charmeleon', minLevel: 16, types: ['Fire'], bst: 405, keyMoves: ['Flamethrower', 'Fire Fang', 'Slash', 'Dragon Breath'] }],
  charmeleon: [
    { name: 'Charizard', minLevel: 36, types: ['Fire', 'Flying'], bst: 534, keyMoves: ['Flamethrower', 'Air Slash', 'Solar Beam', 'Focus Blast'] }
  ],
  charizard: [
    { name: 'G-Max Charizard', minLevel: 100, types: ['Fire', 'Flying'], bst: 634, gmax: true, keyMoves: ['G-Max Wildfire', 'Blast Burn', 'Air Slash', 'Solar Beam'] },
    { name: 'Mega Charizard X', minLevel: 100, types: ['Fire', 'Dragon'], bst: 634, mega: true, keyMoves: ['Flare Blitz', 'Dragon Claw', 'Earthquake', 'Roost'] },
    { name: 'Mega Charizard Y', minLevel: 100, types: ['Fire', 'Flying'], bst: 634, mega: true, keyMoves: ['Fire Blast', 'Solar Beam', 'Air Slash', 'Focus Blast'] }
  ],
  squirtle: [{ name: 'Wartortle', minLevel: 16, types: ['Water'], bst: 405, keyMoves: ['Water Pulse', 'Aqua Tail', 'Bite', 'Rapid Spin'] }],
  wartortle: [{ name: 'Blastoise', minLevel: 36, types: ['Water'], bst: 530, keyMoves: ['Hydro Pump', 'Surf', 'Ice Beam', 'Aura Sphere'] }],
  cyndaquil: [{ name: 'Quilava', minLevel: 14, types: ['Fire'], bst: 405, keyMoves: ['Flame Wheel', 'Flamethrower', 'Swift', 'Quick Attack'] }],
  quilava: [{ name: 'Typhlosion', minLevel: 36, types: ['Fire'], bst: 534, keyMoves: ['Eruption', 'Flamethrower', 'Focus Blast', 'Extrasensory'] }],
  totodile: [{ name: 'Croconaw', minLevel: 18, types: ['Water'], bst: 405, keyMoves: ['Waterfall', 'Ice Fang', 'Bite', 'Aqua Jet'] }],
  croconaw: [{ name: 'Feraligatr', minLevel: 30, types: ['Water'], bst: 530, keyMoves: ['Waterfall', 'Ice Punch', 'Crunch', 'Superpower'] }],
  treecko: [{ name: 'Grovyle', minLevel: 16, types: ['Grass'], bst: 405, keyMoves: ['Leaf Blade', 'Mega Drain', 'Quick Attack', 'Agility'] }],
  grovyle: [{ name: 'Sceptile', minLevel: 36, types: ['Grass'], bst: 530, keyMoves: ['Leaf Storm', 'Dragon Pulse', 'Focus Blast', 'Earthquake'] }],
  torchic: [{ name: 'Combusken', minLevel: 16, types: ['Fire', 'Fighting'], bst: 405, keyMoves: ['Double Kick', 'Flame Charge', 'Slash', 'Quick Attack'] }],
  combusken: [{ name: 'Blaziken', minLevel: 36, types: ['Fire', 'Fighting'], bst: 530, keyMoves: ['Flare Blitz', 'High Jump Kick', 'Brave Bird', 'Stone Edge'] }],
  turtwig: [{ name: 'Grotle', minLevel: 18, types: ['Grass'], bst: 405, keyMoves: ['Razor Leaf', 'Bite', 'Mega Drain', 'Curse'] }],
  grotle: [{ name: 'Torterra', minLevel: 32, types: ['Grass', 'Ground'], bst: 525, keyMoves: ['Wood Hammer', 'Earthquake', 'Stone Edge', 'Synthesis'] }],
  chimchar: [{ name: 'Monferno', minLevel: 14, types: ['Fire', 'Fighting'], bst: 405, keyMoves: ['Flame Wheel', 'Mach Punch', 'Taunt', 'Torment'] }],
  monferno: [{ name: 'Infernape', minLevel: 36, types: ['Fire', 'Fighting'], bst: 534, keyMoves: ['Flare Blitz', 'Close Combat', 'Mach Punch', 'Stone Edge'] }],
  piplup: [{ name: 'Prinplup', minLevel: 16, types: ['Water'], bst: 405, keyMoves: ['Bubble Beam', 'Metal Claw', 'Fury Attack', 'Bide'] }],
  prinplup: [{ name: 'Empoleon', minLevel: 36, types: ['Water', 'Steel'], bst: 530, keyMoves: ['Hydro Pump', 'Flash Cannon', 'Ice Beam', 'Drill Peck'] }],
  grookey: [{ name: 'Thwackey', minLevel: 16, types: ['Grass'], bst: 400, keyMoves: ['Branch Poke', 'Razor Leaf', 'Knock Off', 'Slam'] }],
  thwackey: [{ name: 'Rillaboom', minLevel: 35, types: ['Grass'], bst: 530, keyMoves: ['Wood Hammer', 'Grassy Glide', 'Earthquake', 'Knock Off'] }],
  scorbunny: [{ name: 'Raboot', minLevel: 16, types: ['Fire'], bst: 400, keyMoves: ['Flame Charge', 'Double Kick', 'Headbutt', 'Agility'] }],
  raboot: [{ name: 'Cinderace', minLevel: 35, types: ['Fire'], bst: 530, keyMoves: ['Pyro Ball', 'High Jump Kick', 'Gunk Shot', 'Iron Head'] }],
  sobble: [{ name: 'Drizzile', minLevel: 16, types: ['Water'], bst: 400, keyMoves: ['Water Pulse', 'Bind', 'Sucker Punch', 'U-turn'] }],
  drizzile: [{ name: 'Inteleon', minLevel: 35, types: ['Water'], bst: 530, keyMoves: ['Snipe Shot', 'Hydro Pump', 'Ice Beam', 'Dark Pulse'] }],
  gastly: [{ name: 'Haunter', minLevel: 25, types: ['Ghost', 'Poison'], bst: 405, keyMoves: ['Shadow Ball', 'Sludge Bomb', 'Dazzling Gleam', 'Dark Pulse'] }],
  haunter: [{ name: 'Gengar', minLevel: 36, types: ['Ghost', 'Poison'], bst: 500, keyMoves: ['Shadow Ball', 'Sludge Wave', 'Focus Blast', 'Thunderbolt'] }],
  dratini: [{ name: 'Dragonair', minLevel: 30, types: ['Dragon'], bst: 420, keyMoves: ['Dragon Pulse', 'Slam', 'Aqua Tail', 'Extreme Speed'] }],
  dragonair: [{ name: 'Dragonite', minLevel: 55, types: ['Dragon', 'Flying'], bst: 600, keyMoves: ['Outrage', 'Dragon Claw', 'Earthquake', 'Fire Punch'] }],
  larvitar: [{ name: 'Pupitar', minLevel: 30, types: ['Rock', 'Ground'], bst: 410, keyMoves: ['Rock Slide', 'Earthquake', 'Crunch', 'Thrash'] }],
  pupitar: [{ name: 'Tyranitar', minLevel: 55, types: ['Rock', 'Dark'], bst: 600, keyMoves: ['Stone Edge', 'Crunch', 'Earthquake', 'Fire Punch'] }],
  gible: [{ name: 'Gabite', minLevel: 24, types: ['Dragon', 'Ground'], bst: 410, keyMoves: ['Dragon Claw', 'Slash', 'Bulldoze', 'Dual Chop'] }],
  gabite: [{ name: 'Garchomp', minLevel: 48, types: ['Dragon', 'Ground'], bst: 600, keyMoves: ['Earthquake', 'Dragon Claw', 'Stone Edge', 'Sword Dance'] }],
  garchomp: [{ name: 'Mega Garchomp', minLevel: 100, types: ['Dragon', 'Ground'], bst: 700, mega: true, keyMoves: ['Earthquake', 'Dragon Claw', 'Stone Edge', 'Fire Fang'] }],
  magikarp: [{ name: 'Gyarados', minLevel: 20, types: ['Water', 'Flying'], bst: 540, keyMoves: ['Waterfall', 'Crunch', 'Earthquake', 'Dragon Dance'] }],
  abra: [
    { name: 'Kadabra', minLevel: 16, types: ['Psychic'], bst: 400, keyMoves: ['Psychic', 'Psyshock', 'Shadow Ball', 'Dazzling Gleam'] }
  ],
  kadabra: [
    { name: 'Alakazam', minLevel: 36, types: ['Psychic'], bst: 500, keyMoves: ['Psychic', 'Focus Blast', 'Shadow Ball', 'Energy Ball'] }
  ],
  alakazam: [
    { name: 'Mega Alakazam', minLevel: 100, types: ['Psychic'], bst: 600, mega: true, keyMoves: ['Psychic', 'Focus Blast', 'Shadow Ball', 'Dazzling Gleam'] }
  ],
  bagon: [{ name: 'Shelgon', minLevel: 30, types: ['Dragon'], bst: 420, keyMoves: ['Dragon Claw', 'Double-Edge', 'Crunch', 'Rock Slide'] }],
  shelgon: [{ name: 'Salamence', minLevel: 50, types: ['Dragon', 'Flying'], bst: 600, mega: false, keyMoves: ['Dragon Claw', 'Fly', 'Earthquake', 'Fire Blast'] }],
  salamence: [{ name: 'Mega Salamence', minLevel: 100, types: ['Dragon', 'Flying'], bst: 700, mega: true, keyMoves: ['Double-Edge', 'Dragon Claw', 'Earthquake', 'Roost'] }],
  beldum: [{ name: 'Metang', minLevel: 20, types: ['Steel', 'Psychic'], bst: 420, keyMoves: ['Meteor Mash', 'Zen Headbutt', 'Bullet Punch', 'Iron Head'] }],
  metang: [{ name: 'Metagross', minLevel: 45, types: ['Steel', 'Psychic'], bst: 600, mega: false, keyMoves: ['Meteor Mash', 'Zen Headbutt', 'Earthquake', 'Bullet Punch'] }],
  metagross: [{ name: 'Mega Metagross', minLevel: 100, types: ['Steel', 'Psychic'], bst: 700, mega: true, keyMoves: ['Meteor Mash', 'Zen Headbutt', 'Earthquake', 'Ice Punch'] }],
  mudkip: [{ name: 'Marshtomp', minLevel: 16, types: ['Water', 'Ground'], bst: 405, keyMoves: ['Waterfall', 'Mud Bomb', 'Ice Punch', 'Rock Slide'] }],
  marshtomp: [{ name: 'Swampert', minLevel: 36, types: ['Water', 'Ground'], bst: 535, mega: false, keyMoves: ['Earthquake', 'Waterfall', 'Ice Punch', 'Stone Edge'] }],
  swampert: [{ name: 'Mega Swampert', minLevel: 100, types: ['Water', 'Ground'], bst: 635, mega: true, keyMoves: ['Waterfall', 'Earthquake', 'Ice Punch', 'Superpower'] }],
  froakie: [{ name: 'Frogadier', minLevel: 16, types: ['Water'], bst: 405, keyMoves: ['Water Pulse', 'Aerial Ace', 'Quick Attack', 'Lick'] }],
  frogadier: [{ name: 'Greninja', minLevel: 36, types: ['Water', 'Dark'], bst: 530, keyMoves: ['Hydro Pump', 'Dark Pulse', 'Ice Beam', 'Gunk Shot'] }],
  doduo: [{ name: 'Dodrio', minLevel: 31, types: ['Normal', 'Flying'], bst: 470, keyMoves: ['Brave Bird', 'Tri Attack', 'Jump Kick', 'Drill Peck'] }],
  taillow: [{ name: 'Swellow', minLevel: 22, types: ['Normal', 'Flying'], bst: 455, keyMoves: ['Brave Bird', 'Facade', 'U-turn', 'Quick Attack'] }],
  hoppip: [{ name: 'Skiploom', minLevel: 18, types: ['Grass', 'Flying'], bst: 340, keyMoves: ['Mega Drain', 'Acrobatics', 'Bullet Seed', 'Fairy Wind'] }],
  skiploom: [{ name: 'Jumpluff', minLevel: 27, types: ['Grass', 'Flying'], bst: 460, keyMoves: ['Giga Drain', 'Acrobatics', 'Energy Ball', 'Dazzling Gleam'] }],
  pidove: [{ name: 'Tranquill', minLevel: 21, types: ['Normal', 'Flying'], bst: 358, keyMoves: ['Air Cutter', 'Quick Attack', 'Roost', 'Facade'] }],
  tranquill: [{ name: 'Unfezant', minLevel: 32, types: ['Normal', 'Flying'], bst: 488, keyMoves: ['Brave Bird', 'Return', 'U-turn', 'Night Slash'] }],
  electrike: [
    { name: 'Manectric', minLevel: 26, types: ['Electric'], bst: 475, keyMoves: ['Thunderbolt', 'Flamethrower', 'Volt Switch', 'Overheat'] }
  ],
  manectric: [{ name: 'Mega Manectric', minLevel: 100, types: ['Electric'], bst: 575, mega: true, keyMoves: ['Thunderbolt', 'Flamethrower', 'Volt Switch', 'Hidden Power'] }],
  pinsir: [{ name: 'Mega Pinsir', minLevel: 100, types: ['Bug', 'Flying'], bst: 600, mega: true, keyMoves: ['X-Scissor', 'Quick Attack', 'Close Combat', 'Stone Edge'] }],
  blastoise: [
    { name: 'G-Max Blastoise', minLevel: 100, types: ['Water'], bst: 630, gmax: true, keyMoves: ['G-Max Cannonade', 'Hydro Cannon', 'Ice Beam', 'Aura Sphere'] },
    { name: 'Mega Blastoise', minLevel: 100, types: ['Water'], bst: 630, mega: true, keyMoves: ['Hydro Pump', 'Water Pulse', 'Aura Sphere', 'Ice Beam'] }
  ],
  beedrill: [{ name: 'Mega Beedrill', minLevel: 100, types: ['Bug', 'Poison'], bst: 495, mega: true, keyMoves: ['Poison Jab', 'X-Scissor', 'Drill Run', 'U-turn'] }],
  pidgeot: [{ name: 'Mega Pidgeot', minLevel: 100, types: ['Normal', 'Flying'], bst: 579, mega: true, keyMoves: ['Hurricane', 'Heat Wave', 'Air Slash', 'U-turn'] }],
  gengar: [
    { name: 'G-Max Gengar', minLevel: 100, types: ['Ghost', 'Poison'], bst: 600, gmax: true, keyMoves: ['G-Max Terror', 'Shadow Ball', 'Sludge Wave', 'Focus Blast'] },
    { name: 'Mega Gengar', minLevel: 100, types: ['Ghost', 'Poison'], bst: 600, mega: true, keyMoves: ['Shadow Ball', 'Sludge Wave', 'Thunderbolt', 'Focus Blast'] }
  ],
  gyarados: [{ name: 'Mega Gyarados', minLevel: 100, types: ['Water', 'Dark'], bst: 640, mega: true, keyMoves: ['Waterfall', 'Crunch', 'Earthquake', 'Ice Fang'] }],
  mewtwo: [
    { name: 'Mega Mewtwo X', minLevel: 100, types: ['Psychic', 'Fighting'], bst: 780, mega: true, keyMoves: ['Psystrike', 'Close Combat', 'Drain Punch', 'Earthquake'] },
    { name: 'Mega Mewtwo Y', minLevel: 100, types: ['Psychic'], bst: 780, mega: true, keyMoves: ['Psystrike', 'Psychic', 'Aura Sphere', 'Shadow Ball'] }
  ],
  ampharos: [{ name: 'Mega Ampharos', minLevel: 100, types: ['Electric', 'Dragon'], bst: 610, mega: true, keyMoves: ['Thunderbolt', 'Dragon Pulse', 'Focus Blast', 'Signal Beam'] }],
  scizor: [{ name: 'Mega Scizor', minLevel: 100, types: ['Bug', 'Steel'], bst: 600, mega: true, keyMoves: ['Bullet Punch', 'X-Scissor', 'Close Combat', 'Superpower'] }],
  heracross: [{ name: 'Mega Heracross', minLevel: 100, types: ['Bug', 'Fighting'], bst: 600, mega: true, keyMoves: ['Close Combat', 'Megahorn', 'Pin Missile', 'Rock Blast'] }],
  tyranitar: [{ name: 'Mega Tyranitar', minLevel: 100, types: ['Rock', 'Dark'], bst: 700, mega: true, keyMoves: ['Stone Edge', 'Crunch', 'Earthquake', 'Fire Punch'] }],
  sceptile: [{ name: 'Mega Sceptile', minLevel: 100, types: ['Grass', 'Dragon'], bst: 630, mega: true, keyMoves: ['Leaf Storm', 'Dragon Pulse', 'Energy Ball', 'Focus Blast'] }],
  blaziken: [{ name: 'Mega Blaziken', minLevel: 100, types: ['Fire', 'Fighting'], bst: 630, mega: true, keyMoves: ['Flare Blitz', 'Close Combat', 'High Jump Kick', 'Stone Edge'] }],
  gardevoir: [{ name: 'Mega Gardevoir', minLevel: 100, types: ['Psychic', 'Fairy'], bst: 618, mega: true, keyMoves: ['Moonblast', 'Psychic', 'Shadow Ball', 'Thunderbolt'] }],
  gallade: [{ name: 'Mega Gallade', minLevel: 100, types: ['Psychic', 'Fighting'], bst: 618, mega: true, keyMoves: ['Close Combat', 'Psycho Cut', 'Zen Headbutt', 'Leaf Blade'] }],
  sableye: [{ name: 'Mega Sableye', minLevel: 100, types: ['Dark', 'Ghost'], bst: 480, mega: true, keyMoves: ['Dark Pulse', 'Shadow Ball', 'Foul Play', 'Dazzling Gleam'] }],
  mawile: [{ name: 'Mega Mawile', minLevel: 100, types: ['Steel', 'Fairy'], bst: 480, mega: true, keyMoves: ['Play Rough', 'Iron Head', 'Sucker Punch', 'Fire Fang'] }],
  aggron: [{ name: 'Mega Aggron', minLevel: 100, types: ['Steel'], bst: 630, mega: true, keyMoves: ['Heavy Slam', 'Iron Head', 'Earthquake', 'Stone Edge'] }],
  sharpedo: [{ name: 'Mega Sharpedo', minLevel: 100, types: ['Water', 'Dark'], bst: 560, mega: true, keyMoves: ['Crunch', 'Waterfall', 'Ice Fang', 'Psychic Fangs'] }],
  camerupt: [{ name: 'Mega Camerupt', minLevel: 100, types: ['Fire', 'Ground'], bst: 560, mega: true, keyMoves: ['Fire Blast', 'Earth Power', 'Flamethrower', 'Flash Cannon'] }],
  altaria: [{ name: 'Mega Altaria', minLevel: 100, types: ['Dragon', 'Fairy'], bst: 590, mega: true, keyMoves: ['Dragon Pulse', 'Moonblast', 'Hyper Voice', 'Earthquake'] }],
  banette: [{ name: 'Mega Banette', minLevel: 100, types: ['Ghost'], bst: 555, mega: true, keyMoves: ['Shadow Claw', 'Phantom Force', 'Gunk Shot', 'Sucker Punch'] }],
  absol: [{ name: 'Mega Absol', minLevel: 100, types: ['Dark'], bst: 565, mega: true, keyMoves: ['Night Slash', 'Sucker Punch', 'Play Rough', 'Close Combat'] }],
  latias: [{ name: 'Mega Latias', minLevel: 100, types: ['Dragon', 'Psychic'], bst: 700, mega: true, keyMoves: ['Dragon Pulse', 'Psychic', 'Mist Ball', 'Ice Beam'] }],
  latios: [{ name: 'Mega Latios', minLevel: 100, types: ['Dragon', 'Psychic'], bst: 700, mega: true, keyMoves: ['Draco Meteor', 'Luster Purge', 'Psychic', 'Thunderbolt'] }],
  kyogre: [{ name: 'Primal Kyogre', minLevel: 100, types: ['Water'], bst: 770, mega: true, keyMoves: ['Origin Pulse', 'Hydro Pump', 'Ice Beam', 'Thunder'] }],
  groudon: [{ name: 'Primal Groudon', minLevel: 100, types: ['Ground', 'Fire'], bst: 770, mega: true, keyMoves: ['Precipice Blades', 'Fire Blast', 'Earthquake', 'Stone Edge'] }],
  lopunny: [{ name: 'Mega Lopunny', minLevel: 100, types: ['Normal', 'Fighting'], bst: 580, mega: true, keyMoves: ['High Jump Kick', 'Return', 'Close Combat', 'Ice Punch'] }],
  garchomp: [{ name: 'Mega Garchomp', minLevel: 100, types: ['Dragon', 'Ground'], bst: 700, mega: true, keyMoves: ['Earthquake', 'Dragon Claw', 'Stone Edge', 'Fire Blast'] }],
  lucario: [{ name: 'Mega Lucario', minLevel: 100, types: ['Fighting', 'Steel'], bst: 625, mega: true, keyMoves: ['Close Combat', 'Aura Sphere', 'Flash Cannon', 'Bullet Punch'] }],
  abomasnow: [{ name: 'Mega Abomasnow', minLevel: 100, types: ['Grass', 'Ice'], bst: 594, mega: true, keyMoves: ['Blizzard', 'Wood Hammer', 'Giga Drain', 'Earthquake'] }],
  diancie: [{ name: 'Mega Diancie', minLevel: 100, types: ['Rock', 'Fairy'], bst: 700, mega: true, keyMoves: ['Diamond Storm', 'Moonblast', 'Earth Power', 'Mystical Fire'] }],
  houndour: [
    { name: 'Houndoom', minLevel: 24, types: ['Dark', 'Fire'], bst: 500, keyMoves: ['Flamethrower', 'Dark Pulse', 'Fire Blast', 'Sludge Bomb'] }
  ],
  houndoom: [{ name: 'Mega Houndoom', minLevel: 100, types: ['Dark', 'Fire'], bst: 600, mega: true, keyMoves: ['Flamethrower', 'Dark Pulse', 'Fire Blast', 'Solar Beam'] }],
  kangaskhan: [{ name: 'Mega Kangaskhan', minLevel: 100, types: ['Normal'], bst: 590, mega: true, keyMoves: ['Body Slam', 'Earthquake', 'Sucker Punch', 'Drain Punch'] }],
  aerodactyl: [{ name: 'Mega Aerodactyl', minLevel: 100, types: ['Rock', 'Flying'], bst: 615, mega: true, keyMoves: ['Stone Edge', 'Dual Wingbeat', 'Earthquake', 'Crunch'] }],
  audino: [{ name: 'Mega Audino', minLevel: 100, types: ['Normal', 'Fairy'], bst: 545, mega: true, keyMoves: ['Moonblast', 'Hyper Voice', 'Dazzling Gleam', 'Flamethrower'] }],
  meditite: [
    { name: 'Medicham', minLevel: 37, types: ['Fighting', 'Psychic'], bst: 410, keyMoves: ['High Jump Kick', 'Zen Headbutt', 'Ice Punch', 'Bullet Punch'] }
  ],
  medicham: [{ name: 'Mega Medicham', minLevel: 100, types: ['Fighting', 'Psychic'], bst: 510, mega: true, keyMoves: ['High Jump Kick', 'Zen Headbutt', 'Ice Punch', 'Close Combat'] }],
  onix: [
    { name: 'Steelix', minLevel: 40, types: ['Steel', 'Ground'], bst: 510, keyMoves: ['Earthquake', 'Iron Head', 'Stone Edge', 'Heavy Slam'] }
  ],
  steelix: [{ name: 'Mega Steelix', minLevel: 100, types: ['Steel', 'Ground'], bst: 610, mega: true, keyMoves: ['Earthquake', 'Iron Head', 'Stone Edge', 'Heavy Slam'] }],
  scyther: [
    { name: 'Scizor', minLevel: 40, types: ['Bug', 'Steel'], bst: 500, keyMoves: ['Bullet Punch', 'X-Scissor', 'Superpower', 'Swords Dance'] },
    { name: 'Kleavor', minLevel: 40, types: ['Bug', 'Rock'], bst: 500, keyMoves: ['Stone Axe', 'X-Scissor', 'Close Combat', 'Night Slash'] }
  ],
  mareep: [
    { name: 'Flaaffy', minLevel: 15, types: ['Electric'], bst: 365, keyMoves: ['Thunderbolt', 'Power Gem', 'Signal Beam', 'Cotton Guard'] }
  ],
  flaaffy: [
    { name: 'Ampharos', minLevel: 30, types: ['Electric'], bst: 510, keyMoves: ['Thunderbolt', 'Dragon Pulse', 'Focus Blast', 'Signal Beam'] }
  ],
  ampharos: [{ name: 'Mega Ampharos', minLevel: 100, types: ['Electric', 'Dragon'], bst: 610, mega: true, keyMoves: ['Thunderbolt', 'Dragon Pulse', 'Focus Blast', 'Signal Beam'] }],
  swablu: [
    { name: 'Altaria', minLevel: 35, types: ['Dragon', 'Flying'], bst: 490, keyMoves: ['Dragon Pulse', 'Moonblast', 'Earthquake', 'Flamethrower'] }
  ],
  altaria: [{ name: 'Mega Altaria', minLevel: 100, types: ['Dragon', 'Fairy'], bst: 590, mega: true, keyMoves: ['Dragon Pulse', 'Moonblast', 'Earthquake', 'Flamethrower'] }],
  pidgey: [
    { name: 'Pidgeotto', minLevel: 18, types: ['Normal', 'Flying'], bst: 349, keyMoves: ['Air Slash', 'Quick Attack', 'Wing Attack', 'Roost'] }
  ],
  pidgeotto: [
    { name: 'Pidgeot', minLevel: 36, types: ['Normal', 'Flying'], bst: 479, keyMoves: ['Hurricane', 'Heat Wave', 'U-turn', 'Roost'] }
  ],
  pidgeot: [{ name: 'Mega Pidgeot', minLevel: 100, types: ['Normal', 'Flying'], bst: 579, mega: true, keyMoves: ['Hurricane', 'Heat Wave', 'U-turn', 'Roost'] }],
  weedle: [
    { name: 'Kakuna', minLevel: 7, types: ['Bug', 'Poison'], bst: 205, keyMoves: ['Poison Sting', 'Bug Bite', 'Electroweb', 'Harden'] }
  ],
  kakuna: [
    { name: 'Beedrill', minLevel: 10, types: ['Bug', 'Poison'], bst: 395, keyMoves: ['Poison Jab', 'X-Scissor', 'Drill Run', 'U-turn'] }
  ],
  beedrill: [{ name: 'Mega Beedrill', minLevel: 100, types: ['Bug', 'Poison'], bst: 495, mega: true, keyMoves: ['Poison Jab', 'X-Scissor', 'Drill Run', 'U-turn'] }],
  buneary: [
    { name: 'Lopunny', minLevel: 20, types: ['Normal'], bst: 480, keyMoves: ['High Jump Kick', 'Return', 'Close Combat', 'Ice Punch'] }
  ],
  melmetal: [{ name: 'G-Max Melmetal', minLevel: 100, types: ['Steel'], bst: 600, gmax: true, keyMoves: ['Double Iron Bash', 'Earthquake', 'Thunder Punch', 'Superpower'] }],
  goomy: [
    { name: 'Sliggoo', minLevel: 40, types: ['Dragon'], bst: 452, keyMoves: ['Dragon Pulse', 'Muddy Water', 'Sludge Bomb', 'Thunderbolt'] },
    { name: 'Hisuian Sliggoo', minLevel: 40, types: ['Steel', 'Dragon'], bst: 452, keyMoves: ['Flash Cannon', 'Dragon Pulse', 'Shelter', 'Ice Beam'] }
  ],
  sliggoo: [
    { name: 'Goodra', minLevel: 50, types: ['Dragon'], bst: 600, keyMoves: ['Draco Meteor', 'Fire Blast', 'Sludge Wave', 'Thunderbolt'] }
  ],
  'hisuian sliggoo': [
    { name: 'Hisuian Goodra', minLevel: 50, types: ['Steel', 'Dragon'], bst: 600, keyMoves: ['Heavy Slam', 'Draco Meteor', 'Flamethrower', 'Ice Beam'] }
  ],
  'urshifu (rapid strike)': [{ name: 'G-Max Urshifu (Rapid Strike)', minLevel: 100, types: ['Fighting', 'Water'], bst: 550, gmax: true, keyMoves: ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'Ice Punch'] }],
  'urshifu (single strike)': [{ name: 'G-Max Urshifu (Single Strike)', minLevel: 100, types: ['Fighting', 'Dark'], bst: 550, gmax: true, keyMoves: ['Wicked Blow', 'Close Combat', 'Poison Jab', 'Iron Head'] }],
  slowpoke: [
    { name: 'Slowbro', minLevel: 37, types: ['Water', 'Psychic'], bst: 490, keyMoves: ['Scald', 'Psychic', 'Ice Beam', 'Flamethrower'] },
    { name: 'Slowking', minLevel: 37, types: ['Water', 'Psychic'], bst: 490, keyMoves: ['Surf', 'Psychic', 'Ice Beam', 'Fire Blast'] }
  ],
  'galarian slowpoke': [
    { name: 'Galarian Slowbro', minLevel: 37, types: ['Poison', 'Psychic'], bst: 490, keyMoves: ['Shell Side Arm', 'Psychic', 'Sludge Bomb', 'Flamethrower'] },
    { name: 'Galarian Slowking', minLevel: 37, types: ['Poison', 'Psychic'], bst: 490, keyMoves: ['Eerie Spell', 'Sludge Bomb', 'Psychic', 'Flamethrower'] }
  ],
  slowbro: [{ name: 'Mega Slowbro', minLevel: 100, types: ['Water', 'Psychic'], bst: 590, mega: true, keyMoves: ['Scald', 'Psychic', 'Ice Beam', 'Calm Mind'] }],
  'galarian slowbro': [{ name: 'Mega Slowbro', minLevel: 100, types: ['Water', 'Psychic'], bst: 590, mega: true, keyMoves: ['Scald', 'Psychic', 'Ice Beam', 'Calm Mind'] }],
  snorunt: [
    { name: 'Glalie', minLevel: 42, types: ['Ice'], bst: 480, keyMoves: ['Ice Beam', 'Blizzard', 'Earthquake', 'Shadow Ball'] },
    { name: 'Froslass', minLevel: 42, types: ['Ice', 'Ghost'], bst: 480, keyMoves: ['Ice Beam', 'Shadow Ball', 'Thunderbolt', 'Psychic'] }
  ],
  glalie: [{ name: 'Mega Glalie', minLevel: 100, types: ['Ice'], bst: 580, mega: true, keyMoves: ['Double-Edge', 'Ice Beam', 'Earthquake', 'Explosion'] }],
  poipole: [{ name: 'Naganadel', minLevel: 60, types: ['Poison', 'Dragon'], bst: 540, keyMoves: ['Sludge Wave', 'Draco Meteor', 'Fire Blast', 'Thunderbolt'] }],
  meltan: [{ name: 'Melmetal', minLevel: 80, types: ['Steel'], bst: 600, keyMoves: ['Double Iron Bash', 'Earthquake', 'Thunder Punch', 'Superpower'] }],
  'type: null': [{ name: 'Silvally', minLevel: 25, types: ['Normal'], bst: 570, keyMoves: ['Multi-Attack', 'Parting Shot', 'Iron Head', 'Flamethrower'] }],
  "galarian farfetch'd": [{ name: "Sirfetch'd", minLevel: 35, types: ['Fighting'], bst: 507, keyMoves: ['Meteor Assault', 'Close Combat', 'Brave Bird', 'First Impression'] }],
  kubfu: [
    { name: 'Urshifu (Single Strike)', minLevel: 20, types: ['Fighting', 'Dark'], bst: 550, gmax: true, keyMoves: ['Wicked Blow', 'Close Combat', 'Poison Jab', 'Iron Head'] },
    { name: 'Urshifu (Rapid Strike)', minLevel: 20, types: ['Fighting', 'Water'], bst: 550, gmax: true, keyMoves: ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'Ice Punch'] }
  ],
  urshifu: [
    { name: 'G-Max Urshifu (Rapid Strike)', minLevel: 100, types: ['Fighting', 'Water'], bst: 550, gmax: true, keyMoves: ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'Ice Punch'] },
    { name: 'G-Max Urshifu (Single Strike)', minLevel: 100, types: ['Fighting', 'Dark'], bst: 550, gmax: true, keyMoves: ['Wicked Blow', 'Close Combat', 'Poison Jab', 'Iron Head'] }
  ],
  stunky: [{ name: 'Skuntank', minLevel: 34, types: ['Poison', 'Dark'], bst: 479, keyMoves: ['Sucker Punch', 'Sludge Bomb', 'Poison Jab', 'Night Slash'] }],
  cosmog: [{ name: 'Cosmoem', minLevel: 43, types: ['Psychic'], bst: 400, keyMoves: ['Teleport', 'Cosmic Power', 'Psyshock', 'Psychic'] }],
  cosmoem: [
    { name: 'Solgaleo', minLevel: 53, types: ['Psychic', 'Steel'], bst: 680, keyMoves: ['Sunsteel Strike', 'Zen Headbutt', 'Earthquake', 'Flare Blitz'] },
    { name: 'Lunala', minLevel: 53, types: ['Psychic', 'Ghost'], bst: 680, keyMoves: ['Moongeist Beam', 'Psychic', 'Ice Beam', 'Focus Blast'] }
  ],
  rayquaza: [{ name: 'Mega Rayquaza', minLevel: 100, types: ['Dragon', 'Flying'], bst: 780, mega: true, keyMoves: ['Dragon Ascent', 'Extreme Speed', 'Earthquake', 'V-create'] }]
};

// Comprehensive Gen 1-9 Universal Immediate Stage Transitions (Guarantees 100% Future-Proof Species Coverage)
const UNIVERSAL_STAGE_MAP = {
  // Gen 1
  caterpie: [['Metapod', 7]], metapod: [['Butterfree', 10]], butterfree: [['G-Max Butterfree', 100, 'gmax']],
  rattata: [['Raticate', 20]], 'alolan rattata': [['Alolan Raticate', 20]],
  spearow: [['Fearow', 20]], ekans: [['Arbok', 22]],
  pichu: [['Pikachu', 20]], pikachu: [['Raichu', 25], ['Alolan Raichu', 25], ['G-Max Pikachu', 100, 'gmax']],
  sandshrew: [['Sandslash', 22]], 'alolan sandshrew': [['Alolan Sandslash', 22]],
  'nidoran f': [['Nidorina', 16]], nidorina: [['Nidoqueen', 36]],
  'nidoran m': [['Nidorino', 16]], nidorino: [['Nidoking', 36]],
  cleffa: [['Clefairy', 20]], clefairy: [['Clefable', 30]],
  vulpix: [['Ninetales', 30]], 'alolan vulpix': [['Alolan Ninetales', 30]],
  igglybuff: [['Jigglypuff', 20]], jigglypuff: [['Wigglytuff', 30]],
  zubat: [['Golbat', 22]], golbat: [['Crobat', 36]],
  oddish: [['Gloom', 21]], gloom: [['Vileplume', 36], ['Bellossom', 36]],
  paras: [['Parasect', 24]], venonat: [['Venomoth', 31]],
  diglett: [['Dugtrio', 26]], 'alolan diglett': [['Alolan Dugtrio', 26]],
  meowth: [['Persian', 28], ['G-Max Meowth', 100, 'gmax']], 'alolan meowth': [['Alolan Persian', 28]], 'galarian meowth': [['Perrserker', 28]],
  psyduck: [['Golduck', 33]], mankey: [['Primeape', 28]], primeape: [['Annihilape', 35]],
  growlithe: [['Arcanine', 35]], 'hisuian growlithe': [['Hisuian Arcanine', 35]],
  poliwag: [['Poliwhirl', 25]], poliwhirl: [['Poliwrath', 36], ['Politoed', 36]],
  machop: [['Machoke', 28]], machoke: [['Machamp', 40]], machamp: [['G-Max Machamp', 100, 'gmax']],
  bellsprout: [['Weepinbell', 21]], weepinbell: [['Victreebel', 36]],
  tentacool: [['Tentacruel', 30]],
  geodude: [['Graveler', 25]], graveler: [['Golem', 40]],
  'alolan geodude': [['Alolan Graveler', 25]], 'alolan graveler': [['Alolan Golem', 40]],
  ponyta: [['Rapidash', 40]], 'galarian ponyta': [['Galarian Rapidash', 40]],
  magnemite: [['Magneton', 30]], magneton: [['Magnezone', 40]],
  doduo: [['Dodrio', 31]], seel: [['Dewgong', 34]],
  grimer: [['Muk', 38]], 'alolan grimer': [['Alolan Muk', 38]],
  shellder: [['Cloyster', 30]], drowzee: [['Hypno', 26]],
  krabby: [['Kingler', 28]], kingler: [['G-Max Kingler', 100, 'gmax']],
  voltorb: [['Electrode', 30]], 'hisuian voltorb': [['Hisuian Electrode', 30]],
  exeggcute: [['Exeggutor', 35], ['Alolan Exeggutor', 35]],
  cubone: [['Marowak', 28], ['Alolan Marowak', 28]],
  tyrogue: [['Hitmonlee', 20], ['Hitmonchan', 20], ['Hitmontop', 20]],
  lickitung: [['Lickilicky', 33]], koffing: [['Weezing', 35], ['Galarian Weezing', 35]],
  rhyhorn: [['Rhydon', 42]], rhydon: [['Rhyperior', 55]],
  happiny: [['Chansey', 20]], chansey: [['Blissey', 35]],
  tangela: [['Tangrowth', 33]], horsea: [['Seadra', 32]], seadra: [['Kingdra', 45]],
  goldeen: [['Seaking', 33]], staryu: [['Starmie', 30]],
  'mime jr.': [['Mr. Mime', 20], ['Galarian Mr. Mime', 20]], 'galarian mr. mime': [['Mr. Rime', 42]],
  smoochum: [['Jynx', 30]], elekid: [['Electabuzz', 30]], electabuzz: [['Electivire', 45]],
  magby: [['Magmar', 30]], magmar: [['Magmortar', 45]],
  lapras: [['G-Max Lapras', 100, 'gmax']],
  eevee: [['Vaporeon', 25], ['Jolteon', 25], ['Flareon', 25], ['Espeon', 25], ['Umbreon', 25], ['Leafeon', 25], ['Glaceon', 25], ['Sylveon', 25], ['G-Max Eevee', 100, 'gmax']],
  porygon: [['Porygon2', 30]], porygon2: [['Porygon-Z', 45]],
  omanyte: [['Omastar', 40]], kabuto: [['Kabutops', 40]],
  munchlax: [['Snorlax', 25]], snorlax: [['G-Max Snorlax', 100, 'gmax']],
  // Gen 2
  chikorita: [['Bayleef', 16]], bayleef: [['Meganium', 32]],
  sentret: [['Furret', 15]], hoothoot: [['Noctowl', 20]],
  ledyba: [['Ledian', 18]], spinarak: [['Ariados', 22]],
  chinchou: [['Lanturn', 27]], togepi: [['Togetic', 20]], togetic: [['Togekiss', 35]],
  natu: [['Xatu', 25]], azurill: [['Marill', 15]], marill: [['Azumarill', 18]],
  bonsly: [['Sudowoodo', 20]], hoppip: [['Skiploom', 18]], skiploom: [['Jumpluff', 27]],
  aipom: [['Ambipom', 32]], sunkern: [['Sunflora', 25]], yanma: [['Yanmega', 33]],
  wooper: [['Quagsire', 20]], 'paldean wooper': [['Clodsire', 20]],
  murkrow: [['Honchkrow', 35]], misdreavus: [['Mismagius', 35]],
  girafarig: [['Farigiraf', 32]], pineco: [['Forretress', 31]],
  dunsparce: [['Dudunsparce', 32]], gligar: [['Gliscor', 35]],
  snubbull: [['Granbull', 23]], 'hisuian qwilfish': [['Overqwil', 35]],
  sneasel: [['Weavile', 35]], 'hisuian sneasel': [['Sneasler', 35]],
  teddiursa: [['Ursaring', 30]], ursaring: [['Ursaluna', 50]],
  slugma: [['Magcargo', 38]], swinub: [['Piloswine', 33]], piloswine: [['Mamoswine', 45]],
  'galarian corsola': [['Cursola', 38]], remoraid: [['Octillery', 25]],
  mantyke: [['Mantine', 25]], phanpy: [['Donphan', 25]],
  stantler: [['Wyrdeer', 35]],
  // Gen 3
  poochyena: [['Mightyena', 18]],
  zigzagoon: [['Linoone', 20]], 'galarian zigzagoon': [['Galarian Linoone', 20]], 'galarian linoone': [['Obstagoon', 35]],
  wurmple: [['Silcoon', 7], ['Cascoon', 7]], silcoon: [['Beautifly', 10]], cascoon: [['Dustox', 10]],
  lotad: [['Lombre', 14]], lombre: [['Ludicolo', 32]],
  seedot: [['Nuzleaf', 14]], nuzleaf: [['Shiftry', 32]],
  taillow: [['Swellow', 22]], wingull: [['Pelipper', 25]],
  ralts: [['Kirlia', 20]], kirlia: [['Gardevoir', 30], ['Gallade', 30]],
  surskit: [['Masquerain', 22]], shroomish: [['Breloom', 23]],
  slakoth: [['Vigoroth', 18]], vigoroth: [['Slaking', 36]],
  nincada: [['Ninjask', 20], ['Shedinja', 20]],
  whismur: [['Loudred', 20]], loudred: [['Exploud', 40]],
  makuhita: [['Hariyama', 24]], nosepass: [['Probopass', 35]],
  skitty: [['Delcatty', 25]],
  aron: [['Lairon', 32]], lairon: [['Aggron', 42]],
  electrike: [['Manectric', 26]], budew: [['Roselia', 20]], roselia: [['Roserade', 35]],
  gulpin: [['Swalot', 26]], carvanha: [['Sharpedo', 30]],
  wailmer: [['Wailord', 40]], numel: [['Camerupt', 33]],
  spoink: [['Grumpig', 32]], trapinch: [['Vibrava', 35]], vibrava: [['Flygon', 45]],
  cacnea: [['Cacturne', 32]], barboach: [['Whiscash', 30]],
  corphish: [['Crawdaunt', 30]], baltoy: [['Claydol', 36]],
  lileep: [['Cradily', 40]], anorith: [['Armaldo', 40]],
  feebas: [['Milotic', 35]], shuppet: [['Banette', 37]],
  duskull: [['Dusclops', 37]], dusclops: [['Dusknoir', 45]],
  chingling: [['Chimecho', 20]], wynaut: [['Wobbuffet', 15]],
  spheal: [['Sealeo', 32]], sealeo: [['Walrein', 44]],
  clamperl: [['Huntail', 30], ['Gorebyss', 30]],
  // Gen 4
  starly: [['Staravia', 14]], staravia: [['Staraptor', 34]],
  bidoof: [['Bibarel', 15]], kricketot: [['Kricketune', 10]],
  shinx: [['Luxio', 15]], luxio: [['Luxray', 30]],
  cranidos: [['Rampardos', 30]], shieldon: [['Bastiodon', 30]],
  burmy: [['Wormadam', 20], ['Mothim', 20]], combee: [['Vespiquen', 21]],
  buizel: [['Floatzel', 26]], cherubi: [['Cherrim', 25]],
  shellos: [['Gastrodon', 30]], drifloon: [['Drifblim', 28]],
  glameow: [['Purugly', 38]], bronzor: [['Bronzong', 33]],
  skorupi: [['Drapion', 40]], croagunk: [['Toxicroak', 37]],
  finneon: [['Lumineon', 31]], snover: [['Abomasnow', 40]],
  riolu: [['Lucario', 25]], hippopotas: [['Hippowdon', 34]],
  // Gen 5
  snivy: [['Servine', 17]], servine: [['Serperior', 36]],
  tepig: [['Pignite', 17]], pignite: [['Emboar', 36]],
  oshawott: [['Dewott', 17]], dewott: [['Samurott', 36], ['Hisuian Samurott', 36]],
  patrat: [['Watchog', 20]], lillipup: [['Herdier', 16]], herdier: [['Stoutland', 32]],
  purrloin: [['Liepard', 20]],
  pansage: [['Simisage', 25]], pansear: [['Simisear', 25]], panpour: [['Simipour', 25]],
  munna: [['Musharna', 25]], pidove: [['Tranquill', 21]], tranquill: [['Unfezant', 32]],
  blitzle: [['Zebstrika', 27]], roggenrola: [['Boldore', 25]], boldore: [['Gigalith', 40]],
  woobat: [['Swoobat', 25]], drilbur: [['Excadrill', 31]],
  timburr: [['Gurdurr', 25]], gurdurr: [['Conkeldurr', 40]],
  tympole: [['Palpitoad', 25]], palpitoad: [['Seismitoad', 36]],
  sewaddle: [['Swadloon', 20]], swadloon: [['Leavanny', 32]],
  venipede: [['Whirlipede', 22]], whirlipede: [['Scolipede', 30]],
  cottonee: [['Whimsicott', 25]], petilil: [['Lilligant', 25], ['Hisuian Lilligant', 25]],
  'basculin (white-striped)': [['Basculegion', 40]],
  sandile: [['Krokorok', 29]], krokorok: [['Krookodile', 40]],
  darumaka: [['Darmanitan', 35]], 'galarian darumaka': [['Galarian Darmanitan', 35]],
  dwebble: [['Crustle', 34]], scraggy: [['Scrafty', 39]],
  yamask: [['Cofagrigus', 34]], 'galarian yamask': [['Runerigus', 34]],
  tirtouga: [['Carracosta', 37]], archen: [['Archeops', 37]],
  trubbish: [['Garbodor', 36]], garbodor: [['G-Max Garbodor', 100, 'gmax']],
  zorua: [['Zoroark', 30]], 'hisuian zorua': [['Hisuian Zoroark', 30]],
  minccino: [['Cinccino', 25]], gothita: [['Gothorita', 32]], gothorita: [['Gothitelle', 41]],
  solosis: [['Duosion', 32]], duosion: [['Reuniclus', 41]],
  ducklett: [['Swanna', 35]], vanillite: [['Vanillish', 35]], vanillish: [['Vanilluxe', 47]],
  deerling: [['Sawsbuck', 34]], karrablast: [['Escavalier', 30]],
  foongus: [['Amoonguss', 39]], frillish: [['Jellicent', 40]],
  joltik: [['Galvantula', 36]], ferroseed: [['Ferrothorn', 40]],
  klink: [['Klang', 38]], klang: [['Klinklang', 49]],
  tynamo: [['Eelektrik', 39]], eelektrik: [['Eelektross', 45]],
  elgyem: [['Beheeyem', 42]], litwick: [['Lampent', 41]], lampent: [['Chandelure', 45]],
  axew: [['Fraxure', 38]], fraxure: [['Haxorus', 48]],
  cubchoo: [['Beartic', 37]], shelmet: [['Accelgor', 30]],
  mienfoo: [['Mienshao', 50]], golett: [['Golurk', 43]],
  pawniard: [['Bisharp', 52]], bisharp: [['Kingambit', 60]],
  rufflet: [['Braviary', 54], ['Hisuian Braviary', 54]],
  vullaby: [['Mandibuzz', 54]],
  deino: [['Zweilous', 50]], zweilous: [['Hydreigon', 64]],
  larvesta: [['Volcarona', 59]],
  // Gen 6
  chespin: [['Quilladin', 16]], quilladin: [['Chesnaught', 36]],
  fennekin: [['Braixen', 16]], braixen: [['Delphox', 36]],
  bunnelby: [['Diggersby', 20]],
  fletchling: [['Fletchinder', 17]], fletchinder: [['Talonflame', 35]],
  scatterbug: [['Spewpa', 9]], spewpa: [['Vivillon', 12]],
  litleo: [['Pyroar', 35]],
  flabebe: [['Floette', 19]], floette: [['Florges', 35]],
  skiddo: [['Gogoat', 32]], pancham: [['Pangoro', 32]],
  espurr: [['Meowstic', 25]],
  honedge: [['Doublade', 35]], doublade: [['Aegislash', 45]],
  spritzee: [['Aromatisse', 30]], swirlix: [['Slurpuff', 30]],
  inkay: [['Malamar', 30]], binacle: [['Barbaracle', 39]],
  skrelp: [['Dragalge', 48]], clauncher: [['Clawitzer', 37]],
  helioptile: [['Heliolisk', 30]], tyrunt: [['Tyrantrum', 39]],
  amaura: [['Aurorus', 39]], phantump: [['Trevenant', 30]],
  pumpkaboo: [['Gourgeist', 30]],
  bergmite: [['Avalugg', 37], ['Hisuian Avalugg', 37]], 'hisuian bergmite': [['Hisuian Avalugg', 37]],
  noibat: [['Noivern', 48]],
  // Gen 7
  rowlet: [['Dartrix', 17]], dartrix: [['Decidueye', 34], ['Hisuian Decidueye', 36]],
  litten: [['Torracat', 17]], torracat: [['Incineroar', 34]],
  popplio: [['Brionne', 17]], brionne: [['Primarina', 34]],
  pikipek: [['Trumbeak', 14]], trumbeak: [['Toucannon', 28]],
  yungoos: [['Gumshoos', 20]],
  grubbin: [['Charjabug', 20]], charjabug: [['Vikavolt', 35]],
  crabrawler: [['Crabominable', 35]], cutiefly: [['Ribombee', 25]],
  rockruff: [['Lycanroc (Midday)', 25], ['Lycanroc (Midnight)', 25], ['Lycanroc (Dusk)', 25]],
  mareanie: [['Toxapex', 38]], mudbray: [['Mudsdale', 30]],
  dewpider: [['Araquanid', 22]], fomantis: [['Lurantis', 34]],
  morelull: [['Shiinotic', 24]], salandit: [['Salazzle', 33]],
  stufful: [['Bewear', 27]],
  bounsweet: [['Steenee', 18]], steenee: [['Tsareena', 28]],
  wimpod: [['Golisopod', 30]], sandygast: [['Palossand', 42]],
  'jangmo-o': [['Hakamo-o', 35]], 'hakamo-o': [['Kommo-o', 45]],
  // Gen 8
  rillaboom: [['G-Max Rillaboom', 100, 'gmax']],
  cinderace: [['G-Max Cinderace', 100, 'gmax']],
  inteleon: [['G-Max Inteleon', 100, 'gmax']],
  skwovet: [['Greedent', 24]],
  rookidee: [['Corvisquire', 18]], corvisquire: [['Corviknight', 38]], corviknight: [['G-Max Corviknight', 100, 'gmax']],
  blipbug: [['Dottler', 10]], dottler: [['Orbeetle', 30]], orbeetle: [['G-Max Orbeetle', 100, 'gmax']],
  nickit: [['Thievul', 18]], gossifleur: [['Eldegoss', 20]],
  wooloo: [['Dubwool', 24]],
  chewtle: [['Drednaw', 22]], drednaw: [['G-Max Drednaw', 100, 'gmax']],
  yamper: [['Boltund', 25]],
  rolycoly: [['Carkol', 18]], carkol: [['Coalossal', 34]], coalossal: [['G-Max Coalossal', 100, 'gmax']],
  applin: [['Flapple', 30], ['Appletun', 30], ['Dipplin', 30]], dipplin: [['Hydrapple', 45]],
  flapple: [['G-Max Flapple', 100, 'gmax']], appletun: [['G-Max Appletun', 100, 'gmax']],
  silicobra: [['Sandaconda', 36]], sandaconda: [['G-Max Sandaconda', 100, 'gmax']],
  arrokuda: [['Barraskewda', 26]],
  toxel: [['Toxtricity', 30]], toxtricity: [['G-Max Toxtricity', 100, 'gmax']],
  sizzlipede: [['Centiskorch', 28]], centiskorch: [['G-Max Centiskorch', 100, 'gmax']],
  clobbopus: [['Grapploct', 35]], sinistea: [['Polteageist', 30]],
  hatenna: [['Hattrem', 32]], hattrem: [['Hatterene', 42]], hatterene: [['G-Max Hatterene', 100, 'gmax']],
  impidimp: [['Morgrem', 32]], morgrem: [['Grimmsnarl', 42]], grimmsnarl: [['G-Max Grimmsnarl', 100, 'gmax']],
  milcery: [['Alcremie', 25]], alcremie: [['G-Max Alcremie', 100, 'gmax']],
  snom: [['Frosmoth', 25]],
  cufant: [['Copperajah', 34]], copperajah: [['G-Max Copperajah', 100, 'gmax']],
  duraludon: [['Archaludon', 40], ['G-Max Duraludon', 100, 'gmax']],
  dreepy: [['Drakloak', 50]], drakloak: [['Dragapult', 60]],
  // Gen 9
  sprigatito: [['Floragato', 16]], floragato: [['Meowscarada', 36]],
  fuecoco: [['Crocalor', 16]], crocalor: [['Skeledirge', 36]],
  quaxly: [['Quaxwell', 16]], quaxwell: [['Quaquaval', 36]],
  lechonk: [['Oinkologne', 18]], tarountula: [['Spidops', 15]],
  nymble: [['Lokix', 24]],
  pawmi: [['Pawmo', 18]], pawmo: [['Pawmot', 32]],
  tandemaus: [['Maushold', 25]], fidough: [['Dachsbun', 26]],
  smoliv: [['Dolliv', 25]], dolliv: [['Arboliva', 35]],
  nacli: [['Naclstack', 24]], naclstack: [['Garganacl', 38]],
  charcadet: [['Armarouge', 30], ['Ceruledge', 30]],
  tadbulb: [['Bellibolt', 30]], wattrel: [['Kilowattrel', 25]],
  maschiff: [['Mabosstiff', 30]], shroodle: [['Grafaiai', 28]],
  bramblin: [['Brambleghast', 30]], toedscool: [['Toedscruel', 30]],
  capsakid: [['Scovillain', 30]], rellor: [['Rabsca', 30]],
  flittle: [['Espathra', 35]],
  tinkatink: [['Tinkatuff', 24]], tinkatuff: [['Tinkaton', 38]],
  wiglett: [['Wugtrio', 26]], finizen: [['Palafin', 38]],
  varoom: [['Revavroom', 40]], glimmet: [['Glimmora', 35]],
  greavard: [['Houndstone', 30]], cetoddle: [['Cetitan', 35]],
  frigibax: [['Arctibax', 35]], arctibax: [['Baxcalibur', 54]],
  gimmighoul: [['Gholdengo', 40]], poltchageist: [['Sinistcha', 30]],
  quilava: [['Typhlosion', 36], ['Hisuian Typhlosion', 36]],
  "galarian farfetch'd": [["Sirfetch'd", 30]],
  "galarian farfetchd": [["Sirfetch'd", 30]]
};

for (const [srcKey, targets] of Object.entries(UNIVERSAL_STAGE_MAP)) {
  const mappedTargets = targets.map(t => {
    const targetName = t[0];
    const minLvl = t[1] || 20;
    const flag = t[2] || '';
    const resolvedTypes = (typeof resolvePokemonTypes === 'function')
      ? resolvePokemonTypes(targetName)
      : ['Normal'];
    return {
      name: targetName,
      minLevel: minLvl,
      types: resolvedTypes,
      bst: flag === 'gmax' || flag === 'mega' ? 600 : (minLvl >= 30 ? 500 : 410),
      mega: flag === 'mega',
      gmax: flag === 'gmax',
      keyMoves: []
    };
  });
  if (!STAGE_TRANSITIONS[srcKey]) {
    STAGE_TRANSITIONS[srcKey] = mappedTargets;
  } else {
    for (const mt of mappedTargets) {
      if (!STAGE_TRANSITIONS[srcKey].some(e => e.name.toLowerCase() === mt.name.toLowerCase())) {
        STAGE_TRANSITIONS[srcKey].push(mt);
      }
    }
  }
}

function isMatchingActualEvoTarget(nameA, nameB) {
  const parseSpec = (rawName) => {
    let s = String(rawName || '')
      .replace(/\s*\(\s*(?:at\s+level\s+\d+|using\b|trade\b|holding\b|with\b|during\b|when\b|if\s+|level\s*up\b|happiness\b|friendship\b|daytime\b|nighttime\b|rain\b|high\b|low\b|(?:male|female)\s+only\b)[^)]*(?:\)|$)\s*/ig, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    s = s.replace(/^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i, '').trim();
    const isGmax = /\bg-?max\b/i.test(s);
    if (isGmax) s = s.replace(/\bg-?max\s+/ig, '').trim();
    const isMega = /\bmega\b/i.test(s);
    let megaXY = '';
    if (isMega) {
      s = s.replace(/\bmega\s+/ig, '').trim();
      const xyM = s.match(/\s+([xy])$/i);
      if (xyM) {
        megaXY = xyM[1].toLowerCase();
        s = s.slice(0, -xyM[0].length).trim();
      }
    }
    const regM = s.match(/\b(alolan|galarian|hisuian|paldean)\b/i);
    const regional = regM ? regM[1].toLowerCase() : '';
    if (regional) {
      s = s.replace(/\b(?:alolan|galarian|hisuian|paldean)\b/ig, ' ').replace(/\s+/g, ' ').trim();
    }
    const formeM = s.match(/\(([^)]+)\)/);
    const forme = formeM ? formeM[1].toLowerCase().replace(/[^a-z0-9]/g, '') : '';
    if (formeM) {
      s = s.replace(/\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    }
    const species = s.toLowerCase().replace(/[^a-z0-9]/g, '');
    return { species, regional, isMega, megaXY, isGmax, forme };
  };
  const a = parseSpec(nameA);
  const b = parseSpec(nameB);
  if (!a.species || !b.species) return false;
  if (a.species !== b.species) return false;
  if (a.regional !== b.regional) return false;
  if (a.isMega !== b.isMega) return false;
  if (a.megaXY !== b.megaXY) return false;
  if (a.isGmax !== b.isGmax) return false;
  if (a.forme && b.forme && a.forme !== b.forme) return false;
  return true;
}

function getEvolveReadyPokemon(userCollection) {
  if (!Array.isArray(userCollection) || userCollection.length === 0) return [];
  const readyList = [];

  for (const poke of userCollection) {
    if (!poke || !poke.name) continue;
    const rawName = String(poke.name).trim();

    // Already a Mega or Gigantamax or Eternamax Pokemon cannot evolve further
    if (/\bMega\s+/i.test(rawName) || /\bG-Max\b/i.test(rawName) || /\bEternamax\b/i.test(rawName)) {
      continue;
    }

    // Strict Ground Truth: If live game DOM verified that this specific Pokemon CANNOT evolve on DelugeRPG, skip it.
    // When poke.canEvolve is undefined (box page not yet viewed on screen), evaluate based on species and level.
    if (poke.canEvolve === false) {
      continue;
    }

    // Exclude untrained wild catches below Level 20 (all wild catches in DelugeRPG are Lv 2-16)
    

    const VARIANT_PREFIX_REGEX = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)(?:\s+|$)/i;
    const cleanNoVariant = rawName.replace(VARIANT_PREFIX_REGEX, '').trim().toLowerCase();
    const baseSpecies = teamEngine.getBaseSpecies(rawName).toLowerCase();
    const isRegional = /\b(?:alolan|galarian|hisuian|paldean)\b/i.test(cleanNoVariant);
    const transitions = isRegional
      ? STAGE_TRANSITIONS[cleanNoVariant]
      : (STAGE_TRANSITIONS[cleanNoVariant] || STAGE_TRANSITIONS[baseSpecies]);
    const fam = findFamily(rawName);

    const branches = [];
    if (transitions && transitions.length > 0) {
      let filteredTransitions = transitions;
      if (rawName.toLowerCase().includes('rapid strike')) {
        filteredTransitions = transitions.filter(t => t.name.toLowerCase().includes('rapid strike'));
      } else if (rawName.toLowerCase().includes('single strike')) {
        filteredTransitions = transitions.filter(t => t.name.toLowerCase().includes('single strike'));
      }
      for (const tr of filteredTransitions) {
        if (tr.name.toLowerCase() === cleanNoVariant || tr.name.toLowerCase() === baseSpecies) continue;
        if (/\bg-?max\b/i.test(tr.name)) continue; // Exclude G-Max Challenge evolutions from Box Evolve list
        const minLvl = (tr.mega || tr.gmax) ? 100 : (tr.minLevel || 1);
        if ((poke.level || 1) < minLvl) {
          continue; // Strict level enforcement: under-leveled Pokemon can NEVER evolve
        }
        branches.push(tr);
      }
    } else if (fam && !isRegional) {
      const isBase = fam.base.toLowerCase() === baseSpecies;
      const isStage = Array.isArray(fam.stages) && fam.stages.some(s => s.toLowerCase() === baseSpecies);
      if (isBase || isStage) {
        let stageIdx = -1;
        if (Array.isArray(fam.stages)) {
          stageIdx = fam.stages.findIndex(s => s.toLowerCase() === baseSpecies);
        }
        if (stageIdx !== -1 && stageIdx < fam.stages.length - 1) {
          const nextStageName = fam.stages[stageIdx + 1];
          const nextTypes = (typeof resolvePokemonTypes === 'function') ? resolvePokemonTypes(nextStageName, userCollection) : ['Normal'];
          let stageMinLvl = 20;
          const trCheck = STAGE_TRANSITIONS[cleanNoVariant] || STAGE_TRANSITIONS[baseSpecies];
          if (trCheck && trCheck[0] && trCheck[0].minLevel) {
            stageMinLvl = (trCheck && trCheck[0] && trCheck[0].minLevel) ? trCheck[0].minLevel : 16;
          }
          if ((poke.level || 1) >= stageMinLvl) {
            branches.push({
              name: nextStageName,
              minLevel: stageMinLvl,
              types: nextTypes,
              bst: 405
            });
          }
        } else {
          for (const br of fam.branches) {
            if (br.name.toLowerCase() === baseSpecies) continue;
            if (/\bg-?max\b/i.test(br.name)) continue; // Exclude G-Max Challenge evolutions from Box Evolve list
            const minLvl = (br.mega || br.gmax) ? 100 : (br.minLevel || 1);
            if ((poke.level || 1) < minLvl) {
              continue; // Strict level enforcement: under-leveled Pokemon can NEVER evolve
            }
            branches.push(br);
          }
        }
      }
    }

    if (Array.isArray(poke.actualEvoTargets) && poke.actualEvoTargets.length > 0) {
      const nonGmaxActual = poke.actualEvoTargets.filter(t => t && !/\bg-?max\b/i.test(t));
      const filteredByActual = branches.filter(br => nonGmaxActual.some(t => isMatchingActualEvoTarget(br.name, t)));
      for (const rawT of nonGmaxActual) {
        if (!filteredByActual.some(br => isMatchingActualEvoTarget(br.name, rawT))) {
          const cleanT = String(rawT).replace(VARIANT_PREFIX_REGEX, '').trim();
          if (cleanT && cleanT.toLowerCase() !== cleanNoVariant) {
            filteredByActual.push({
              name: cleanT,
              minLevel: 1,
              types: (typeof resolvePokemonTypes === 'function') ? resolvePokemonTypes(cleanT, userCollection) : ['Normal'],
              bst: 450,
              mega: /\bmega\b/i.test(cleanT)
            });
          }
        }
      }
      branches.length = 0;
      filteredByActual.forEach(b => branches.push(b));
    }

    if (branches.length > 0) {
      const vMatch = rawName.match(VARIANT_PREFIX_REGEX);
      const pVariant = (poke.variant && String(poke.variant).trim().toLowerCase() !== 'normal')
        ? poke.variant
        : (vMatch ? vMatch[1] : 'Normal');
      const cleanVariant = String(pVariant).trim();
      const normalizedVariant = (cleanVariant.toLowerCase() === 'ghost') ? 'Ghostly' : (cleanVariant.charAt(0).toUpperCase() + cleanVariant.slice(1).toLowerCase());

      const evaluatedBranches = branches.map(br => {
        const fullBranchName = (normalizedVariant !== 'Normal' && !br.name.toLowerCase().startsWith(normalizedVariant.toLowerCase() + ' '))
          ? `${normalizedVariant} ${br.name}`
          : br.name;
        const ownership = checkEvolutionOwnership(fullBranchName, userCollection, normalizedVariant);
        const isBranchMega = Boolean(br.mega) && /\b[XY]\b/i.test(br.name);
        const isDexCaught = Array.isArray(poke.pokedexCaughtTargets) && poke.pokedexCaughtTargets.some(t => isMatchingActualEvoTarget(fullBranchName, t) || isMatchingActualEvoTarget(br.name, t));
        const isDuplicate = Boolean(isDexCaught || (isBranchMega
          ? Boolean(ownership.hasExactOwned)
          : (br.mega
              ? Boolean(ownership.hasMegaOwned || ownership.hasExactOwned)
              : (br.gmax
                  ? Boolean(ownership.hasGmaxOwned || ownership.hasExactOwned)
                  : Boolean(ownership.hasExactOwned)))));

        // Combine current equipped moves and branch key moves for best 4 attacks evaluation
        const currentMoves = Array.isArray(poke.moves) ? poke.moves.map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : ''))).filter(Boolean) : [];
        const evolutionMoves = Array.isArray(br.keyMoves) ? br.keyMoves : [];
        const moveAnalysis = evaluateEvolutionMoveSelection(br.name, {
          currentMoves,
          evolutionMoves
        }, userCollection);

        return {
          name: br.name,
          fullName: fullBranchName,
          types: br.types || ['Normal'],
          bst: br.bst || 500,
          mega: Boolean(br.mega),
          gmax: Boolean(br.gmax || /\bg-?max\b/i.test(br.name)),
          minLevel: br.minLevel || 1,
          isDuplicate,
          status: isDuplicate ? 'DUPLICATE_BLOCKED' : 'NEW_UNIQUE',
          ownership,
          keyMoves: evolutionMoves,
          moveAnalysis
        };
      });

      const gmaxPrereq = checkGmaxPrerequisite(poke, userCollection, normalizedVariant);

      // Best branch priority: prioritize new unique branches, then higher BST
      evaluatedBranches.sort((a, b) => {
        if (!a.isDuplicate && b.isDuplicate) return -1;
        if (a.isDuplicate && !b.isDuplicate) return 1;
        return (b.bst || 500) - (a.bst || 500);
      });

      const hasUnique = evaluatedBranches.some(b => !b.isDuplicate);
      const bestBranch = evaluatedBranches[0];

      // G-Max Precedence Rule: G-Max evolutions require G-Max Challenge (never direct modal evolution).
      // Hold base Pokemon for G-Max Challenge when G-Max form is unowned and only <= 1 base copy exists.
      const isBlockedForGmax = Boolean(gmaxPrereq.isBlockedForGmax);
      const isAllowed = hasUnique && !isBlockedForGmax;

      readyList.push({
        id: poke.id || '',
        name: rawName,
        variant: poke.variant || 'Normal',
        level: poke.level || 1,
        types: poke.types || resolvePokemonTypes(poke, userCollection),
        moves: poke.moves || [],
        sprite: poke.sprite || '',
        inTeam: Boolean(poke.inTeam),
        canEvolve: Boolean(poke.canEvolve),
        hasUnique: isAllowed,
        isBlockedForGmax,
        gmaxTarget: gmaxPrereq.gmaxTarget,
        blockReason: gmaxPrereq.blockReason,
        status: isBlockedForGmax ? 'BLOCKED_FOR_GMAX' : (hasUnique ? 'ALLOWED' : 'BLOCKED'),
        bestBranch,
        branches: evaluatedBranches
      });
    }
  }

  // Sort list: Uniques first, then higher level
  readyList.sort((a, b) => {
    if (a.hasUnique && !b.hasUnique) return -1;
    if (!a.hasUnique && b.hasUnique) return 1;
    return (b.level || 1) - (a.level || 1);
  });

  return readyList;
}

function getBoxPokemonMovesCollection(userCollection, filterMode = 'ALL') {
  if (!Array.isArray(userCollection) || userCollection.length === 0) return [];
  const list = [];

  for (const poke of userCollection) {
    if (!poke || !poke.name) continue;
    const rawName = String(poke.name).trim();

    if (filterMode === 'MEGAS' && !teamEngine.isActualMegaEvolution(rawName) && !teamEngine.isAlreadyGmax(rawName)) {
      continue;
    }

    if (filterMode === 'TEAM' && !poke.inTeam) {
      continue;
    }

    const types = resolvePokemonTypes(poke, userCollection);
    const currentMoves = Array.isArray(poke.moves) ? poke.moves.map(m => (typeof m === 'string' ? m : (m && m.name ? m.name : ''))).filter(Boolean) : [];
    const moveAnalysis = recommendOptimalMoves(poke, currentMoves, userCollection);
    const currentCritiques = moveAnalysis.moveCritique || [];
    const hasFlaws = currentCritiques.length > 0;

    let moveStatus = 'OPTIMAL';
    if (hasFlaws) {
      moveStatus = 'NEEDS_OPTIMIZATION';
    } else if (currentMoves.length > 0) {
      const equippedResolved = currentMoves.map(m => teamEngine.resolveMove(m));
      const hasWeakMove = equippedResolved.some(m => m.power > 0 && m.power <= 60 && !m.isPriority);
      const equippedTypes = new Set(equippedResolved.map(m => String(m.type || '').toLowerCase()).filter(Boolean));
      const missingStab = types.some(t => !equippedTypes.has(String(t).toLowerCase()));
      const hasDuplicateType = equippedTypes.size < equippedResolved.length;
      const eqAvgPwr = equippedResolved.reduce((acc, m) => acc + (m.power || 0), 0) / equippedResolved.length;
      const optMoves = moveAnalysis.optimalMoves || [];
      const optAvgPwr = optMoves.length > 0
        ? optMoves.reduce((acc, m) => acc + (m.power || 0), 0) / optMoves.length
        : eqAvgPwr;
      if (hasWeakMove || missingStab || hasDuplicateType || (optAvgPwr - eqAvgPwr) >= 25) {
        moveStatus = 'CAN_IMPROVE';
      }
    }

    if (filterMode === 'FLAWED' && moveStatus !== 'NEEDS_OPTIMIZATION') {
      continue;
    }

    list.push({
      id: poke.id || '',
      name: rawName,
      variant: poke.variant || 'Normal',
      level: poke.level || 100,
      types: types,
      sprite: poke.sprite || '',
      inTeam: Boolean(poke.inTeam),
      currentMoves: currentMoves,
      optimalMoves: moveAnalysis.optimalMoves,
      moveCritique: currentCritiques,
      moveStatus: moveStatus,
      flawsCount: currentCritiques.length,
      changeMoveUrl: poke.id ? `/pokemon/change_attack/${poke.id}` : null
    });
  }

  // Sort: Needs optimization first, then can improve, then name
  list.sort((a, b) => {
    if (a.moveStatus === 'NEEDS_OPTIMIZATION' && b.moveStatus !== 'NEEDS_OPTIMIZATION') return -1;
    if (a.moveStatus !== 'NEEDS_OPTIMIZATION' && b.moveStatus === 'NEEDS_OPTIMIZATION') return 1;
    if (a.moveStatus === 'CAN_IMPROVE' && b.moveStatus === 'OPTIMAL') return -1;
    if (a.moveStatus === 'OPTIMAL' && b.moveStatus === 'CAN_IMPROVE') return 1;
    return a.name.localeCompare(b.name);
  });

  return list;
}

function getMegaPokemonCollection(userCollection) {
  return getBoxPokemonMovesCollection(userCollection, 'MEGAS');
}

function getDuplicatePokemonGroups(userCollection) {
  if (!Array.isArray(userCollection) || userCollection.length === 0) return [];
  const VAR_RE = /^(normal|shiny|metallic|ghostly|ghost|dark|shadow|mirage|chrome|negative|retro)\s+/i;
  const canonicalDupeKey = (p) => {
    let raw = String((p && p.name) || '').replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    let variant = (p && p.variant && String(p.variant).trim()) ? String(p.variant).trim().toLowerCase() : '';
    const vm = raw.match(VAR_RE);
    if (vm) {
      if (!variant || variant === 'normal') variant = vm[1].toLowerCase();
      raw = raw.slice(vm[0].length).trim();
    }
    if (!variant) variant = 'normal';
    if (variant === 'ghost') variant = 'ghostly';

    let tier = 'std';
    if (/^(?:g-?max|gigantamax)\s+/i.test(raw)) {
      tier = 'gmax';
      raw = raw.replace(/^(?:g-?max|gigantamax)\s+/i, '').trim();
    } else if (/^mega\s+/i.test(raw)) {
      raw = raw.replace(/^mega\s+/i, '').trim();
      const xym = raw.match(/\s+([xy])$/i);
      tier = xym ? ('mega_' + xym[1].toLowerCase()) : 'mega';
      if (xym) raw = raw.slice(0, -xym[0].length).trim();
    }

    const regM = raw.match(/\b(alolan|galarian|hisuian|paldean)\b/i);
    const regional = regM ? regM[1].toLowerCase() : '';
    if (regional) raw = raw.replace(/\b(?:alolan|galarian|hisuian|paldean)\b/ig, ' ').replace(/\s+/g, ' ').trim();

    const formeM = raw.match(/\(([^)]+)\)/);
    const forme = formeM ? formeM[1].toLowerCase().replace(/[^a-z0-9]/g, '') : '';
    if (formeM) raw = raw.replace(/\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

    const species = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!species) return '';
    return `${variant}|${tier}|${regional}|${species}|${forme}`;
  };

  const map = new Map();
  for (let i = 0; i < userCollection.length; i++) {
    const p = userCollection[i];
    if (!p || !p.name) continue;
    const key = canonicalDupeKey(p);
    if (!key) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push({ raw: p, boxIndex: i });
  }

  const groups = [];
  for (const [key, entries] of map.entries()) {
    if (entries.length < 2) continue;
    const copies = entries.map(({ raw, boxIndex }) => {
      const types = (Array.isArray(raw.types) && raw.types.length > 0)
        ? raw.types
        : resolvePokemonTypes(raw, userCollection);
      const moves = Array.isArray(raw.moves) ? raw.moves : [];
      let moveScore = 0;
      for (let mIdx = 0; mIdx < moves.length; mIdx++) {
        const mName = typeof moves[mIdx] === 'string' ? moves[mIdx] : (moves[mIdx] && moves[mIdx].name ? moves[mIdx].name : '');
        if (!mName) continue;
        const resolved = (teamEngine && typeof teamEngine.resolveMove === 'function')
          ? teamEngine.resolveMove(mName)
          : { type: 'Normal', power: 0 };
        const pwr = (resolved && typeof resolved.power === 'number') ? resolved.power : 0;
        const isStab = types.some(t => String(t || '').toLowerCase() === String((resolved && resolved.type) || '').toLowerCase());
        moveScore += isStab ? Math.round(pwr * 1.5) : pwr;
      }
      const expNum = parseInt(String(raw.exp || '0').replace(/[^0-9]/g, ''), 10) || 0;
      return {
        id: raw.id || '',
        name: raw.name || '',
        variant: raw.variant || 'Normal',
        level: raw.level || 1,
        exp: raw.exp || '0',
        expNum,
        types,
        moves,
        moveScore,
        inTeam: Boolean(raw.inTeam),
        sprite: raw.sprite || '',
        canEvolve: Boolean(raw.canEvolve),
        evolveUrl: raw.evolveUrl || null,
        _boxIndex: boxIndex
      };
    });

    copies.sort((a, b) => {
      if (Boolean(b.inTeam) !== Boolean(a.inTeam)) return b.inTeam ? 1 : -1;
      if ((b.level || 1) !== (a.level || 1)) return (b.level || 1) - (a.level || 1);
      if (b.expNum !== a.expNum) return b.expNum - a.expNum;
      if (b.moveScore !== a.moveScore) return b.moveScore - a.moveScore;
      return a._boxIndex - b._boxIndex;
    });

    copies.forEach((c, idx) => {
      c.dupeRole = idx === 0 ? 'KEEP' : 'EXTRA';
      if (idx > 0) c.extraIndex = idx;
    });

    groups.push({
      key,
      displayName: copies[0].name,
      variant: copies[0].variant || 'Normal',
      sprite: (copies.find(c => c.sprite) || copies[0]).sprite || '',
      types: (copies[0].types && copies[0].types.length > 0) ? copies[0].types : resolvePokemonTypes(copies[0], userCollection),
      count: copies.length,
      extraCount: copies.length - 1,
      copies
    });
  }

  groups.sort((a, b) => {
    if (b.extraCount !== a.extraCount) return b.extraCount - a.extraCount;
    const lvDiff = ((b.copies[0] && b.copies[0].level) || 1) - ((a.copies[0] && a.copies[0].level) || 1);
    if (lvDiff !== 0) return lvDiff;
    return String(a.displayName || '').localeCompare(String(b.displayName || ''));
  });

  return groups;
}

module.exports = {
  EVOLUTION_FAMILIES,
  TOP_STAB_MOVES,
  WEAKNESS_COVERAGE_MAP,
  SPECIES_DEFAULT_TYPES,
  STAGE_TRANSITIONS,
  CANONICAL_SPECIES_MOVES,
  resolvePokemonTypes,
  findFamily,
  checkEvolutionOwnership,
  analyzeEvolutionPath,
  recommendOptimalMoves,
  evaluateEvolutionMoveSelection,
  getEvolveReadyPokemon,
  getBoxPokemonMovesCollection,
  getMegaPokemonCollection,
  getDuplicatePokemonGroups,
  formatEvolutionCard,
  formatMovesetCard,
  checkGmaxPrerequisite,
  getGmaxFormForSpecies,
  evaluateOwnershipAndMegaEquivalence: teamEngine.evaluateOwnershipAndMegaEquivalence
};
