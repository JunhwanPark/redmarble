import { cityRent, landmarkPrice, START_BONUS, startingMoney, TRAVEL_FUND_FEE } from './game.ts';
import type { Game } from './game.ts';

export function normalizeBots(bots: boolean[], count: number): boolean[] {
  const next = [...bots];
  if (next.slice(0, count).every(Boolean)) next[0] = false;
  return next;
}
export type BotDecision = { type: 'roll' | 'end' | 'confirm' | 'decline' | 'upgrade' }
  | { type: 'buy'; landmark: boolean }
  | { type: 'travel'; position: number };

export function botDecision(game: Game): BotDecision | null {
  const player = game.players[game.current];
  if (!player.isBot || player.bankrupt || game.phase === 'finished') return null;
  const tile = game.boardTiles[player.position];
  const reserve = Math.max(150, Math.round(startingMoney(game.players.length) * .08));
  if (game.phase === 'roll') return { type: 'roll' };
  if (game.phase === 'end') return { type: 'end' };
  if (game.phase === 'purchase') {
    if (player.money < tile.price + reserve) return { type: 'decline' };
    return { type: 'buy', landmark: player.money >= tile.price + landmarkPrice(tile) + reserve };
  }
  if (game.phase === 'upgrade') return { type: player.money >= landmarkPrice(tile) + reserve ? 'upgrade' : 'decline' };
  if (game.phase === 'travel') {
    // Use only public board information; never inspect upcoming cards or dice.
    let best = { position: 0, score: -Infinity };
    game.boardTiles.forEach((destination, position) => {
      let score = position < player.position ? START_BONUS : 0;
      const owner = game.owners[position];
      if (position === game.boardSide - 1) score -= 10000;
      else if (position === (game.boardSide - 1) * 2) score += game.travelFund;
      else if (position === (game.boardSide - 1) * 3) score -= Math.min(player.money, TRAVEL_FUND_FEE);
      else if (destination.group === 'event') score += 15;
      else if (owner !== undefined && owner !== game.current) score -= cityRent(game, position);
      else if (destination.price && owner === undefined && player.money + score >= destination.price + reserve) score += 110 + destination.rent / 10;
      else if (owner === game.current && !game.landmarks[position] && player.money + score >= landmarkPrice(destination) + reserve) score += 120;
      if (score > best.score) best = { position, score };
    });
    return { type: 'travel', position: best.position };
  }
  return { type: 'confirm' };
}
