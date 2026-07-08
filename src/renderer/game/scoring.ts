import { ENEMY_EAT_BASE } from './config'

/**
 * Bonus for eating an enemy during Power Mode. The value doubles for each
 * enemy eaten within the same power cycle: 200, 400, 800, 1600, ...
 *
 * @param eatenCount number of enemies already eaten this cycle (0-based)
 */
export function enemyEatBonus(eatenCount: number): number {
  return ENEMY_EAT_BASE * Math.pow(2, eatenCount)
}
