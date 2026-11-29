export type Tile = { name: string; icon: string; price: number; rent: number; group: string };
export const tiles: Tile[] = [
  { name: '출발', icon: '⚑', price: 0, rent: 0, group: 'special' },
  { name: '서울', icon: '♜', price: 120, rent: 30, group: 'mint' },
  { name: '타이베이', icon: '♧', price: 140, rent: 40, group: 'mint' },
  { name: '도쿄', icon: '♜', price: 180, rent: 50, group: 'mint' },
  { name: '쉼표 섬', icon: '☀', price: 0, rent: 0, group: 'special' },
  { name: '시드니', icon: '♧', price: 200, rent: 60, group: 'gold' },
  { name: '두바이', icon: '♜', price: 220, rent: 70, group: 'gold' },
  { name: '카이로', icon: '△', price: 240, rent: 80, group: 'gold' },
  { name: '여행 선물', icon: '✦', price: 0, rent: 0, group: 'special' },
  { name: '로마', icon: '♜', price: 260, rent: 90, group: 'rose' },
  { name: '파리', icon: '♧', price: 280, rent: 100, group: 'rose' },
  { name: '런던', icon: '♜', price: 300, rent: 110, group: 'rose' },
  { name: '여행 기금', icon: '♡', price: 0, rent: 0, group: 'special' },
  { name: '뉴욕', icon: '♜', price: 320, rent: 120, group: 'blue' },
  { name: '밴쿠버', icon: '♧', price: 340, rent: 130, group: 'blue' },
  { name: '하와이', icon: '☀', price: 360, rent: 140, group: 'blue' },
];
export type Player = { name: string; money: number; position: number; bankrupt: boolean };
export type Game = {
  players: Player[]; owners: Record<number, number>; current: number;
  phase: 'roll' | 'purchase' | 'end' | 'finished'; dice: number[]; log: string[]; turns: number;
};
export function createGame(names: string[]): Game {
  if (names.length < 2 || names.length > 4) throw new Error('2~4명이 필요합니다.');
  return { players: names.map((name, i) => ({ name: name.trim().slice(0, 12) || `여행자 ${i + 1}`, money: 1500, position: 0, bankrupt: false })), owners: {}, current: 0, phase: 'roll', dice: [1, 1], log: ['모두 출발! 각자 1,500만 원으로 여행을 시작해요.'], turns: 1 };
}
function addLog(game: Game, message: string) { game.log = [message, ...game.log].slice(0, 30); }
export function roll(game: Game, dice: number[]): Game {
  if (game.phase !== 'roll') return game;
  if (dice.length !== 2 || dice.some(d => !Number.isInteger(d) || d < 1 || d > 6)) throw new Error('올바르지 않은 주사위입니다.');
  const next = structuredClone(game);
  const player = next.players[next.current];
  const destination = player.position + dice[0] + dice[1];
  next.dice = dice;
  if (destination >= tiles.length) { player.money += 200; addLog(next, `${player.name}, 출발점을 지나 여행 지원금 200만 원!`); }
  player.position = destination % tiles.length;
  const tile = tiles[player.position];
  addLog(next, `${player.name}, ${dice.join(' + ')} → ${tile.name} 도착`);
  next.phase = 'end';
  const owner = next.owners[player.position];
  if (tile.price && owner === undefined && player.money >= tile.price) next.phase = 'purchase';
  else if (owner !== undefined && owner !== next.current) {
    const payment = Math.min(player.money, tile.rent);
    player.money -= payment;
    next.players[owner].money += payment;
    addLog(next, `${next.players[owner].name}에게 통행료 ${payment}만 원을 냈어요.`);
  } else if (player.position === 8) { player.money += 150; addLog(next, '여행 선물로 150만 원을 받았어요!'); }
  else if (player.position === 12) { const payment = Math.min(player.money, 100); player.money -= payment; addLog(next, `여행 기금 ${payment}만 원을 냈어요.`); }
  if (player.money === 0) {
    player.bankrupt = true;
    for (const [position, id] of Object.entries(next.owners)) if (id === next.current) delete next.owners[Number(position)];
    addLog(next, `${player.name}의 여행이 끝났어요. 소유 도시는 다시 구매할 수 있어요.`);
    if (next.players.filter(p => !p.bankrupt).length === 1) next.phase = 'finished';
  }
  return next;
}
export function buy(game: Game): Game {
  if (game.phase !== 'purchase') return game;
  const next = structuredClone(game);
  const player = next.players[next.current];
  const tile = tiles[player.position];
  if (player.money < tile.price) return game;
  player.money -= tile.price;
  next.owners[player.position] = next.current;
  next.phase = 'end';
  addLog(next, `${player.name}, ${tile.name}을 ${tile.price}만 원에 구매했어요.`);
  return next;
}
export function endTurn(game: Game): Game {
  if (game.phase !== 'end' && game.phase !== 'purchase') return game;
  const next = structuredClone(game);
  do { next.current = (next.current + 1) % next.players.length; } while (next.players[next.current].bankrupt);
  next.phase = 'roll'; next.turns += 1;
  return next;
}
