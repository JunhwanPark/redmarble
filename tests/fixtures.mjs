import { createGame as createRandomGame, getBoardTiles } from '../src/game.ts';
import { cityPool } from '../src/cities.ts';

// Isolate city rules from random event placement and starting-money balancing.
// Rule scenarios disable random travel-deal spawning and use a fixed 3000 budget; starting-money tests use real createGame.
export function createGame(...args) {
  const [names, side = 10, ...rest] = args;
  const game = createRandomGame(names, side, ...rest);
  let city = 0;
  return { ...game, lastTravelDealTurn: Number.MAX_SAFE_INTEGER, players: game.players.map(player => ({ ...player, money: 3000 })), boardTiles: getBoardTiles(game.boardSide).map(tile => tile.price ? { ...tile, ...cityPool[city++] } : { ...tile }) };
}
