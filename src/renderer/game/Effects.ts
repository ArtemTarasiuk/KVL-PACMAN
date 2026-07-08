/**
 * Lightweight transient visual effects (dot-collection pops and floating score
 * popups). Holds only data + timing here; the actual drawing lives in
 * GameRenderer, keeping logic separate from rendering.
 */

export interface RingParticle {
  x: number
  y: number
  age: number
  life: number
  radius: number
  color: string
}

export interface ScorePopup {
  x: number
  y: number
  age: number
  life: number
  text: string
}

export interface SparkParticle {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
  color: string
  gravity: number
}

export class EffectsManager {
  private rings: RingParticle[] = []
  private popups: ScorePopup[] = []
  private sparks: SparkParticle[] = []
  private sparkPool: SparkParticle[] = []
  private readonly maxSparks = 220

  /** Expanding ring, e.g. when a dot or orb is collected. */
  spawnRing(x: number, y: number, radius = 12, color = '#cfe3ff'): void {
    this.rings.push({ x, y, age: 0, life: 0.4, radius, color })
  }

  /** Floating "+points" text, e.g. when an enemy is eaten. */
  spawnScorePopup(x: number, y: number, text: string): void {
    this.popups.push({ x, y, age: 0, life: 0.9, text })
  }

  /** Small directional burst for regular dot pickups. */
  spawnDotBurst(x: number, y: number): void {
    this.emitSparks(x, y, 6, '#9cc8ff', 46, 92, 0.32, 2.1)
  }

  /** Brighter and longer burst used for power orb collection moments. */
  spawnPowerBurst(x: number, y: number): void {
    this.emitSparks(x, y, 12, '#7bb8ff', 70, 150, 0.52, 2.6)
  }

  /** Punchy burst with warm highlights for enemy captures. */
  spawnEnemyBurst(x: number, y: number): void {
    this.emitSparks(x, y, 10, '#ffd78f', 62, 130, 0.46, 2.2)
  }

  /** Celebratory burst for bonus item collection. */
  spawnBonusBurst(x: number, y: number): void {
    this.emitSparks(x, y, 14, '#c7a5ff', 72, 165, 0.58, 2.8)
  }

  /** Short red shock burst when the player loses a life. */
  spawnLifeLostBurst(x: number, y: number): void {
    this.emitSparks(x, y, 16, '#ff8f8f', 84, 195, 0.62, 3.4)
  }

  update(dt: number): void {
    // In-place compaction avoids per-frame array allocations.
    EffectsManager.advance(this.rings, dt)
    EffectsManager.advance(this.popups, dt)

    let sparkWrite = 0
    for (let i = 0; i < this.sparks.length; i++) {
      const spark = this.sparks[i]
      spark.age += dt
      if (spark.age >= spark.life) {
        this.sparkPool.push(spark)
        continue
      }
      spark.x += spark.vx * dt
      spark.y += spark.vy * dt
      spark.vy += spark.gravity * dt
      this.sparks[sparkWrite++] = spark
    }
    this.sparks.length = sparkWrite
  }

  private static advance<T extends { age: number; life: number }>(arr: T[], dt: number): void {
    let write = 0
    for (let read = 0; read < arr.length; read++) {
      const item = arr[read]
      item.age += dt
      if (item.age < item.life) {
        arr[write++] = item
      }
    }
    arr.length = write
  }

  clear(): void {
    this.rings.length = 0
    this.popups.length = 0
    while (this.sparks.length > 0) {
      const spark = this.sparks.pop()
      if (spark) this.sparkPool.push(spark)
    }
  }

  get ringParticles(): readonly RingParticle[] {
    return this.rings
  }

  get scorePopups(): readonly ScorePopup[] {
    return this.popups
  }

  get sparkParticles(): readonly SparkParticle[] {
    return this.sparks
  }

  private emitSparks(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    life: number,
    gravity: number
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= this.maxSparks) return
      const spark = this.sparkPool.pop() ?? {
        x,
        y,
        vx: 0,
        vy: 0,
        age: 0,
        life,
        size: 2,
        color,
        gravity
      }

      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.45
      const speed = speedMin + Math.random() * (speedMax - speedMin)

      spark.x = x
      spark.y = y
      spark.vx = Math.cos(angle) * speed
      spark.vy = Math.sin(angle) * speed
      spark.age = 0
      spark.life = life * (0.8 + Math.random() * 0.35)
      spark.size = 1.8 + Math.random() * 1.7
      spark.color = color
      spark.gravity = gravity

      this.sparks.push(spark)
    }
  }
}
