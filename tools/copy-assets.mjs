// Refresh approved game art from the local library. The vendored Three.js build has a local UUID patch.
import fs from 'node:fs';
import path from 'node:path';
import { gameArt } from '../server/game-art.mjs';

const LIB = process.env.KAYKIT_LIB || 'V:/repo/kaykit-library';
const OUT = path.resolve(import.meta.dirname, '..');
const catalog = JSON.parse(fs.readFileSync(`${LIB}/data/catalog.json`, 'utf8'));
const COL = `${LIB}/data/collection`;

const want = [
  ['Hex Grass', 'Hexagon'], ['Hex Road A', 'Hexagon'], ['Hex Water', 'Hexagon'],
  ['Hex Coast A', 'Hexagon'], ['Tree Single A', 'Hexagon'], ['Trees A Medium', 'Hexagon'], ['Trees B Small', 'Hexagon'],
  ['Building Tower Cannon Blue', 'Hexagon'], ['Building Tower Catapult Blue', 'Hexagon'],
  ['Building Tower Cannon Red', 'Hexagon'], ['Building Tower Cannon Green', 'Hexagon'],
  ['Building Castle Blue', 'Hexagon'], ['Building Watchtower Blue', 'Hexagon'],
  ['Projectile Cannonball', 'Hexagon'],
  ['Knight', 'Adventurers'], ['Mage', 'Adventurers'], ['Ranger', 'Adventurers'],
  ['Skeleton Minion', 'Skeletons'], ['Skeleton Warrior', 'Skeletons'], ['Skeleton Rogue', 'Skeletons'],
  ['Skeleton Mage', 'Skeletons'], ['Skeleton Golem', 'Skeletons'],
  ['Gem Small', 'Resource'],
  // FX + animation lab: parts that move (barrel, lid, arm, gate doors), damage states, bosses, casters
  ['Cannon Blue Full', 'Hexagon'], ['Catapult Blue Full', 'Hexagon'], ['Projectile Catapult', 'Hexagon'],
  ['Building Destroyed', 'Hexagon'], ['Building Scaffolding', 'Hexagon'], ['Building Mine Blue', 'Hexagon'],
  ['Building Shrine Blue', 'Hexagon'], ['Building Townhall Blue', 'Hexagon'], ['Wall Straight', 'Hexagon'],
  ['Chest', 'Dungeon'], ['Chest Large', 'Dungeon'], ['Wall Cracked', 'Dungeon'], ['Wall Broken', 'Dungeon'],
  ['Arch Gate', 'Halloween'], ['Gems Chest', 'Resource'], ['Gem Large', 'Resource'], ['Gem Medium', 'Resource'],
  ['Frost Golem', 'Mystery'], ['Witch', 'Mystery'], ['Necromancer', 'Skeletons'],
  ['Barbarian', 'Adventurers'], ['Rogue', 'Adventurers'], ['Engineer', 'Adventurers'],
  // weapons the heroes actually hold (hand slots): bows, crossbows, staves, swords
  ['Bow With String', 'Adventurers'], ['Crossbow 2handed', 'Adventurers'], ['Crossbow 1handed', 'Adventurers'],
  ['Staff', 'Adventurers'], ['Druid Staff', 'Adventurers'], ['Wand', 'Adventurers'],
  ['Sword 1handed', 'Adventurers'], ['Sword 2handed', 'Adventurers'], ['Arrow Bow', 'Adventurers'], ['Arrow Crossbow', 'Adventurers'],
  // melee weapons the skeleton mobs carry
  ['Skeleton Axe', 'Skeletons'], ['Skeleton Blade', 'Skeletons'], ['Skeleton Dagger', 'Skeletons'], ['Skeleton Mace', 'Skeletons'],
  // tower families: every team colour doubles as an upgrade tier
  ...['Blue', 'Green', 'Red', 'Yellow'].flatMap((c) => [
    [`Building Tower Cannon ${c}`, 'Hexagon'], [`Building Tower Catapult ${c}`, 'Hexagon'], [`Building Watchtower ${c}`, 'Hexagon'],
    [`Building Tower A ${c}`, 'Hexagon'], [`Building Tower B ${c}`, 'Hexagon'], [`Building Tower Base ${c}`, 'Hexagon'],
    [`Building Archeryrange ${c}`, 'Hexagon'], [`Building Shrine ${c}`, 'Hexagon'], [`Building Castle ${c}`, 'Hexagon'],
    [`Cannon ${c} Full`, 'Hexagon'], [`Catapult ${c} Full`, 'Hexagon'], [`Flag ${c}`, 'Hexagon'], [`Banner ${c} Full`, 'Hexagon'],
  ]),
  ['Turret Base', 'Adventurers'], ['Torch Lit', 'Dungeon'], ['Lantern Standing', 'Halloween'], ['Barrel Large', 'Dungeon'],
  ['Skeleton Scythe', 'Skeletons'], ['Skeleton Shield Small A', 'Skeletons'], ['Skeleton Shield Small B', 'Skeletons'], ['Skeleton Staff', 'Skeletons'],
];

const copyFile = (src, dst) => { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); };

for (const [name, pack] of want) {
  const a = catalog.assets.find((x) => x.name === name && x.pack.includes(pack));
  if (!a) { console.warn('missing', name); continue; }
  const src = path.join(COL, a.pack, a.path);
  if (!gameArt.has(path.basename(a.path))) continue;
  const dst = path.join(OUT, 'assets', path.basename(a.path));
  copyFile(src, dst);
  if (src.endsWith('.gltf')) {
    const j = JSON.parse(fs.readFileSync(src, 'utf8'));
    for (const r of [...(j.buffers || []), ...(j.images || [])]) {
      if (!r.uri || r.uri.startsWith('data:')) continue;
      if (!gameArt.has(r.uri)) throw new Error(`Unapproved art dependency: ${r.uri}`);
      copyFile(path.join(path.dirname(src), r.uri), path.join(OUT, 'assets', r.uri));
    }
  }
}

// shared animation sets (same skeleton as every medium-rig hero and enemy)
const animDir = `${COL}/KayKit Character Animations 1.1/Animations/gltf`;
for (const [rig, file] of [['Medium', 'MovementBasic'], ['Medium', 'CombatMelee'], ['Medium', 'General'], ['Medium', 'CombatRanged'], ['Large', 'MovementBasic'], ['Large', 'General']]) {
  copyFile(`${animDir}/Rig_${rig}/Rig_${rig}_${file}.glb`, path.join(OUT, 'assets', 'anim', `Rig_${rig}_${file}.glb`));
}

console.log('done');
