import { Point } from '@angular/cdk/drag-drop';
import { STARS_RING_RADIUS } from '../../layout/players-circle';

export type Star = {
  id: number;
  /** Center of the star in the ring, in the coordinates of the 276x266 container */
  inRing: Point;
  /** Center of the star in the devil pictogram, see DevilPictogramComponent */
  inDevil: Point;
};

const RING_CENTER: Point = { x: 138, y: 133 };

// Clockwise from the top of the ring
const starsInDevil: Omit<Star, 'inRing'>[] = [
  { id: 1, inDevil: { x: 100, y: 84 } },
  { id: 13, inDevil: { x: 176, y: 84 } },
  { id: 2, inDevil: { x: 224, y: 14 } },
  { id: 3, inDevil: { x: 238, y: 58 } },
  { id: 4, inDevil: { x: 204, y: 118 } },
  { id: 5, inDevil: { x: 164, y: 140 } },
  { id: 6, inDevil: { x: 186, y: 196 } },
  { id: 7, inDevil: { x: 138, y: 242 } },
  { id: 8, inDevil: { x: 90, y: 196 } },
  { id: 9, inDevil: { x: 112, y: 140 } },
  { id: 10, inDevil: { x: 72, y: 118 } },
  { id: 11, inDevil: { x: 38, y: 58 } },
  { id: 12, inDevil: { x: 52, y: 14 } },
];

export const stars: Star[] = starsInDevil.map((star, index) => {
  const angle = (index / starsInDevil.length) * Math.PI * 2 - Math.PI / 2;
  return {
    ...star,
    inRing: {
      x: RING_CENTER.x + STARS_RING_RADIUS * Math.cos(angle),
      y: RING_CENTER.y + STARS_RING_RADIUS * Math.sin(angle),
    },
  };
});
