import { smallestReminderTokenSize } from '../../constants';
import { Player } from '../types/common';

const ELLIPSE_ASPECT_RATIO = 1.8;
const EDGE_PADDING = 5;
const PLAYER_TOKEN_HORIZONTAL_SPACE = 24;
const ARC_LENGTH_SAMPLES = 720;
const START_ANGLE = -Math.PI / 2;

const BASE_SCREEN_SIZE = 480;
const MIN_TOKEN_SCALE = 1.3;
const MAX_TOKEN_SCALE = 1.6;
const MAX_SCALED_TOKEN_SIZE = 160;
// Height of the game header and the action bar around the grimoire
const GRIMOIRE_VERTICAL_OFFSET = 129;
// Space between neighbouring tokens, enough for the player name
const PLAYER_TOKEN_GAP = 28;
// Space for the player name under the bottom token
const PLAYER_NAME_HEIGHT = 24;
const REMINDER_TO_PLAYER_TOKEN_RATIO = 0.6;
// Original size of the stars in the center, and the part of the free space they take
const STARS_SIZE = 276;
const STARS_FILL_RATIO = 0.8;
// Distance from the center to the stars, and the space to keep around them
export const STARS_RING_RADIUS = 123;
const STARS_GAP = 4;
const STAR_SIZE = 12;
const MIN_STAR_SIZE = 16;
const STAR_ENLARGEMENT = 1.6;
// Neighbouring stars start to overlap above this scale
const MAX_STAR_SCALE = 4;

/** Circle of the player on the screen, x and y are the top left corner */
export type PlayerCircle = { x: number; y: number; size: number };

export const getPlayerCircles = (
  players: Player[],
  grimoireDimensions: DOMRect
): PlayerCircle[] => {
  const size = calculatePlayerTokenSize(players.length);
  return players.map(({ positionInGrimoire }) => ({
    x:
      grimoireDimensions.left +
      positionInGrimoire.x +
      PLAYER_TOKEN_HORIZONTAL_SPACE / 2,
    y: grimoireDimensions.top + positionInGrimoire.y,
    size,
  }));
};

export const positionPlayersInEllipse = (
  players: Player[],
  containerDimensions: DOMRect
): Player[] => {
  if (players.length === 0) {
    return [];
  }

  const centerX = containerDimensions.width / 2;
  const centerY = (containerDimensions.height - PLAYER_NAME_HEIGHT) / 2;
  const tokenRadius = calculatePlayerTokenSize(players.length) / 2;
  const playerTokenHalfWidth = tokenRadius + PLAYER_TOKEN_HORIZONTAL_SPACE / 2;
  const { horizontalRadius, verticalRadius } = calculateEllipseRadii(
    containerDimensions,
    tokenRadius
  );
  const angles = calculateEvenlySpacedAngles(
    players.length,
    horizontalRadius,
    verticalRadius
  );

  return players.map((player: Player, i: number) => {
    const angle = angles[i];
    const x =
      centerX + horizontalRadius * Math.cos(angle) - playerTokenHalfWidth;
    const y = centerY + verticalRadius * Math.sin(angle) - tokenRadius;

    return {
      ...player,
      positionInGrimoire: { x: Math.round(x), y: Math.round(y) },
    };
  });
};

const calculateEllipseRadii = (
  container: { width: number; height: number },
  tokenRadius: number
) => {
  const horizontalRadius = Math.max(
    0,
    container.width / 2 -
      tokenRadius -
      PLAYER_TOKEN_HORIZONTAL_SPACE / 2 -
      EDGE_PADDING
  );
  const verticalRadius = Math.max(
    0,
    Math.min(
      (container.height - PLAYER_NAME_HEIGHT) / 2 - tokenRadius - EDGE_PADDING,
      horizontalRadius * ELLIPSE_ASPECT_RATIO
    )
  );
  return { horizontalRadius, verticalRadius };
};

const calculateEvenlySpacedAngles = (
  playersCount: number,
  horizontalRadius: number,
  verticalRadius: number
): number[] => {
  const cumulativeLengths = [0];
  let previousX = horizontalRadius * Math.cos(START_ANGLE);
  let previousY = verticalRadius * Math.sin(START_ANGLE);

  for (let sample = 1; sample <= ARC_LENGTH_SAMPLES; sample++) {
    const angle = START_ANGLE + (sample / ARC_LENGTH_SAMPLES) * Math.PI * 2;
    const x = horizontalRadius * Math.cos(angle);
    const y = verticalRadius * Math.sin(angle);
    cumulativeLengths.push(
      cumulativeLengths[sample - 1] + Math.hypot(x - previousX, y - previousY)
    );
    previousX = x;
    previousY = y;
  }

  const circumference = cumulativeLengths.at(-1) ?? 0;
  if (circumference === 0) {
    return new Array(playersCount)
      .fill(null)
      .map((_, index) => START_ANGLE + (index / playersCount) * Math.PI * 2);
  }

  return new Array(playersCount).fill(null).map((_, index) => {
    const targetLength = (index / playersCount) * circumference;
    const upperSample = cumulativeLengths.findIndex(
      length => length >= targetLength
    );
    const lowerSample = Math.max(0, upperSample - 1);
    const segmentLength =
      cumulativeLengths[upperSample] - cumulativeLengths[lowerSample];
    const progress =
      segmentLength === 0
        ? 0
        : (targetLength - cumulativeLengths[lowerSample]) / segmentLength;
    const interpolatedSample = lowerSample + progress;

    return (
      START_ANGLE + (interpolatedSample / ARC_LENGTH_SAMPLES) * Math.PI * 2
    );
  });
};

export const calculatePlayerTokenSize = (playersCount: number) => {
  // we want additional size factor to be between 0.6 and 0.45, assuming min playerCount is 5 and max 20
  const additionalSizeFactor = 0.6 - (playersCount - 5) * 0.01;
  // token size should be influenced by the players count, values between 0.8 and 0.5
  const playerCountFactor = 1 / playersCount + additionalSizeFactor;
  const baseSize = window.innerHeight * playerCountFactor * 0.13; // additional ephemeral number, can be changed

  const shortestScreenSide = Math.min(window.innerWidth, window.innerHeight);
  const scale = Math.min(
    MAX_TOKEN_SCALE,
    Math.max(MIN_TOKEN_SCALE, shortestScreenSide / BASE_SCREEN_SIZE)
  );
  let size = Math.min(baseSize * scale, MAX_SCALED_TOKEN_SIZE);
  while (size > baseSize && !doTokensFit(playersCount, size)) {
    size -= 1;
  }
  return Math.max(baseSize, size);
};

export const calculateReminderTokenSize = (playersCount: number) =>
  Math.max(
    smallestReminderTokenSize,
    calculatePlayerTokenSize(playersCount) * REMINDER_TO_PLAYER_TOKEN_RATIO
  );

export const calculateStarsScale = (playersCount: number) => {
  const tokenRadius = calculatePlayerTokenSize(playersCount) / 2;
  const { horizontalRadius, verticalRadius } =
    calculateScreenEllipseRadii(tokenRadius);
  const freeSpace =
    2 * (Math.min(horizontalRadius, verticalRadius) - tokenRadius);
  const preferredScale = Math.max(
    1,
    (freeSpace * STARS_FILL_RATIO) / STARS_SIZE
  );

  // On small screens the original size does not fit, so shrink it to keep all stars visible
  const distancesToPlayers = calculateEvenlySpacedAngles(
    playersCount,
    horizontalRadius,
    verticalRadius
  ).map(angle => {
    const x = horizontalRadius * Math.cos(angle);
    // Stars are in the center of the grimoire, players are moved up to fit the bottom name
    const y = verticalRadius * Math.sin(angle) - PLAYER_NAME_HEIGHT / 2;
    const distance = Math.hypot(x, y);
    // The name is between the token and the stars for the players at the top
    const nameSpace = y < 0 ? (PLAYER_NAME_HEIGHT * Math.abs(y)) / distance : 0;
    return distance - tokenRadius - nameSpace;
  });
  const freeRadius = Math.min(...distancesToPlayers) - STARS_GAP;
  const maxScale = Math.min(
    (freeRadius - MIN_STAR_SIZE / 2) / STARS_RING_RADIUS,
    freeRadius / (STARS_RING_RADIUS + (STAR_SIZE * STAR_ENLARGEMENT) / 2)
  );

  return Math.max(0.1, Math.min(preferredScale, maxScale));
};

/** Scale of a single star, applied on top of the scale of the whole ring */
export const calculateStarScale = (starsScale: number) =>
  Math.min(
    MAX_STAR_SCALE,
    Math.max(STAR_ENLARGEMENT, MIN_STAR_SIZE / (STAR_SIZE * starsScale))
  );

const calculateScreenEllipseRadii = (tokenRadius: number) =>
  calculateEllipseRadii(
    {
      width: window.innerWidth,
      height: window.innerHeight - GRIMOIRE_VERTICAL_OFFSET,
    },
    tokenRadius
  );

const doTokensFit = (playersCount: number, tokenSize: number) => {
  const { horizontalRadius, verticalRadius } = calculateScreenEllipseRadii(
    tokenSize / 2
  );
  // Ramanujan's approximation of the ellipse perimeter
  const perimeter =
    Math.PI *
    (3 * (horizontalRadius + verticalRadius) -
      Math.sqrt(
        (3 * horizontalRadius + verticalRadius) *
          (horizontalRadius + 3 * verticalRadius)
      ));
  return perimeter / playersCount >= tokenSize + PLAYER_TOKEN_GAP;
};
