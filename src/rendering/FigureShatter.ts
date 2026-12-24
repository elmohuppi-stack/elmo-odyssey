import * as THREE from 'three';
import type { AnimationsConfig } from '../data/schemas';

type ShatterConfig = AnimationsConfig['shatter'];

interface Piece {
  readonly object: THREE.Object3D;
  readonly baseScale: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly spin: THREE.Vector3;
  age: number;
}

/**
 * Zerfall eines gefallenen Gegners: Die Gelenkteile fliegen als eigene Stücke los, prallen am Boden
 * ab und schrumpfen am Ende. Reine Darstellung, ohne Physik-Engine.
 */
export class FigureShatter {
  private readonly pieces: Piece[] = [];

  constructor(
    private readonly scene: THREE.Object3D,
    private readonly feel: ShatterConfig,
    private readonly floorY: number,
  ) {}

  /**
   * Löst die Teile aus der Figur und setzt sie in die Szene. `parts` bestimmt die Reihenfolge:
   * das erste Teil (Kopf) fliegt am höchsten. `push` ist die Stoßrichtung des letzten Treffers.
   */
  explode(
    parts: readonly THREE.Object3D[],
    push: { readonly x: number; readonly z: number },
  ): void {
    this.scene.updateMatrixWorld(true);
    parts.forEach((part, i) => {
      this.scene.attach(part);
      // Trümmer fliegen nur kurz: ohne Schatten halbieren sich ihre Zeichenaufrufe.
      part.traverse((object) => {
        object.castShadow = false;
      });
      // Gleichmäßig um den Körper verteilt, damit jeder Zerfall gleich aussieht.
      const angle = (i / parts.length) * Math.PI * 2;
      const outX = Math.cos(angle);
      const outZ = Math.sin(angle);
      const up = i === 0 ? 1.4 : 0.8;
      const velocity = new THREE.Vector3(
        push.x * this.feel.pushSpeed + outX * this.feel.pushSpeed * 0.5,
        this.feel.upSpeed * up,
        push.z * this.feel.pushSpeed + outZ * this.feel.pushSpeed * 0.5,
      );
      const spin = new THREE.Vector3(
        (i % 2 === 0 ? 1 : -1) * 7,
        (i % 3) * 3 + 2,
        (i % 2 === 0 ? -1 : 1) * 5,
      );
      this.pieces.push({
        object: part,
        baseScale: part.scale.clone(),
        velocity,
        spin,
        age: 0,
      });
    });
  }

  /** Ein fester Schritt: Schwerkraft, Abprall am Boden, Drehung, Schrumpfen am Ende. */
  update(dt: number): void {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const piece = this.pieces[i];
      if (!piece) continue;
      piece.age += dt;
      if (piece.age >= this.feel.lifetimeSeconds) {
        this.remove(piece);
        this.pieces.splice(i, 1);
        continue;
      }
      const obj = piece.object;
      piece.velocity.y -= this.feel.gravity * dt;
      obj.position.addScaledVector(piece.velocity, dt);
      obj.rotation.x += piece.spin.x * dt;
      obj.rotation.y += piece.spin.y * dt;
      obj.rotation.z += piece.spin.z * dt;
      if (obj.position.y < this.floorY) {
        obj.position.y = this.floorY;
        piece.velocity.y = -piece.velocity.y * this.feel.bounce;
        piece.velocity.x *= 0.6;
        piece.velocity.z *= 0.6;
        piece.spin.multiplyScalar(0.6);
      }
      const left = this.feel.lifetimeSeconds - piece.age;
      const shrink = this.feel.shrinkSeconds;
      const k = shrink > 0 && left < shrink ? Math.max(0, left / shrink) : 1;
      obj.scale.copy(piece.baseScale).multiplyScalar(k);
    }
  }

  /** Entfernt alle Teile aus der Szene (beim Neustart). */
  dispose(): void {
    for (const piece of this.pieces) this.remove(piece);
    this.pieces.length = 0;
  }

  private remove(piece: Piece): void {
    piece.object.removeFromParent();
  }
}
