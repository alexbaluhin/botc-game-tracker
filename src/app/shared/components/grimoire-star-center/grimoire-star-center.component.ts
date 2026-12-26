import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DevilPictogramComponent } from '../devil-pictogram/devil-pictogram.component';
import { Star, stars } from './stars';

const SEQUENCE_LENGTH = 5;
const TWINKLING_DURATION = 10_000;
// Should be longer than the fade transition of the stars
const DARK_DURATION = 800;
const LIT_STAR_DURATION = 900;
// Should be longer than the move transition of the stars
const GATHERING_DURATION = 1700;
const DRAWING_DURATION = 1300;
const BURNING_DURATION = 3000;
// The next screen covers the stars during this time
const BURNT_DURATION = 1000;

type Phase =
  | 'twinkling'
  | 'fading'
  | 'sequence'
  | 'gathering'
  | 'drawing'
  | 'burning'
  | 'burnt';

@Component({
  selector: 'app-grimoire-star-center',
  imports: [NgTemplateOutlet, DevilPictogramComponent],
  templateUrl: './grimoire-star-center.component.html',
  styleUrl: './grimoire-star-center.component.scss',
  host: {
    '[class.above-tokens]': 'isAboveTokens()',
  },
})
export class GrimoireStarCenterComponent {
  // Whether the stars can be caught during the sequence
  catchable = input<boolean>(false);
  /** All stars were caught, turned into a devil and burned */
  devilSummoned = output<void>();

  readonly stars = stars;

  phase = signal<Phase>('twinkling');
  isDark = computed(() => ['fading', 'sequence'].includes(this.phase()));
  isDevil = computed(() =>
    ['gathering', 'drawing', 'burning', 'burnt'].includes(this.phase())
  );
  isPictogramDrawn = computed(() =>
    ['drawing', 'burning', 'burnt'].includes(this.phase())
  );
  isBurning = computed(() => ['burning', 'burnt'].includes(this.phase()));
  isAboveTokens = computed(
    () => this.isDevil() || (this.catchable() && this.phase() === 'sequence')
  );
  litStar = signal<number | null>(null);
  isLitStarCaught = signal(false);

  private caughtStarsCount = 0;

  private timeoutId?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timeoutId));
    this.startTwinkling();
  }

  catchLitStar() {
    if (this.isLitStarCaught()) {
      return;
    }
    this.isLitStarCaught.set(true);
    this.caughtStarsCount++;
  }

  private startTwinkling() {
    this.phase.set('twinkling');
    this.schedule(() => this.fadeOut(), TWINKLING_DURATION);
  }

  private fadeOut() {
    this.phase.set('fading');
    this.schedule(() => {
      this.phase.set('sequence');
      this.caughtStarsCount = 0;
      this.playSequence(this.getRandomStars());
    }, DARK_DURATION);
  }

  private playSequence([star, ...restStars]: Star[]) {
    this.isLitStarCaught.set(false);
    if (star === undefined) {
      this.litStar.set(null);
      this.schedule(() => {
        if (this.caughtStarsCount === SEQUENCE_LENGTH) {
          this.summonDevil();
        } else {
          this.startTwinkling();
        }
      }, DARK_DURATION);
      return;
    }
    this.litStar.set(star.id);
    this.schedule(() => this.playSequence(restStars), LIT_STAR_DURATION);
  }

  private summonDevil() {
    this.phase.set('gathering');
    this.schedule(() => {
      this.phase.set('drawing');
      this.schedule(() => {
        this.phase.set('burning');
        this.schedule(() => {
          this.phase.set('burnt');
          this.devilSummoned.emit();
          this.schedule(() => this.startTwinkling(), BURNT_DURATION);
        }, BURNING_DURATION);
      }, DRAWING_DURATION);
    }, GATHERING_DURATION);
  }

  private getRandomStars() {
    const stars = [...this.stars];
    for (let i = stars.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [stars[i], stars[j]] = [stars[j], stars[i]];
    }
    return stars.slice(0, SEQUENCE_LENGTH);
  }

  private schedule(callback: () => void, delay: number) {
    this.timeoutId = setTimeout(callback, delay);
  }
}
