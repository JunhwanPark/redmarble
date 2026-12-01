import { START_BONUS } from './game.ts';
import type { Game } from './game.ts';

export type GameEffect =
  | { type: 'festival-start'; player: number; positions: number[] }
  | { type: 'festival-arrival'; player: number; position: number }
  | { type: 'disaster'; targets: { player: number; position: number }[] }
  | { type: 'purchase' | 'landmark'; position: number; player: number }
  | { type: 'rent'; from: number; to: number; amount: number }
  | { type: 'bonus'; player: number; amount: number }
  | { type: 'island' | 'escape'; player: number; position: number }
  | { type: 'victory'; player: number };

export function getGameEffects(before: Game, after: Game, skipBonus = false): GameEffect[] {
  if (before === after) return [];
  const effects: GameEffect[] = [];
  if (before.phase === 'festival' && after.festival && !before.festival) effects.push({ type: 'festival-start', player: after.current, positions: after.festival.positions });
  if (before.phase === 'disaster' && before.activeDisaster && after.activeDisaster === null) {
    const targets = before.activeDisaster.filter(({ position }) => before.landmarks[position] && !after.landmarks[position]);
    if (targets.length) effects.push({ type: 'disaster', targets });
  }
  for (const [key, owner] of Object.entries(after.owners)) {
    const position = Number(key);
    if (before.owners[position] !== owner) effects.push({ type: 'purchase', position, player: owner });
  }
  for (const key of Object.keys(after.landmarks)) {
    if (after.landmarks[Number(key)] && !before.landmarks[Number(key)]) effects.push({ type: 'landmark', position: Number(key), player: after.owners[Number(key)] });
  }
  if (before.phase === 'rent' && before.pendingRent && after.pendingRent === null) {
    const amount = after.players[before.pendingRent.owner].money - before.players[before.pendingRent.owner].money;
    if (amount > 0) effects.push({ type: 'rent', from: before.current, to: before.pendingRent.owner, amount });
  }
  const moved = (before.phase === 'roll' && after.phase !== 'roll') || (before.phase === 'travel' && after.phase !== 'travel');
  if (moved) {
    const player = after.players[before.current];
    if (after.movement.length && after.festival?.positions.includes(player.position)) effects.push({ type: 'festival-arrival', player: before.current, position: player.position });
    if (!skipBonus && after.movement.includes(0)) effects.push({ type: 'bonus', player: before.current, amount: START_BONUS });
    if (after.movement.length && player.islandTurns === 3) effects.push({ type: 'island', player: before.current, position: player.position });
    else if (before.players[before.current].islandTurns > 0 && after.movement.length) effects.push({ type: 'escape', player: before.current, position: before.players[before.current].position });
  }
  if (before.phase !== 'finished' && after.phase === 'finished') effects.push({ type: 'victory', player: after.players.findIndex(player => !player.bankrupt) });
  return effects;
}
