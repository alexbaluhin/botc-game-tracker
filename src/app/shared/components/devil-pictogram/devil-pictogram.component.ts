import { Component, input } from '@angular/core';

// Corners of the devil outline, flames are spread along it
const OUTLINE = [
  [52, 14],
  [38, 58],
  [72, 118],
  [90, 196],
  [138, 242],
  [186, 196],
  [204, 118],
  [238, 58],
  [224, 14],
  [176, 84],
  [100, 84],
];
const FLAMES_PER_SIDE = 8;

/** Lines between the stars which form a devil, and the fire which burns it */
@Component({
  selector: 'app-devil-pictogram',
  templateUrl: './devil-pictogram.component.html',
  styleUrl: './devil-pictogram.component.scss',
  host: {
    '[class.burning]': 'burning()',
  },
})
export class DevilPictogramComponent {
  burning = input<boolean>(false);

  readonly flames = OUTLINE.flatMap(([x, y], side) => {
    const [nextX, nextY] = OUTLINE[(side + 1) % OUTLINE.length];
    return Array.from({ length: FLAMES_PER_SIDE }, (_, i) => {
      const progress = i / FLAMES_PER_SIDE;
      return {
        x: x + (nextX - x) * progress,
        y: y + (nextY - y) * progress,
        size: 12 + Math.random() * 14,
        delay: Math.random() * 800,
      };
    });
  });
}
