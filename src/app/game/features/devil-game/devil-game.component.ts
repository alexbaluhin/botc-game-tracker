import { Point } from '@angular/cdk/drag-drop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { NgOptimizedImage } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { ButtonComponent } from '../../../shared/components/button/button.component';
import { PlayerCircle } from '../../../shared/layout/players-circle';

/** The score of the storyteller (author of the app), for others to beat */
const STORYTELLER_SCORE = 36;
const HIGH_SCORE_STORAGE_KEY = 'botc-devil-game-high-score';

const START_DELAY = 1500;
const VISIBLE_DURATION = 1300;
const HIDDEN_DURATION = 500;
const PUNCHES_PER_LEVEL = 5;
const LEVEL_SPEED_UP = 1.15;

const FARMER_PENALTY = 2;
const SAD_FARMER_DURATION = 1600;
// Chances of the farmer to pop up instead of the devil and together with the devil
const FARMER_ALONE_CHANCE = 0.2;
const FARMER_WITH_DEVIL_CHANCE = 0.3;

export type DevilGameData = {
  /** Circles of the players on the screen, the devil and the farmer pop up from them */
  circles: PlayerCircle[];
  center: Point;
};

/** Secret Whac-A-Mole game with a devil in the circles of the players */
@Component({
  selector: 'app-devil-game',
  imports: [ButtonComponent, NgOptimizedImage],
  templateUrl: './devil-game.component.html',
  styleUrl: './devil-game.component.scss',
  host: {
    '(pointerdown)': 'punch(null)',
    '[style.--speed]': 'speed()',
  },
})
export class DevilGameComponent {
  dialogRef = inject<DialogRef<void>>(DialogRef);
  data = inject<DevilGameData>(DIALOG_DATA);

  readonly storytellerScore = STORYTELLER_SCORE;
  readonly farmerPenalty = FARMER_PENALTY;

  phase = signal<'ready' | 'playing' | 'over'>('ready');
  score = signal(0);
  highScore = signal(this.loadHighScore());
  isNewHighScore = signal(false);
  gameOverReason = signal('');

  devilCircle = signal<number | null>(null);
  punchedDevilCircle = signal<number | null>(null);
  farmerCircle = signal<number | null>(null);
  /** Punched farmers stay for a while, the game goes on in the other circles */
  sadFarmerCircles = signal<number[]>([]);

  /** Unlike the score it never goes down, so punching the farmer does not slow down the game */
  private devilPunches = signal(0);
  speed = computed(
    () => LEVEL_SPEED_UP ** Math.floor(this.devilPunches() / PUNCHES_PER_LEVEL)
  );

  private lastCircles: (number | null)[] = [];
  private timeoutId?: ReturnType<typeof setTimeout>;
  private sadFarmerTimeoutIds: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() =>
      [this.timeoutId, ...this.sadFarmerTimeoutIds].forEach(clearTimeout)
    );
    this.schedule(() => {
      this.phase.set('playing');
      this.startRound(true);
    }, START_DELAY);
  }

  /** Circle is null when the punch is outside of all circles */
  punch(circle: number | null) {
    if (circle !== null && circle === this.farmerCircle()) {
      this.punchFarmer(circle);
      return;
    }
    // Punches without a devil on the screen are ignored, so a double tap is not a miss
    if (
      this.devilCircle() === null ||
      (circle !== null && this.sadFarmerCircles().includes(circle))
    ) {
      return;
    }
    if (circle !== this.devilCircle()) {
      this.endGame('You missed!');
      return;
    }

    this.score.update(score => score + 1);
    this.devilPunches.update(punches => punches + 1);
    this.punchedDevilCircle.set(circle);
    this.endRound();
  }

  private punchFarmer(circle: number) {
    this.score.update(score => Math.max(0, score - FARMER_PENALTY));
    this.farmerCircle.set(null);
    this.sadFarmerCircles.update(circles => [...circles, circle]);
    this.sadFarmerTimeoutIds.push(
      setTimeout(
        () =>
          this.sadFarmerCircles.update(circles =>
            circles.filter(sadCircle => sadCircle !== circle)
          ),
        SAD_FARMER_DURATION
      )
    );
    // The devil is still there to be punched
    if (this.devilCircle() === null) {
      this.endRound();
    }
  }

  private startRound(isDevilOnly = false) {
    const random = isDevilOnly ? 1 : Math.random();
    const isFarmerAlone = random < FARMER_ALONE_CHANCE;
    const withFarmer = random < FARMER_ALONE_CHANCE + FARMER_WITH_DEVIL_CHANCE;

    const devil = isFarmerAlone
      ? null
      : (this.pickCircle(this.lastCircles) ?? this.pickCircle([]));
    const farmer = withFarmer
      ? this.pickCircle([...this.lastCircles, devil])
      : null;
    this.lastCircles = [devil, farmer];

    this.punchedDevilCircle.set(null);
    this.devilCircle.set(devil);
    this.farmerCircle.set(farmer);

    this.schedule(() => {
      if (this.devilCircle() === null) {
        this.endRound();
      } else {
        this.endGame('The devil got away!');
      }
    }, VISIBLE_DURATION / this.speed());
  }

  private endRound() {
    this.hideAll();
    this.schedule(() => this.startRound(), HIDDEN_DURATION / this.speed());
  }

  private hideAll() {
    this.devilCircle.set(null);
    this.farmerCircle.set(null);
  }

  private pickCircle(excludedCircles: (number | null)[]): number | null {
    const circles = this.data.circles
      .map((_, index) => index)
      .filter(
        index =>
          !excludedCircles.includes(index) &&
          !this.sadFarmerCircles().includes(index)
      );
    return circles[Math.floor(Math.random() * circles.length)] ?? null;
  }

  private endGame(reason: string) {
    clearTimeout(this.timeoutId);
    this.hideAll();
    this.gameOverReason.set(reason);
    if (this.score() > this.highScore()) {
      this.highScore.set(this.score());
      this.isNewHighScore.set(true);
      window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, `${this.score()}`);
    }
    this.phase.set('over');
  }

  private loadHighScore() {
    return Number(window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY)) || 0;
  }

  /** Replaces the previously scheduled callback */
  private schedule(callback: () => void, delay: number) {
    clearTimeout(this.timeoutId);
    this.timeoutId = setTimeout(callback, delay);
  }
}
