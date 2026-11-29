import { createGame as createRandomGame, getBoardTiles } from '../src/game.ts';
import { cityPool } from '../src/cities.ts';

// Isolate existing city rules from random event placement.
export function createGame(...args) {
  const game = createRandomGame(...args);
  let city = 0;
  return { ...game, boardTiles: getBoardTiles(game.boardSide).map(tile => tile.price ? { ...tile, ...cityPool[city++] } : { ...tile }) };
}
