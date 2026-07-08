// Central gameplay tuning constants. Kept separate from cross-cutting types so
// balance can be adjusted without touching logic modules.

/** Player speed in grid cells per second (constant across levels). */
export const PLAYER_SPEED = 6

/** Base enemy speed at level 1 (slower than the player). */
export const ENEMY_BASE_SPEED = 4.4
/** Enemies get slightly faster every level. */
export const ENEMY_SPEED_PER_LEVEL = 0.35
/** Frightened enemies move slower so they can be caught. */
export const ENEMY_FRIGHTENED_SPEED_FACTOR = 0.55
/** Eaten enemies rush back to spawn quickly. */
export const ENEMY_EATEN_SPEED = 9

/** How long Power Mode lasts, in seconds. */
export const POWER_MODE_SECONDS = 8

/** Points for a normal dot. */
export const DOT_POINTS = 10
/** Points for collecting a power orb. */
export const POWER_ORB_POINTS = 50
/** Base value for eating the first enemy in a power cycle (doubles each eat). */
export const ENEMY_EAT_BASE = 200
/** Points for a bonus item. */
export const BONUS_POINTS = 300

/** Starting number of lives. */
export const START_LIVES = 3

/** Bonus item spawn interval bounds, in seconds. */
export const BONUS_MIN_INTERVAL = 20
export const BONUS_MAX_INTERVAL = 40
/** How long a bonus item stays on screen before disappearing, in seconds. */
export const BONUS_VISIBLE_SECONDS = 8

/** Freeze duration after losing a life, in seconds. */
export const LIFE_LOST_FREEZE = 1.2
/** "Ready" countdown before (re)starting play, in seconds. */
export const READY_FREEZE = 1.5
/** How long an eaten enemy waits at spawn before respawning, in seconds. */
export const RESPAWN_WAIT = 2
/** Level-complete banner duration, in seconds. */
export const LEVEL_COMPLETE_SECONDS = 2
