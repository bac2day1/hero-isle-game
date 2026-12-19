// Only game and lab dependencies belong here. The artist's catalog stays local.
const models = `
Barbarian Chewy_MiniBoss Druid Engineer Farmer_A Farmer_B FrostGolem Helper_A Helper_B
Knight Mage MagicalGirl Marksman Necromancer Ninja Paladin Ranger Robot_One Rogue Rogue_Hooded
Skeleton_Golem Skeleton_Mage Skeleton_Minion Skeleton_Rogue Skeleton_Warrior Vampire Witch
bowcaster chewy/classic-fur chewy/cursed-wood chewy/elder-silverback
anim/Rig_Large_CombatMelee anim/Rig_Large_General anim/Rig_Large_MovementAdvanced
anim/Rig_Large_MovementBasic anim/Rig_Large_Simulation
anim/Rig_Medium_CombatMelee anim/Rig_Medium_CombatRanged anim/Rig_Medium_General
anim/Rig_Medium_MovementAdvanced anim/Rig_Medium_MovementBasic anim/Rig_Medium_Simulation
anim/Rig_Medium_Special anim/Rig_Medium_Tools
`;

const props = `
Copper_Nugget_Large Copper_Nuggets Gold_Nugget_Large Gold_Nuggets Iron_Nugget_Large Iron_Nuggets
Silver_Nugget_Large Silver_Nuggets Stone_Bricks_Stack_Large Stone_Chunks_Large Wood_Log_Stack
Gem_Large Gem_Medium Gem_Small Gems_Chest Gems_Pile_Large Gems_Pile_Small
Skeleton_Axe Skeleton_Blade Skeleton_Dagger Skeleton_Mace Skeleton_Scythe
Skeleton_Shield_Small_A Skeleton_Shield_Small_B Skeleton_Staff
arch_gate arrow_bow arrow_crossbow axe_1handed axe_2handed
banner_blue_full banner_green_full banner_red_full banner_yellow_full barrel_large bow_withString
building_castle_blue building_castle_yellow building_destroyed building_dirt building_home_A_blue
building_scaffolding building_shrine_yellow building_tower_A_blue building_tower_A_red
building_tower_B_blue building_tower_B_yellow building_tower_base_blue building_tower_base_yellow
building_tower_cannon_blue building_tower_cannon_green building_tower_cannon_red
building_tower_catapult_blue building_tower_catapult_yellow building_townhall_blue
building_watchtower_blue building_watchtower_red building_well_blue building_workshop_blue
cart catapult_blue_full chest_large cloud_big cloud_small coin coin_stack_small crate_A_big
crossbow_2handed dagger druid_staff fence_wood_straight flag_blue flag_red gravestone hammer haybale
hex_coast_A hex_coast_A_waterless hex_coast_B hex_coast_C hex_coast_D hex_coast_E
hex_grass hex_grass_bottom hex_grass_sloped_low
hex_river_A hex_river_A_curvy hex_river_B hex_river_C hex_river_D hex_river_E hex_river_F
hex_river_G hex_river_H hex_river_I hex_river_J hex_river_K hex_river_L
hex_river_crossing_A hex_river_crossing_B
hex_river_mouth_A_bb hex_river_mouth_A_bs hex_river_mouth_A_sb hex_river_mouth_A_ss
hex_river_mouth_Bm_bb hex_river_mouth_Bm_bs hex_river_mouth_Bm_sb hex_river_mouth_Bm_ss
hex_river_mouth_Bp_bb hex_river_mouth_Bp_bs hex_river_mouth_Bp_sb hex_river_mouth_Bp_ss
hex_road_A hex_road_A_sloped_low hex_road_B hex_road_C hex_road_D hex_road_E hex_road_F
hex_road_G hex_road_K hex_road_L hex_road_M hex_water hills_A_trees hills_B_trees hills_C_trees
mountain_A mountain_A_grass mountain_A_grass_trees mountain_B mountain_B_grass mountain_B_grass_trees
mountain_C mountain_C_grass mountain_C_grass_trees
paladin_hammer pickaxe projectile_cannonball projectile_catapult
rock_single_A rock_single_B rock_single_C rock_single_D rock_single_E sack
shield_badge_color shield_round_color ship_red_full spellbook_closed spellbook_open staff
sword_1handed sword_2handed tent torch_lit tree_single_A tree_single_B trees_A_cut
trees_A_large trees_A_medium trees_A_small trees_B_large trees_B_medium trees_B_small
wall_corner_A_inside wall_corner_A_outside wall_corner_B_inside wall_corner_B_outside
wall_straight wand waterlily_A waterlily_B wheelbarrow
`;

const textures = `
barbarian_texture druid_texture dungeon_texture halloweenbits_texture knight_texture mage_texture
paladin_texture_A ranger_texture resource_bits_texture rogue_texture skeleton_texture_A
hexagons_medieval hexagons_medieval_Fall hexagons_medieval_Summer hexagons_medieval_Winter
`;

export const gameArt = new Set([
  ...models.trim().split(/\s+/).map((name) => `${name}.glb`),
  ...props.trim().split(/\s+/).flatMap((name) => [`${name}.gltf`, `${name}.bin`]),
  ...textures.trim().split(/\s+/).map((name) => `${name}.png`),
]);
