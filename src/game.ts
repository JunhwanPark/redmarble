import { pickCities } from './cities.ts';
import { shuffledEvents } from './events.ts';
import type { EventCard } from './events.ts';
export type Tile = { name: string; icon: string; price: number; rent: number; group: string; country?: string; landmark?: string };
export const BOARD_SIDE = 10;
export const WIDE_BOARD_SIDE = 11;
export const CORNER_INTERVAL = BOARD_SIDE - 1;
export type BoardSide = 5 | 6 | 10 | 11;
export const WIDE_BOARD_MIN_WIDTH = 768;
export const TRAVEL_FUND_FEE = 100;
export const DISASTER_CHANCE = 0.05;
export const DISASTER_MIN_LANDMARKS = 4;
export const DISASTER_COOLDOWN = 8;
export const FESTIVAL_CHANCE = 0.08;
export const FESTIVAL_COOLDOWN = 12;
export const TRAVEL_DEAL_CHANCE = 0.05;
export const TRAVEL_DEAL_COOLDOWN = 12;
export function startingMoney(playerCount: number): number {
  if (!Number.isInteger(playerCount) || playerCount < 2 || playerCount > 4) throw new Error('2~4명이 필요합니다.');
  return 2000 + (playerCount - 2) * 500;
}
export const START_BONUS = 100;
export function landmarkPrice(tile: Tile): number {
  return Math.ceil(tile.price * 0.75 / 10) * 10;
}
export function cityRent(game: Game, position: number, withLandmark = Boolean(game.landmarks[position])): number {
  return game.boardTiles[position].rent * (withLandmark ? 3 : 1) * (game.festival?.positions.includes(position) ? 2 : 1);
}
export function boardSideForWidth(width: number): BoardSide {
  return width >= WIDE_BOARD_MIN_WIDTH ? WIDE_BOARD_SIDE : 6;
}
export const tiles: Tile[] = [
  { name: '출발', icon: '🚩', price: 0, rent: 0, group: 'special' },
  { name: '서울', icon: '🇰🇷', price: 120, rent: 30, group: 'mint' },
  { name: '타이베이', icon: '🇹🇼', price: 140, rent: 40, group: 'mint' },
  { name: '도쿄', icon: '🇯🇵', price: 180, rent: 50, group: 'mint' },
  { name: '마닐라', icon: '🇵🇭', price: 190, rent: 55, group: 'mint' },
  { name: '싱가포르', icon: '🇸🇬', price: 200, rent: 60, group: 'mint' },
  { name: '방콕', icon: '🇹🇭', price: 210, rent: 65, group: 'mint' },
  { name: '하노이', icon: '🇻🇳', price: 220, rent: 70, group: 'mint' },
  { name: '자카르타', icon: '🇮🇩', price: 230, rent: 75, group: 'mint' },
  { name: '무인도', icon: '🏝️', price: 0, rent: 0, group: 'special' },
  { name: '시드니', icon: '🇦🇺', price: 200, rent: 60, group: 'gold' },
  { name: '두바이', icon: '🇦🇪', price: 220, rent: 70, group: 'gold' },
  { name: '카이로', icon: '🇪🇬', price: 240, rent: 80, group: 'gold' },
  { name: '이스탄불', icon: '🇹🇷', price: 250, rent: 85, group: 'gold' },
  { name: '아테네', icon: '🇬🇷', price: 260, rent: 90, group: 'gold' },
  { name: '델리', icon: '🇮🇳', price: 270, rent: 95, group: 'gold' },
  { name: '뭄바이', icon: '🇮🇳', price: 280, rent: 100, group: 'gold' },
  { name: '멜버른', icon: '🇦🇺', price: 290, rent: 105, group: 'gold' },
  { name: '여행선물', icon: '🎁', price: 0, rent: 0, group: 'special' },
  { name: '로마', icon: '🇮🇹', price: 260, rent: 90, group: 'rose' },
  { name: '파리', icon: '🇫🇷', price: 280, rent: 100, group: 'rose' },
  { name: '런던', icon: '🇬🇧', price: 300, rent: 110, group: 'rose' },
  { name: '베를린', icon: '🇩🇪', price: 310, rent: 115, group: 'rose' },
  { name: '마드리드', icon: '🇪🇸', price: 320, rent: 120, group: 'rose' },
  { name: '리스본', icon: '🇵🇹', price: 330, rent: 125, group: 'rose' },
  { name: '프라하', icon: '🇨🇿', price: 340, rent: 130, group: 'rose' },
  { name: '암스테르담', icon: '🇳🇱', price: 350, rent: 135, group: 'rose' },
  { name: '여행기금', icon: '💰', price: 0, rent: 0, group: 'special' },
  { name: '뉴욕', icon: '🇺🇸', price: 320, rent: 120, group: 'blue' },
  { name: '밴쿠버', icon: '🇨🇦', price: 340, rent: 130, group: 'blue' },
  { name: '하와이', icon: '🇺🇸', price: 360, rent: 140, group: 'blue' },
  { name: '로스앤젤레스', icon: '🇺🇸', price: 370, rent: 145, group: 'blue' },
  { name: '샌프란시스코', icon: '🇺🇸', price: 380, rent: 150, group: 'blue' },
  { name: '토론토', icon: '🇨🇦', price: 390, rent: 155, group: 'blue' },
  { name: '리우', icon: '🇧🇷', price: 400, rent: 160, group: 'blue' },
  { name: '부에노스아이레스', icon: '🇦🇷', price: 410, rent: 165, group: 'blue' },
];
// Start at bottom right, then move left, up, right, and down.
export function getBoardTiles(side: BoardSide): Tile[] {
  if (side === WIDE_BOARD_SIDE) {
    const additions = [
      { name: '쿠알라룸푸르', icon: '🇲🇾' },
      { name: '오클랜드', icon: '🇳🇿' },
      { name: '취리히', icon: '🇨🇭' },
      { name: '시카고', icon: '🇺🇸' },
    ];
    return additions.flatMap((city, edge) => {
      const edgeTiles = tiles.slice(edge * CORNER_INTERVAL, (edge + 1) * CORNER_INTERVAL);
      const lastCity = edgeTiles[edgeTiles.length - 1];
      return [...edgeTiles, { ...lastCity, ...city, price: lastCity.price + 10, rent: lastCity.rent + 5 }];
    });
  }
  return side === 10 ? tiles : tiles.filter((_, index) => index % CORNER_INTERVAL < side - 1);
}
export function getBoardPositions(side: BoardSide): number[][] {
  const interval = side - 1;
  return Array.from({ length: interval * 4 }, (_, index) => {
    const edge = Math.floor(index / interval);
    const offset = index % interval;
    if (edge === 0) return [side, side - offset];
    if (edge === 1) return [side - offset, 1];
    if (edge === 2) return [1, 1 + offset];
    return [1 + offset, side];
  });
}
export const boardPositions = getBoardPositions(BOARD_SIDE);
export type Player = { name: string; money: number; position: number; bankrupt: boolean; islandTurns: number; isBot: boolean };
export type Game = {
  readonly boardSide: BoardSide;
  readonly boardTiles: Tile[];
  landmarks: Record<number, boolean>;
  eventDeck: EventCard[];
  usedEvents: string[];
  activeEvent: EventCard | null;
  pendingRent: { position: number; owner: number; amount: number; fullRent: number } | null;
  pendingFund?: { gift: boolean; amount: number } | null;
  activeDisaster: { player: number; position: number }[] | null;
  lastDisasterTurn: number | null;
  festival: { positions: number[]; remainingPlayers: number[]; startedTurn: number } | null;
  pendingFestival: number[] | null;
  lastFestivalTurn: number | null;
  travelDeal: { position: number; used: boolean } | null;
  lastTravelDealTurn: number | null;
  extraRoll: boolean;
  travelFund: number;
  movement: number[];
  players: Player[]; owners: Record<number, number>; current: number;
  phase: 'roll' | 'purchase' | 'upgrade' | 'event' | 'rent' | 'fund' | 'disaster' | 'festival' | 'travel' | 'end' | 'finished'; dice: number[]; log: string[]; turns: number;
};
export function createGame(names: string[], boardSide: BoardSide = WIDE_BOARD_SIDE, random: () => number = Math.random, bots: boolean[] = names.map(() => false)): Game {
  if (names.length < 2 || names.length > 4) throw new Error('2~4명이 필요합니다.');
  if (bots.length !== names.length || bots.some(bot => typeof bot !== 'boolean') || bots.every(Boolean)) throw new Error('최소 한 명은 사람이 직접 플레이해야 합니다.');
  if (boardSide !== 5 && boardSide !== 6 && boardSide !== 10 && boardSide !== 11) throw new Error('지원하지 않는 보드 크기입니다.');
  const initialMoney = startingMoney(names.length);
  const template = getBoardTiles(boardSide);
  const cities = pickCities(template.filter(tile => tile.price > 0).length, random);
  let cityIndex = 0;
  const boardTiles = template.map(tile => tile.price ? { ...tile, ...cities[cityIndex++] } : { ...tile });
  for (let edge = 0; edge < 4; edge++) {
    const position = edge * (boardSide - 1) + 1 + Math.floor(random() * (boardSide - 2));
    boardTiles[position] = { name: '여행의 변수', icon: '🃏', price: 0, rent: 0, group: 'event' };
  }
  const eventDeck = shuffledEvents(random);
  return { boardSide, boardTiles, eventDeck, usedEvents: [], activeEvent: null, pendingRent: null, activeDisaster: null, lastDisasterTurn: null, festival: null, pendingFestival: null, lastFestivalTurn: null, travelDeal: null, lastTravelDealTurn: null, landmarks: {}, extraRoll: false, travelFund: 0, movement: [], players: names.map((name, i) => ({ name: name.trim().slice(0, 12) || `여행자 ${i + 1}`, isBot: bots[i], money: initialMoney, position: 0, bankrupt: false, islandTurns: 0 })), owners: {}, current: 0, phase: 'roll', dice: [1, 1], log: [`모두 출발! ${names.length}명, 각자 ${initialMoney.toLocaleString('ko-KR')}만 원으로 여행을 시작해요.`], turns: 1 };
}
function addLog(game: Game, message: string) { game.log = [message, ...game.log].slice(0, 30); }
export function roll(game: Game, dice: number[], random: () => number = Math.random): Game {
  if (game.phase !== 'roll') return game;
  if (dice.length !== 2 || dice.some(d => !Number.isInteger(d) || d < 1 || d > 6)) throw new Error('올바르지 않은 주사위입니다.');
  const next = structuredClone(game);
  const tiles = next.boardTiles;
  const player = next.players[next.current];
  const destination = player.position + dice[0] + dice[1];
  next.dice = dice;
  next.extraRoll = dice[0] === dice[1];
  next.movement = [];
  if (player.islandTurns > 0) {
    if (!next.extraRoll) {
      player.islandTurns -= 1;
      next.phase = 'end';
      addLog(next, `${player.name}, ${dice.join(' + ')} · 무인도 탈출 실패! ${player.islandTurns ? `${player.islandTurns}회 더 시도할 수 있어요.` : '3회를 쉬었으니 다음 차례에 출발해요.'}`);
      return finishTravelDeal(next);
    }
    player.islandTurns = 0;
    addLog(next, `${player.name}, 더블로 무인도 탈출!`);
  }
  next.movement = Array.from({ length: dice[0] + dice[1] }, (_, step) => (player.position + step + 1) % tiles.length);
  if (destination >= tiles.length) { player.money += START_BONUS; addLog(next, `${player.name}, 출발점을 지나 여행 지원금 ${START_BONUS}만 원!`); }
  player.position = destination % tiles.length;
  addLog(next, `${player.name}, ${dice.join(' + ')} → ${tiles[player.position].name} 도착`);
  return arrive(next, random);
}
function arrive(next: Game, random: () => number): Game {
  const player = next.players[next.current];
  const cornerInterval = next.boardSide - 1;
  const tile = next.boardTiles[player.position];
  next.phase = 'end';
  const owner = next.owners[player.position];
  if (next.travelDeal?.position === player.position && !next.travelDeal.used) {
    next.phase = 'travel';
    addLog(next, `✈️ ${player.name}, 긴급여행특가! 지도를 눌러 무료로 이동할 곳을 골라요.`);
    return finishTravelDeal(next);
  }
  if (tile.group === 'event') {
    if (next.eventDeck.length === 0) {
      next.eventDeck = shuffledEvents(random);
      next.usedEvents = [];
      addLog(next, '여행의 변수 카드 30장을 다시 섞었어요. 새로운 한 묶음을 시작합니다!');
    }
    next.activeEvent = next.eventDeck.shift() ?? null;
    if (next.activeEvent) next.usedEvents.push(next.activeEvent.id);
    next.phase = 'event';
    return finishTravelDeal(next);
  }
  if (tile.price && owner === undefined && player.money >= tile.price) next.phase = 'purchase';
  else if (tile.price && owner === next.current && !next.landmarks[player.position] && player.money >= landmarkPrice(tile)) next.phase = 'upgrade';
  else if (owner !== undefined && owner !== next.current) {
    const fullRent = cityRent(next, player.position);
    next.pendingRent = { position: player.position, owner, amount: Math.min(player.money, fullRent), fullRent };
    next.phase = 'rent';
    return finishTravelDeal(next);
  } else if (player.position === cornerInterval) {
    player.islandTurns = 3;
    next.extraRoll = false;
    addLog(next, `${player.name}, 무인도에 도착했어요. 더블로 탈출하거나 최대 3회를 쉬어요.`);
  } else if (player.position === cornerInterval * 2) {
    next.pendingFund = { gift: true, amount: next.travelFund };
    next.phase = 'fund';
    return finishTravelDeal(next);
  } else if (player.position === cornerInterval * 3) {
    next.pendingFund = { gift: false, amount: Math.min(player.money, TRAVEL_FUND_FEE) };
    next.phase = 'fund';
    return finishTravelDeal(next);
  }
  resolveBankruptcy(next);
  if (next.extraRoll) addLog(next, '더블! 도착 칸 처리를 마치면 한 번 더 던질 수 있어요.');
  return finishTravelDeal(next);
}
function finishTravelDeal(game: Game): Game {
  if (game.travelDeal?.used && (game.phase === 'end' || game.phase === 'finished')) {
    addLog(game, `✈️ 긴급여행특가가 끝났어요. ${game.boardTiles[game.travelDeal.position].name}은 다시 일반 도시가 됩니다.`);
    game.travelDeal = null;
  }
  return game;
}
export function chooseTravelDestination(game: Game, destination: number, random: () => number = Math.random): Game {
  if (game.phase !== 'travel' || !game.travelDeal || game.travelDeal.used || !Number.isInteger(destination) || destination < 0 || destination >= game.boardTiles.length) return game;
  const next = structuredClone(game);
  const player = next.players[next.current];
  const distance = (destination - player.position + next.boardTiles.length) % next.boardTiles.length;
  next.movement = Array.from({ length: distance }, (_, step) => (player.position + step + 1) % next.boardTiles.length);
  if (next.movement.includes(0)) {
    player.money += START_BONUS;
    addLog(next, `${player.name}, 출발점을 지나 여행 지원금 ${START_BONUS}만 원!`);
  }
  next.travelDeal!.used = true;
  player.position = destination;
  addLog(next, `✈️ ${player.name}, 긴급여행특가로 ${next.boardTiles[destination].name}까지 무료 이동!`);
  return arrive(next, random);
}
function resolveBankruptcy(game: Game) {
  const player = game.players[game.current];
  if (player.money === 0) {
    game.extraRoll = false;
    player.bankrupt = true;
    if (game.players.filter(p => !p.bankrupt).length === 1) {
      game.phase = 'finished';
      addLog(game, `${player.name}의 여행이 끝났어요. 최종 도시와 명소는 리뷰를 위해 남겨둡니다.`);
      addLog(game, `🏆 ${game.players.find(p => !p.bankrupt)!.name} 우승! 축하합니다!`);
    } else {
      for (const [position, id] of Object.entries(game.owners)) if (id === game.current) {
        delete game.owners[Number(position)];
        delete game.landmarks[Number(position)];
      }
      addLog(game, `${player.name}의 여행이 끝났어요. 소유 도시는 다시 구매할 수 있어요.`);
    }
  }
}
export function resolveEvent(game: Game): Game {
  if (game.phase !== 'event') return game;
  const next = structuredClone(game);
  const player = next.players[next.current];
  const card = next.activeEvent;
  next.activeEvent = null;
  next.phase = 'end';
  if (!card) {
    addLog(next, '이번에는 적용할 여행의 변수 카드가 없어요.');
  } else {
    addLog(next, `🃏 ${player.name} · ${card.title}`);
    const effect = card.effect;
    const owned = Object.keys(next.owners).map(Number).filter(position => next.owners[position] === next.current);
    const pay = (amount: number) => {
      const payment = Math.min(player.money, amount);
      player.money -= payment;
      return payment;
    };
    if (effect.type === 'money') {
      if (effect.amount > 0) { player.money += effect.amount; addLog(next, `은행에서 ${effect.amount}만 원을 받았어요.`); }
      else addLog(next, `은행에 ${pay(-effect.amount)}만 원을 냈어요.`);
    } else if (effect.type === 'maintenance') {
      const count = owned.filter(position => effect.per === 'city' || next.landmarks[position]).length;
      addLog(next, `${count}곳의 비용으로 은행에 ${pay(count * effect.amount)}만 원을 냈어요.`);
    } else if (effect.type === 'sellHighest') {
      const position = owned.sort((a, b) => next.boardTiles[b].price - next.boardTiles[a].price || a - b)[0];
      if (position === undefined) addLog(next, '소유 도시가 없어 재판매 없이 통과해요.');
      else {
        const tile = next.boardTiles[position];
        const refund = Math.floor(tile.price / 2);
        player.money += refund;
        delete next.owners[position]; delete next.landmarks[position];
        addLog(next, `${tile.name}을 은행에 ${refund}만 원으로 반액 재판매했어요. 명소도 반납합니다.`);
      }
    } else if (effect.type === 'freeUpgrade') {
      const position = owned.filter(p => !next.landmarks[p]).sort((a,b) => next.boardTiles[a].price - next.boardTiles[b].price || a-b)[0];
      if (position === undefined) addLog(next, '추가할 명소가 없어 무료 공사는 다음 기회에!');
      else { next.landmarks[position] = true; addLog(next, `${next.boardTiles[position].name}에 ${next.boardTiles[position].landmark} 무료 건설!`); }
    } else if (effect.type === 'fundDonation') {
      const payment = pay(50); next.travelFund += payment;
      addLog(next, `공동 기금에 ${payment}만 원 적립! 누적 ${next.travelFund}만 원이에요.`);
    } else if (effect.type === 'fundGift') {
      player.money += next.travelFund;
      addLog(next, `공동 기금 ${next.travelFund}만 원을 받았어요.`);
      next.travelFund = 0;
    }
  }
  resolveBankruptcy(next);
  return finishTravelDeal(next);
}
export function buy(game: Game, withLandmark = false): Game {
  if (game.phase !== 'purchase') return game;
  const next = structuredClone(game);
  const player = next.players[next.current];
  const tile = next.boardTiles[player.position];
  const cost = tile.price + (withLandmark ? landmarkPrice(tile) : 0);
  if (!tile.price || next.owners[player.position] !== undefined || player.money < cost) return game;
  player.money -= cost;
  next.owners[player.position] = next.current;
  if (withLandmark) next.landmarks[player.position] = true;
  next.phase = 'end';
  addLog(next, `${player.name}, ${tile.name}${withLandmark ? ` 도시와 ${tile.landmark}` : ''}를 ${cost}만 원에 구매했어요.`);
  return finishTravelDeal(next);
}
export function settleFund(game: Game): Game {
  if (game.phase !== 'fund' || !game.pendingFund) return game;
  const next = structuredClone(game);
  const { gift, amount } = game.pendingFund;
  const player = next.players[next.current];
  if (gift) {
    player.money += amount;
    next.travelFund = 0;
    addLog(next, amount ? `여행선물로 적립된 기금 ${amount}만 원을 받았어요!` : '여행선물에 아직 적립된 기금이 없어요.');
  } else {
    player.money -= amount;
    next.travelFund += amount;
    addLog(next, `여행기금 ${amount}만 원을 냈어요. 누적 ${next.travelFund}만 원!`);
  }
  next.pendingFund = null;
  next.phase = 'end';
  resolveBankruptcy(next);
  if (next.extraRoll) addLog(next, '더블! 도착 칸 처리를 마치면 한 번 더 던질 수 있어요.');
  return finishTravelDeal(next);
}
export function settleRent(game: Game): Game {
  if (game.phase !== 'rent' || !game.pendingRent) return game;
  const { position, owner, amount } = game.pendingRent;
  if (game.players[game.current].position !== position || game.owners[position] !== owner || owner === game.current) return game;
  const next = structuredClone(game);
  const payment = Math.min(next.players[next.current].money, amount);
  next.players[next.current].money -= payment;
  next.players[owner].money += payment;
  next.pendingRent = null;
  next.phase = 'end';
  addLog(next, `${next.players[owner].name}에게 ${next.boardTiles[position].name} 통행료 ${payment}만 원을 냈어요.`);
  resolveBankruptcy(next);
  return finishTravelDeal(next);
}
export function declinePurchase(game: Game): Game {
  if (game.phase !== 'purchase' && game.phase !== 'upgrade') return game;
  const next = structuredClone(game);
  next.phase = 'end';
  const player = next.players[next.current];
  const destination = next.boardTiles[player.position];
  addLog(next, `${player.name}, ${game.phase === 'upgrade' ? destination.landmark ?? destination.name : destination.name}은 구매하지 않고 지나가요.`);
  return finishTravelDeal(next);
}
export function buildLandmark(game: Game): Game {
  if (game.phase !== 'upgrade') return game;
  const player = game.players[game.current];
  const tile = game.boardTiles[player.position];
  const cost = landmarkPrice(tile);
  if (!tile.price || game.owners[player.position] !== game.current || game.landmarks[player.position] || player.money < cost) return game;
  const next = structuredClone(game);
  next.players[next.current].money -= cost;
  next.landmarks[player.position] = true;
  next.phase = 'end';
  addLog(next, `${player.name}, ${tile.name}에 ${tile.landmark} 명소를 ${cost}만 원에 세웠어요. 통행료 ${cityRent(next, player.position)}만 원!`);
  return finishTravelDeal(next);
}
export function resolveDisaster(game: Game): Game {
  if (game.phase !== 'disaster' || !game.activeDisaster) return game;
  const next = structuredClone(game);
  for (const { player, position } of game.activeDisaster) {
    if (next.owners[position] !== player || !next.landmarks[position]) continue;
    delete next.landmarks[position];
    addLog(next, `🌪️ 자연재해 · ${next.players[player].name}의 ${next.boardTiles[position].landmark ?? next.boardTiles[position].name}이 사라졌어요. 도시는 그대로 유지됩니다.`);
  }
  next.activeDisaster = null;
  next.lastDisasterTurn = game.turns;
  next.phase = 'end';
  return finishTravelDeal(next);
}
export function endTurn(game: Game, random: () => number = Math.random): Game {
  if (game.phase !== 'end' && game.phase !== 'purchase' && game.phase !== 'upgrade') return game;
  if (game.phase === 'end' && !game.extraRoll && game.lastFestivalTurn !== game.turns && (game.lastDisasterTurn === null || game.turns - game.lastDisasterTurn >= DISASTER_COOLDOWN)) {
    const groups = game.players.map((player, id) => player.bankrupt ? [] : Object.keys(game.landmarks).map(Number).filter(position => game.landmarks[position] && game.owners[position] === id && game.boardTiles[position]?.price));
    if (groups.filter(group => group.length).length >= 2 && groups.flat().length >= DISASTER_MIN_LANDMARKS && random() < DISASTER_CHANCE) {
      const next = structuredClone(game);
      next.activeDisaster = groups.flatMap((positions, player) => positions.length ? [{ player, position: positions[Math.floor(random() * positions.length)] }] : []);
      next.phase = 'disaster';
      return finishTravelDeal(next);
    }
  }
  if (game.phase === 'end' && !game.extraRoll && !game.festival && game.lastDisasterTurn !== game.turns && (game.lastFestivalTurn === null || game.turns - game.lastFestivalTurn >= FESTIVAL_COOLDOWN)) {
    const cities = Object.keys(game.owners).map(Number).filter(position => game.boardTiles[position]?.price && !game.players[game.owners[position]].bankrupt);
    if (cities.length >= 6 && new Set(cities.map(position => game.owners[position])).size >= 2 && random() < FESTIVAL_CHANCE) {
      const pool = [...cities];
      const positions = Array.from({ length: 3 }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]);
      const next = structuredClone(game);
      next.pendingFestival = positions;
      next.phase = 'festival';
      return finishTravelDeal(next);
    }
  }
  const next = structuredClone(game);
  if (game.phase === 'end' && !game.extraRoll && !game.travelDeal && game.lastDisasterTurn !== game.turns && game.lastFestivalTurn !== game.turns && game.turns >= 8 && Object.keys(game.owners).length >= 3 && (game.lastTravelDealTurn === null || game.turns - game.lastTravelDealTurn >= TRAVEL_DEAL_COOLDOWN)) {
    const candidates = game.boardTiles.flatMap((tile, position) => tile.price && game.owners[position] === undefined && !game.players.some(player => !player.bankrupt && player.position === position) ? [position] : []);
    if (candidates.length && random() < TRAVEL_DEAL_CHANCE) {
      next.travelDeal = { position: candidates[Math.floor(random() * candidates.length)], used: false };
      next.lastTravelDealTurn = game.turns;
      addLog(next, `✈️ ${next.boardTiles[next.travelDeal.position].name}에 긴급여행특가가 열렸어요! 먼저 도착한 여행자는 어디든 무료로 이동할 수 있어요.`);
    }
  }
  if (next.festival && (!next.extraRoll || next.players[next.current].bankrupt) && next.festival.startedTurn !== next.turns) {
    next.festival.remainingPlayers = next.festival.remainingPlayers.filter(id => id !== next.current && !next.players[id].bankrupt);
    if (!next.festival.remainingPlayers.length) {
      next.festival = null;
      addLog(next, '🎉 세계 축제가 끝났어요. 통행료가 원래 요금으로 돌아갑니다.');
    }
  }
  if (next.extraRoll && !next.players[next.current].bankrupt) {
    addLog(next, `${next.players[next.current].name}, 도착 칸 처리를 마쳤어요. 추가 주사위를 굴려주세요.`);
  }
  if (!next.extraRoll || next.players[next.current].bankrupt) {
    do { next.current = (next.current + 1) % next.players.length; } while (next.players[next.current].bankrupt);
  }
  next.extraRoll = false;
  next.phase = 'roll'; next.turns += 1;
  return finishTravelDeal(next);
}
export function resolveFestival(game: Game): Game {
  if (game.phase !== 'festival' || !game.pendingFestival) return game;
  const next = structuredClone(game);
  next.festival = { positions: [...game.pendingFestival], remainingPlayers: game.players.flatMap((player, id) => player.bankrupt ? [] : [id]), startedTurn: game.turns };
  next.pendingFestival = null;
  next.lastFestivalTurn = game.turns;
  next.phase = 'end';
  addLog(next, `🎉 세계 축제 개최! ${next.festival.positions.map(position => next.boardTiles[position].name).join(', ')}의 통행료가 한 바퀴 동안 2배예요.`);
  return finishTravelDeal(next);
}
