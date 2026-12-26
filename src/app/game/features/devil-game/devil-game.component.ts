import { Point } from '@angular/cdk/drag-drop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { NgOptimizedImage } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { ButtonComponent } from '../../../shared/components/button/button.component';
import { PlayerCircle } from '../../../shared/layout/players-circle';

/** The score of the storyteller (author of the app), for others to beat */
const STORYTELLER_SCORE = 20;
const HIGH_SCORE_STORAGE_KEY = 'botc-devil-game-high-score';

const START_DELAY = 1500;
const DEVIL_VISIBLE_DURATION = 1300;
const DEVIL_HIDDEN_DURATION = 500;
const PUNCHES_PER_LEVEL = 5;
const LEVEL_SPEED_UP = 1.3;

export type DevilGameData = {
  /** Circles of the players on the screen, the devil pops up from them */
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

  phase = signal<'ready' | 'playing' | 'over'>('ready');
  score = signal(0);
  highScore = signal(this.loadHighScore());
  isNewHighScore = signal(false);
  gameOverReason = signal('');

  devilCircle = signal<number | null>(null);
  punchedCircle = signal<number | null>(null);

  speed = computed(
    () => LEVEL_SPEED_UP ** Math.floor(this.score() / PUNCHES_PER_LEVEL)
  );

  private lastDevilCircle: number | null = null;
  private timeoutId?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timeoutId));
    this.schedule(() => {
      this.phase.set('playing');
      this.showDevil();
    }, START_DELAY);
  }

  /** Circle is null when the punch is outside of all circles */
  punch(circle: number | null) {
    // Punches without a devil on the screen are ignored, so a double tap is not a miss
    if (this.devilCircle() === null) {
      return;
    }
    if (circle !== this.devilCircle()) {
      this.endGame('You missed!');
      return;
    }

    this.score.update(score => score + 1);
    this.punchedCircle.set(circle);
    this.devilCircle.set(null);
    this.schedule(() => this.showDevil(), DEVIL_HIDDEN_DURATION / this.speed());
  }

  private showDevil() {
    const circles = this.data.circles
      .map((_, index) => index)
      .filter(index => index !== this.lastDevilCircle);
    const circle = circles[Math.floor(Math.random() * circles.length)];
    this.lastDevilCircle = circle;
    this.punchedCircle.set(null);
    this.devilCircle.set(circle);
    this.schedule(
      () => this.endGame('The devil got away!'),
      DEVIL_VISIBLE_DURATION / this.speed()
    );
  }

  private endGame(reason: string) {
    clearTimeout(this.timeoutId);
    this.devilCircle.set(null);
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
