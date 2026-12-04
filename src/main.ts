import './style.css';
import { botDecision, normalizeBots } from './bots.ts';
import { flagCode } from './flags.ts';
import './effects.css';
import { GameEffects } from './effects.ts';
import type { EffectLevel } from './effects.ts';
import { getGameEffects } from './effect-events.ts';
import { getIslandNotice } from './island-notice.ts';
import { interpolateBalance } from './balances.ts';
import { loadPackagedPhoto } from './packaged-photos.ts';
import { startCountdown } from './countdown.ts';
import { createGame, roll, buy, endTurn, getBoardTiles, getBoardPositions, boardSideForWidth, WIDE_BOARD_MIN_WIDTH, TRAVEL_FUND_FEE, START_BONUS, landmarkPrice, cityRent, buildLandmark, resolveEvent, declinePurchase, settleRent, settleFund, startingMoney, resolveDisaster, resolveFestival, chooseTravelDestination } from './game.ts';
import type { Game, Tile } from './game.ts';

const root = document.querySelector<HTMLDivElement>('#app')!;
const effects = new GameEffects();
document.addEventListener('pointerdown', () => effects.unlock(), { passive: true });
document.addEventListener('keydown', () => effects.unlock());
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => effects.sync());
let game: Game | null = null;
let playerCount = 2;
let bots = [false, false, false, false];
let botTimer: number | null = null;
let historyExpanded = false;
let moving = false;
let pickingTravelGame: Game | null = null;
let pendingIslandNotice: { game: Game; notice: NonNullable<ReturnType<typeof getIslandNotice>> } | null = null;
let photoRequest: AbortController | null = null;
let cancelHandoff: (() => void) | null = null;
let balanceFrame: number | null = null;
let lastBalanceTargets: number[] = [];
const wideScreen = window.matchMedia(`(min-width: ${WIDE_BOARD_MIN_WIDTH}px)`);
const selectedBoardSide = () => game?.boardSide ?? boardSideForWidth(window.innerWidth);
wideScreen.addEventListener('change', () => { if (!game) render(); });
const names = ['여행자 1', '여행자 2', '여행자 3', '여행자 4'];
const colors = ['#d94e3d', '#288b79', '#c08b29', '#647cc0'];
const escape = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
const money = (value: number) => value.toLocaleString('ko-KR');
// Keep the modal and backdrop visible until the exit animation finishes.
function dismissDialog(dialog: HTMLDialogElement, afterClose: () => void = () => {}) {
  if (!dialog.open || dialog.classList.contains('closing')) return;
  const finish = () => {
    dialog.close();
    dialog.classList.remove('closing');
    dialog.inert = false;
    afterClose();
  };
  if (!effects.motionEnabled) {
    finish();
    return;
  }
  dialog.inert = true;
  dialog.classList.add('closing');
  let completed = false;
  const complete = () => {
    if (completed) return;
    completed = true;
    window.clearTimeout(timeout);
    dialog.removeEventListener('animationend', onEnd);
    finish();
  };
  const onEnd = (event: AnimationEvent) => {
    if (event.target === dialog && event.animationName === 'card-disappear') complete();
  };
  const timeout = window.setTimeout(complete, 220);
  dialog.addEventListener('animationend', onEnd);
}
function updateGame(next: Game, before = game, skipBonus = false, skipEscape = false) {
  const landmarks = before?.phase === 'disaster' ? effects.captureLandmarks() : undefined;
  game = next;
  render();
  if (before) effects.play(getGameEffects(before, next, skipBonus).filter(effect => !skipEscape || effect.type !== 'escape'), landmarks);
}
function header() {
  return `<header><a class="brand" href="${import.meta.env.BASE_URL}" aria-label="레드마블 홈"><span class="brand-mark" aria-hidden="true">🎲</span> redmarble<span class="brand-dot">.</span></a><div class="header-controls"><button class="quiet" id="effect-settings-button" aria-label="연출과 효과음 설정">✨ 연출</button><button class="quiet" id="rules">게임 방법 <span>↗</span></button></div></header><dialog id="effect-settings" aria-labelledby="effect-settings-title"><h2 id="effect-settings-title">연출 설정</h2><label class="effect-setting">연출 강도<select id="effect-level">${(['auto', 'light', 'full', 'off'] as const).map((level, i) => `<option value="${level}" ${effects.level === level ? 'selected' : ''}>${['자동 · 모바일은 가볍게', '가볍게', '화려하게', '끄기'][i]}</option>`).join('')}</select></label><label class="effect-setting">효과음<input id="effect-sound" type="checkbox" ${effects.sound ? 'checked' : ''} /></label><p class="muted">설정은 이 기기에 저장됩니다. 기기의 동작 줄이기 설정을 우선합니다.</p><button class="primary" id="close-effect-settings">완료</button></dialog>`;
}
function diceDisplay(state: Game | null, celebrateDouble = false) {
  const dice = state?.dice ?? [1, 1];
  return `<div class="dice-result ${celebrateDouble ? 'double-celebration' : ''}" role="status" aria-label="주사위 ${dice[0]}, ${dice[1]}, 합계 ${dice[0] + dice[1]}${state?.extraRoll ? ', 더블' : ''}">${celebrateDouble ? '<div class="double-sparkles" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i><i>✧</i></div>' : ''}<div class="dice">${dice.map(value => `<div class="die"><span class="die-face" data-value="${value}" aria-hidden="true">${'<i class="pip"></i>'.repeat(9)}</span><strong>${value}</strong></div>`).join('<b class="dice-plus" aria-hidden="true">+</b>')}</div><div class="dice-total">합계 <strong>${dice[0] + dice[1]}</strong>칸</div><div class="double-label">${state?.extraRoll ? '더블! 한 번 더 던져요' : '주사위 두 개의 합만큼 이동'}</div></div>`;
}
function destinationIcon(tile: Tile) {
  const code = flagCode(tile.icon);
  return code ? `<img class="country-flag" src="${import.meta.env.BASE_URL}flags/${code}.svg" alt="${escape(tile.country ?? tile.name)} 국기" width="24" height="18" />` : escape(tile.icon);
}
function travelerTokens(state: Game | null, position: number) {
  const travelers = state?.players.flatMap((player, id) => player.position === position && !player.bankrupt ? [{ player, id }] : []) ?? [];
  if (!travelers.length) return '';
  const slots = travelers.length === 1 ? [[50, 50]]
    : travelers.length === 2 ? [[35, 42], [65, 62]]
    : travelers.length === 3 ? [[30, 30], [70, 30], [50, 72]]
    : [[30, 28], [70, 28], [30, 72], [70, 72]];
  return `<div class="tokens" data-count="${travelers.length}">${travelers.map(({ player, id }, index) => `<span class="token ${id === state?.current ? 'token-current' : ''}" data-player="${id}" style="--player:${colors[id]};--token-x:${slots[index][0]}%;--token-y:${slots[index][1]}%" role="img" aria-label="${escape(player.name)}, ${id + 1}번 비행기" title="${escape(player.name)} · ${id + 1}번"><svg viewBox="0 0 52 56" aria-hidden="true" focusable="false"><path class="plane-body" d="M26 3C22 3 20 7 20 12V21L4 32V38L20 33V43L12 49V53L26 49L40 53V49L32 43V33L48 38V32L32 21V12C32 7 30 3 26 3Z"/><circle class="plane-number-bg" cx="26" cy="29" r="9"/><text class="plane-number" x="26" y="34">${id + 1}</text></svg></span>`).join('')}</div>`;
}
function board(state: Game | null) {
  const side = state?.boardSide ?? selectedBoardSide();
  const tiles = state?.boardTiles ?? getBoardTiles(side);
  const positions = getBoardPositions(side);
  return `<div class="board ${side < 10 ? 'compact' : 'expanded'} ${state?.phase === 'travel' && pickingTravelGame === state && !moving ? 'travel-selecting' : ''}" style="--board-side:${side}" aria-label="${tiles.length}칸 여행 보드">${tiles.map((originalTile, i) => {
    const isTravelDeal = state?.travelDeal?.position === i;
    const tile = isTravelDeal ? { ...originalTile, name: '긴급여행특가', icon: '✈️' } : originalTile;
    const canChoose = state?.phase === 'travel' && pickingTravelGame === state && !moving;
    const owner = state?.owners[i];
    const currentLocation = state?.phase === 'roll' && !moving && !state.players[state.current].bankrupt && state.players[state.current].position === i;
    const present = travelerTokens(state, i);
    return `<div data-position="${i}" ${canChoose ? `role="button" tabindex="0" aria-label="${escape(originalTile.name)}으로 무료 이동"` : ''} class="tile ${isTravelDeal ? 'travel-deal-city' : ''} ${canChoose ? 'travel-target' : ''} ${tile.group} ${state?.festival?.positions.includes(i) ? 'festival-city' : ''} ${currentLocation ? 'current-location' : ''} ${i % (side - 1) === 0 ? 'corner' : ''} edge-${Math.floor(i / (side - 1))} ${owner !== undefined ? 'owned' : ''} ${state?.landmarks[i] ? 'landmarked' : ''} ${i === 0 || i === (side - 1) * 2 || i === (side - 1) * 3 ? 'has-amount' : ''} ${state?.players[state.current].position === i ? 'active' : ''}" style="grid-row:${positions[i][0]};grid-column:${positions[i][1]};${currentLocation ? `--current-color:${colors[state!.current]};` : ''}${owner !== undefined ? `--owner:${colors[owner]}` : ''}" ${owner !== undefined ? `title="${escape(state!.players[owner].name)} 소유${state!.landmarks[i] ? ` · ${escape(tile.landmark ?? tile.name)} · 통행료 ${cityRent(state!, i)}만 원` : ''}"` : ''}>${currentLocation ? '<span class="current-location-marker">현재 위치</span>' : ''}<div class="tile-heading"><span class="tile-icon" aria-hidden="true">${destinationIcon(tile)}</span><strong title="${escape(tile.country ?? tile.name)}">${tile.name}</strong></div><small>${isTravelDeal ? '무료 이동' : tile.price ? owner !== undefined ? `통행 ${cityRent(state!, i)}만` : `${tile.price}만` : tile.group === 'event' ? '' : i === 0 ? `+${START_BONUS}만` : i === (side - 1) * 2 ? `적립 ${money(state?.travelFund ?? 0)}만` : i === (side - 1) * 3 ? `-${TRAVEL_FUND_FEE}만` : '최대 3회'}</small>${state?.festival?.positions.includes(i) ? `<span class="festival-lights" aria-hidden="true">${[[15,0],[50,0],[85,0],[100,15],[100,50],[100,85],[85,100],[50,100],[15,100],[0,85],[0,50],[0,15]].map(([x,y], index) => `<i style="--bulb-x:${x}%;--bulb-y:${y}%;--bulb-delay:${-index * .13}s;--bulb-color:${['#ffe08a','#ff91ab','#8edcff','#b9ed94'][index % 4]}"></i>`).join('')}</span><span class="festival-badge" title="세계 축제 · 통행료 2배" aria-label="세계 축제, 통행료 2배">🎉</span>` : ''}${present}${state?.landmarks[i] ? `<button type="button" class="landmark-badge" data-landmark="${i}" aria-label="${escape(tile.landmark ?? tile.name)} 정보" title="${escape(tile.landmark ?? tile.name)} · 통행료 3배">🏛️</button>` : ''}${owner !== undefined ? `<span class="owner" title="${escape(state!.players[owner].name)} 소유${state!.landmarks[i] ? ` · ${escape(tile.landmark ?? tile.name)} · 통행료 ${cityRent(state!, i)}만 원` : ''}" aria-label="${escape(state!.players[owner].name)} 소유${state!.landmarks[i] ? ` · ${escape(tile.landmark ?? tile.name)}` : ''}">${escape(state!.players[owner].name)}</span>` : ''}</div>`;
  }).join('')}<div class="board-center"><div class="variable-deck" role="img" aria-label="여행의 변수 카드 더미"><span class="variable-deck-card" aria-hidden="true"></span><span class="variable-deck-card" aria-hidden="true"></span><span class="variable-deck-card variable-deck-top" aria-hidden="true"><b>✦</b><small>여행의<br />변수</small></span></div>${state?.phase === 'travel' && pickingTravelGame === state && !moving ? `<div class="travel-map-hint" role="status"><strong>${escape(state.players[state.current].name)}님, 목적지를 눌러주세요</strong><small>이동료 0원 · 출발 통과 시 지원금 지급</small><button class="quiet" id="travel-help">안내 다시 보기</button></div>` : ''}<span class="eyebrow">OUR LITTLE WORLD</span><div class="globe" aria-hidden="true">◎<span>✈</span></div><h2>함께라서<br />즐거운 여행.</h2><p>어디로 떠나볼까요?</p>${state?.festival ? `<div class="festival-banner">🎉 세계 축제 · 통행료 2배 · 남은 ${state.festival.remainingPlayers.filter(id => !state.players[id].bankrupt).length}명</div>` : ''}${diceDisplay(state)}</div></div>`;
}
// Delegation also handles badges recreated during step-by-step movement.
root.addEventListener('click', event => {
  const targetTile = event.target instanceof Element ? event.target.closest<HTMLElement>('.travel-target[data-position]') : null;
  if (targetTile && game?.phase === 'travel' && pickingTravelGame === game && !moving) {
    void takeTravel(Number(targetTile.dataset.position));
    return;
  }
  const badge = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-landmark]') : null;
  if (!badge || moving || !game) return;
  const position = Number(badge.dataset.landmark);
  const tile = game.boardTiles[position];
  const owner = game.owners[position];
  if (!tile || !game.landmarks[position] || owner === undefined) return;
  root.querySelector('#landmark-info')?.remove();
  root.insertAdjacentHTML('beforeend', `<dialog id="landmark-info" aria-labelledby="landmark-info-title"><div class="trophy" aria-hidden="true">🏛️</div><h2 id="landmark-info-title">${escape(tile.landmark ?? tile.name)}</h2><p>${escape(tile.name)} · ${escape(tile.country ?? '')}</p><p>${escape(game.players[owner].name)} 소유 · 통행료 ${cityRent(game, position)}만 원</p><button class="primary" id="close-landmark-info" autofocus>닫기</button></dialog>`);
  const dialog = root.querySelector<HTMLDialogElement>('#landmark-info')!;
  dialog.querySelector('#close-landmark-info')!.addEventListener('click', () => dismissDialog(dialog));
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismissDialog(dialog); });
  dialog.showModal();
});
root.addEventListener('keydown', event => {
  if (!['Enter', 'Space'].includes(event.code) || event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  const tile = event.target instanceof Element ? event.target.closest<HTMLElement>('.travel-target[data-position]') : null;
  if (!tile || game?.phase !== 'travel' || pickingTravelGame !== game || moving) return;
  event.preventDefault(); event.stopPropagation();
  void takeTravel(Number(tile.dataset.position));
});
function render() {
  if (botTimer !== null) { window.clearTimeout(botTimer); botTimer = null; }
  if (game?.phase !== 'travel') pickingTravelGame = null;
  const travelerName = game ? escape(game.players[game.current].name) : '';
  const islandNotice = !moving && pendingIslandNotice?.game === game ? pendingIslandNotice.notice : null;
  const previousBalances = displayedBalances();
  if (balanceFrame !== null) cancelAnimationFrame(balanceFrame);
  photoRequest?.abort();
  photoRequest = null;
  cancelHandoff?.();
  cancelHandoff = null;
  document.body.classList.toggle('playing', game !== null);
  const buttonPlayer = game?.phase === 'finished' ? game.players.findIndex(player => !player.bankrupt) : game?.current ?? 0;
  document.body.style.setProperty('--turn-color', colors[buttonPlayer]);
  root.innerHTML = `${header()}<main><div class="game-layout"><section class="board-wrap"><div class="board-scroll" tabindex="0" role="region" aria-label="여행 보드, 좌우로 스크롤할 수 있어요">${board(game)}</div><p class="scroll-hint">한 변 ${selectedBoardSide()}칸 · 도시 ${(selectedBoardSide() - 3) * 4}개 · 여행의 변수 4개 · 코너 4개${game ? ' · 이번 여행의 판 크기는 유지돼요' : ' · 화면 너비에 맞춰 준비해요'}</p><p class="board-note"><span>✦</span> ${game ? '도시를 모으고, 다음 여행을 계획해요.' : '휴대폰 하나로, 온 가족이 함께하는 보드게임'}</p></section><aside>${game ? playPanel(game) : lobby()}</aside></div><footer><span>REDMARBLE · 가족의 즐거운 한 판</span><span>개발 프로토타입 v0.1</span></footer></main><dialog id="help"><div class="dialog-content"><span class="eyebrow">HOW TO PLAY</span><h2>우리 가족 여행 규칙</h2><p>한 기기를 돌려가며 2~4명이 플레이해요. ${game?.players.length ?? playerCount}명은 각자 ${money(startingMoney(game?.players.length ?? playerCount))}만 원으로 시작합니다.</p><ol><li>주사위 두 개를 굴려 나온 합만큼 이동해요.</li><li>무인도에서는 매 차례 더블로 탈출을 시도해요. 실패하면 한 차례 쉬며, 3회 실패 후 다음 차례에는 자유롭게 이동해요. 도착한 차례에는 탈출을 시도하지 않아요.</li><li>주인 없는 도시는 구매하거나 지나칠 수 있어요. 긴급여행특가 칸에 도착하면 지도에서 목적지를 골라 무료로 이동해요. 출발 지원금과 목적지 규칙은 그대로 적용됩니다.</li><li>각 변의 여행의 변수 칸에서 카드 효과를 확인해요. 30장 안에서는 중복 없이 나오며 모두 소진하면 다시 섞어 새 묶음을 시작해요.</li><li>다른 사람의 도시에서는 통행료를 내요. 세계 축제가 열리면 표시된 도시 3곳의 통행료가 모두 한 차례씩 마칠 때까지 2배가 됩니다. 명소 통행료에도 적용돼요.</li><li>명소가 여러 개 모이면 드물게 자연재해가 발생해요. 명소를 가진 여행자는 무작위로 하나씩 잃지만, 현금과 도시는 유지됩니다. 다시 방문하면 재건할 수 있어요.</li><li>출발점을 지나면 ${START_BONUS}만 원을 받아요. 여행기금에서는 최대 ${TRAVEL_FUND_FEE}만 원을 공동 적립하고, 여행선물에 도착하면 누적액 전부를 받아요. 수령 후 적립액은 0원이 돼요.</li><li>이동 후 잔액이 0원이 되면 여행을 마치고 도시를 반납해요. 마지막으로 남은 여행자가 승리해요.</li></ol><p class="muted">같은 숫자가 나오면 더블! 도착 칸 처리를 마친 뒤 한 번 더 던져요. 연속 더블도 허용하며, 탈락하면 추가 기회는 사라져요. 도시와 대표 명소를 함께 구매하거나 자기 도시에 다시 도착해 추가할 수 있어요. 명소가 있으면 통행료는 3배입니다. 대출은 없습니다. 진행 상황은 새로고침하면 초기화됩니다.</p><button class="primary" id="close-help">알겠어요</button></div></dialog>`;
  if (game?.phase === 'travel' && pickingTravelGame !== game && !moving && !islandNotice) {
    root.insertAdjacentHTML('beforeend', `<dialog id="travel-deal-notice" aria-labelledby="travel-deal-title"><div class="event-icon" aria-hidden="true">✈️</div><h2 id="travel-deal-title">긴급여행특가!</h2><p><strong>${travelerName}님</strong>, 이번에는 어디로 떠나시겠어요?</p><p>지도의 칸을 눌러 원하는 목적지로 무료 이동하세요. 말은 정방향으로 이동하며 출발지를 지나거나 도착하면 지원금을 받아요.</p><p class="muted">도착한 칸의 구매·통행료·카드·무인도 규칙은 그대로 적용됩니다. 무인도에서는 더블 탈출 또는 최대 3회 쉬기가 필요해요.</p><button class="primary" id="pick-travel" aria-keyshortcuts="Space" autofocus>지도에서 목적지 선택</button></dialog>`);
    const dialog = root.querySelector<HTMLDialogElement>('#travel-deal-notice')!;
    const pick = () => dismissDialog(dialog, () => { pickingTravelGame = game; render(); });
    dialog.querySelector('#pick-travel')!.addEventListener('click', pick);
    dialog.addEventListener('cancel', event => { event.preventDefault(); pick(); });
    dialog.showModal();
    effects.playSound('card');
  }
  root.querySelector('#travel-help')?.addEventListener('click', () => { pickingTravelGame = null; render(); });
  if (game?.phase === 'festival' && game.pendingFestival && !moving) {
    const cities = game.pendingFestival.map(position => `<li>${destinationIcon(game!.boardTiles[position])} <strong>${escape(game!.boardTiles[position].name)}</strong></li>`).join('');
    root.insertAdjacentHTML('beforeend', `<dialog id="festival-notice" aria-labelledby="festival-title"><div class="event-icon" aria-hidden="true">🎉</div><h2 id="festival-title">세계 축제 개최!</h2><p>세 도시가 축제의 무대가 되었어요!</p><ul class="festival-cities">${cities}</ul><p>지금부터 모두가 한 차례씩 여행을 마칠 때까지<br /><strong>축제 도시의 통행료가 2배</strong>가 됩니다.</p><p class="muted">명소가 있다면 명소 통행료의 2배예요. 더블 추가 굴리기도 같은 차례에 포함됩니다. 구매·건설 비용은 그대로예요.</p><button class="primary" id="resolve-festival" aria-keyshortcuts="Space" autofocus>축제 시작하기</button></dialog>`);
    const dialog = root.querySelector<HTMLDialogElement>('#festival-notice')!;
    dialog.addEventListener('cancel', event => event.preventDefault());
    dialog.querySelector('#resolve-festival')!.addEventListener('click', () => dismissDialog(dialog, () => updateGame(resolveFestival(game!))));
    dialog.showModal();
    effects.playSound('card');
  }
  if (game?.phase === 'disaster' && game.activeDisaster && !moving) {
    const victims = game.activeDisaster.map(({ player, position }) => `<li><strong>${escape(game!.players[player].name)}</strong><span>${escape(game!.boardTiles[position].name)} · ${escape(game!.boardTiles[position].landmark ?? game!.boardTiles[position].name)}</span></li>`).join('');
    root.insertAdjacentHTML('beforeend', `<dialog id="disaster-notice" aria-labelledby="disaster-title"><div class="event-icon" aria-hidden="true">🌪️</div><h2 id="disaster-title">자연재해 발생!</h2><p>갑작스러운 재해로 각 여행자의 명소 한 곳이 피해를 입었어요.</p><ul class="disaster-victims">${victims}</ul><p class="muted">현금과 도시 소유권은 유지됩니다. 피해 명소만 사라지며 통행료는 도시의 기본 요금으로 돌아갑니다. 다음 방문에 다시 건설할 수 있어요.</p><button class="primary" id="resolve-disaster" aria-keyshortcuts="Space" autofocus>확인하고 재해 결과 보기</button></dialog>`);
    const dialog = root.querySelector<HTMLDialogElement>('#disaster-notice')!;
    dialog.addEventListener('cancel', event => event.preventDefault());
    dialog.querySelector('#resolve-disaster')!.addEventListener('click', () => dismissDialog(dialog, () => updateGame(resolveDisaster(game!))));
    dialog.showModal();
    effects.playSound('warning');
  }
  if (game?.phase === 'event' && !moving && !islandNotice) {
    const card = game.activeEvent;
    const preview = resolveEvent(game);
    const change = preview.players[game.current].money - game.players[game.current].money;
    const direction = change > 0 ? 'income' : change < 0 ? 'expense' : 'neutral';
    const description = escape(card?.description ?? '카드를 확인하고 여행을 계속해요.').replace(/(\d[\d,]*만 원)/g, '<strong class="amount-' + direction + '">$1</strong>');
    root.insertAdjacentHTML('beforeend', `<dialog id="event-card" class="event-card" aria-labelledby="event-title"><div class="event-icon" aria-hidden="true">🃏</div><p class="eyebrow">${travelerName}님의 여행의 변수 · ${game.usedEvents.length}/30</p><h2 id="event-title">${escape(card?.title ?? '여행의 변수 카드')}</h2><p>${description}</p><p class="rent-amount">예상 금액 변화 <strong class="amount-${direction}">${change > 0 ? '+' : change < 0 ? '−' : ''}${money(Math.abs(change))}<small>만 원</small></strong></p><button class="primary" id="resolve-event" aria-keyshortcuts="Space" autofocus>확인하고 효과 적용</button></dialog>`);
    const dialog = root.querySelector<HTMLDialogElement>('#event-card')!;
    dialog.addEventListener('cancel', event => event.preventDefault());
    dialog.querySelector('#resolve-event')!.addEventListener('click', () => dismissDialog(dialog, () => { updateGame(resolveEvent(game!)); }));
    dialog.showModal();
    effects.revealCard(dialog);
  }
  if (game?.phase === 'rent' && game.pendingRent && !moving && !islandNotice) {
    const expectedGame = game;
    const rent = game.pendingRent;
    const tile = game.boardTiles[rent.position];
    const owner = game.players[rent.owner];
    root.insertAdjacentHTML('beforeend', `<dialog id="rent-notice" aria-labelledby="rent-title"><p class="popup-traveler">${travelerName}님이 지불할 통행료예요.</p><h2 id="rent-title" tabindex="-1" autofocus>${destinationIcon(tile)} ${escape(tile.name)} 도착</h2><p>${escape(tile.country ?? '')} · 대표 명소: ${escape(tile.landmark ?? tile.name)}</p><figure class="destination-photo" id="destination-photo" aria-live="polite"><p>도시 사진을 불러오는 중…</p></figure><p>${escape(owner.name)}의 도시${game.landmarks[rent.position] ? ' · 명소가 있어 통행료 3배' : ''}${game.festival?.positions.includes(rent.position) ? ' · 🎉 축제로 추가 2배!' : ''}</p><p class="rent-amount">지불할 통행료 <strong class="amount-expense">−${money(rent.amount)}<small>만 원</small></strong></p>${rent.amount < rent.fullRent ? `<p class="muted">기본 청구액 ${money(rent.fullRent)}만 원 중 보유 잔액만큼 지불합니다.</p>` : ''}<button class="primary" id="pay-rent">확인하고 지불</button></dialog>`);
    const dialog = root.querySelector<HTMLDialogElement>('#rent-notice')!;
    const pay = () => {
      if (game !== expectedGame || moving) return;
      dismissDialog(dialog, () => {
        if (game !== expectedGame) return;
        updateGame(settleRent(game));
      });
    };
    dialog.querySelector('#pay-rent')!.addEventListener('click', pay);
    dialog.addEventListener('cancel', event => { event.preventDefault(); pay(); });
    dialog.showModal();
    void showDestinationPhoto(tile);
  }
  if ((game?.phase === 'purchase' || game?.phase === 'upgrade') && !moving && !islandNotice) {
    const upgrading = game.phase === 'upgrade';
    const player = game.players[game.current];
    const tile = game.boardTiles[player.position];
    const landmark = landmarkPrice(tile);
    const total = tile.price + landmark;
    const baseRent = cityRent(game, player.position, false);
    const landmarkRent = cityRent(game, player.position, true);
    const upgradeChoices = `<button class="purchase-choice" data-purchase="upgrade" aria-keyshortcuts="1"><strong>${escape(tile.landmark ?? tile.name)} 구매 · <span class="amount-expense">−${money(landmark)}만 원</span></strong><span>통행료 ${baseRent} → ${landmarkRent}만 원</span></button><button class="secondary" id="close-purchase" aria-keyshortcuts="2">구매 안 하기</button>`;
    root.insertAdjacentHTML('beforeend', `<dialog id="purchase-options" aria-labelledby="purchase-title"><h2 id="purchase-title" tabindex="-1" autofocus>${destinationIcon(tile)} ${escape(tile.name)} ${upgrading ? '명소 추가 구매' : '구매'}</h2><p class="purchase-question"><strong>${travelerName}님</strong>, ${upgrading ? `${escape(tile.landmark ?? tile.name)} 명소를 추가로 구매하시겠어요?` : '이 도시를 구매하시겠어요?'}</p><p>${escape(tile.country ?? '')} · 보유 금액 ${money(player.money)}만 원</p><figure class="destination-photo" id="destination-photo" aria-live="polite"><p>명소 사진을 불러올 수 있어요.</p></figure>${upgrading ? upgradeChoices : `<button class="purchase-choice" data-purchase="city" aria-keyshortcuts="1"><strong>도시만 구매 · <span class="amount-expense">−${money(tile.price)}만 원</span></strong><span>통행료 ${baseRent}만 원 · 다음 방문에 ${escape(tile.landmark ?? tile.name)} 추가 가능</span></button><button class="purchase-choice" data-purchase="landmark" aria-keyshortcuts="2" ${player.money < total ? 'disabled' : ''}><strong>도시 + ${escape(tile.landmark ?? tile.name)} · <span class="amount-expense">−${money(total)}만 원</span></strong><span>도시 ${tile.price}만 + ${escape(tile.landmark ?? tile.name)} ${landmark}만 · 통행료 ${landmarkRent}만 원${player.money < total ? ' · 잔액 부족' : ''}</span></button><button class="secondary" id="close-purchase" aria-keyshortcuts="3">구매 안 하기</button>`}<p class="purchase-shortcuts">${upgrading ? '1 명소 구매 · 2 구매 안 하기' : '1 도시만 · 2 도시+명소 · 3 구매 안 하기'}</p></dialog>`);
    root.querySelectorAll<HTMLButtonElement>('[data-purchase]').forEach(button => button.addEventListener('click', () => {
      if (moving) return;
      dismissDialog(purchaseDialog, () => {
        updateGame(upgrading ? buildLandmark(game!) : buy(game!, button.dataset.purchase === 'landmark'));
      });
    }));
    const purchaseDialog = root.querySelector<HTMLDialogElement>('#purchase-options')!;
    purchaseDialog.addEventListener('keydown', event => {
      if (moving || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      const selector = upgrading
        ? { '1': '[data-purchase="upgrade"]', '2': '#close-purchase' }[event.key]
        : { '1': '[data-purchase="city"]', '2': '[data-purchase="landmark"]', '3': '#close-purchase' }[event.key];
      if (!selector || !purchaseDialog.open) return;
      event.preventDefault();
      const button = purchaseDialog.querySelector<HTMLButtonElement>(selector);
      if (button && !button.disabled) button.click();
    });
    const decline = () => dismissDialog(purchaseDialog, () => { game = declinePurchase(game!); render(); });
    root.querySelector('#close-purchase')!.addEventListener('click', decline);
    purchaseDialog.addEventListener('cancel', event => { event.preventDefault(); decline(); });
    purchaseDialog.addEventListener('close', () => { photoRequest?.abort(); photoRequest = null; });
    purchaseDialog.showModal();
    void showDestinationPhoto(tile);
  }
  if (game?.phase === 'finished' && !islandNotice) {
    const winner = game.players.find(player => !player.bankrupt)!;
    root.insertAdjacentHTML('beforeend', `<dialog id="victory" class="victory" aria-labelledby="victory-title"><div class="trophy" aria-hidden="true">🏆</div><p class="eyebrow">여행의 우승자</p><h2 id="victory-title">${escape(winner.name)}<br /><span>우승을 축하해요!</span></h2><p>마지막까지 멋진 여행을 이어갔어요.</p><button class="primary" data-new-game autofocus>새 여행 시작하기</button><button class="secondary" id="view-result">최종 보드 보기</button></dialog>`);
    root.querySelector<HTMLDialogElement>('#victory')!.showModal();
    const victoryDialog = root.querySelector<HTMLDialogElement>('#victory')!;
    root.querySelector('#view-result')!.addEventListener('click', () => dismissDialog(victoryDialog));
    victoryDialog.addEventListener('cancel', event => { event.preventDefault(); dismissDialog(victoryDialog); });
  }
  root.querySelectorAll('[data-new-game]').forEach(button => button.addEventListener('click', () => {
    const restart = () => { effects.clear(); game = null; historyExpanded = false; render(); };
    const dialog = button.closest('dialog');
    if (dialog) dismissDialog(dialog, restart);
    else restart();
  }));
  const scroller = document.querySelector<HTMLDivElement>('.board-scroll')!;
  const activeTile = scroller.querySelector<HTMLElement>('.tile.active');
  scroller.scrollLeft = activeTile
    ? activeTile.offsetLeft - (scroller.clientWidth - activeTile.clientWidth) / 2
    : scroller.scrollWidth;
  document.querySelector('#rules')!.addEventListener('click', () => document.querySelector<HTMLDialogElement>('#help')!.showModal());
  const settingsDialog = root.querySelector<HTMLDialogElement>('#effect-settings')!;
  root.querySelector('#effect-settings-button')!.addEventListener('click', () => settingsDialog.showModal());
  root.querySelector('#close-effect-settings')!.addEventListener('click', () => dismissDialog(settingsDialog));
  settingsDialog.addEventListener('cancel', event => { event.preventDefault(); dismissDialog(settingsDialog); });
  root.querySelector<HTMLSelectElement>('#effect-level')!.addEventListener('change', event => {
    effects.level = (event.target as HTMLSelectElement).value as EffectLevel;
    effects.sync();
  });
  root.querySelector<HTMLInputElement>('#effect-sound')!.addEventListener('change', event => {
    effects.sound = (event.target as HTMLInputElement).checked;
    effects.sync(); effects.unlock(); effects.playSound('card');
  });
  const helpDialog = root.querySelector<HTMLDialogElement>('#help')!;
  document.querySelector('#close-help')!.addEventListener('click', () => dismissDialog(helpDialog));
  helpDialog.addEventListener('cancel', event => { event.preventDefault(); dismissDialog(helpDialog); });
  document.querySelector<HTMLDetailsElement>('#travel-history')?.addEventListener('toggle', event => {
    historyExpanded = (event.currentTarget as HTMLDetailsElement).open;
  });
  if (!game) {
    document.querySelectorAll<HTMLButtonElement>('[data-count]').forEach(button => button.addEventListener('click', () => { playerCount = Number(button.dataset.count); bots = normalizeBots(bots, playerCount); render(); }));
    document.querySelectorAll<HTMLInputElement>('[data-name]').forEach(input => input.addEventListener('input', () => { names[Number(input.dataset.name)] = input.value; }));
    root.querySelectorAll<HTMLButtonElement>('[data-bot]').forEach(button => button.addEventListener('click', () => {
      const id = Number(button.dataset.bot);
      if (!bots[id] && bots.slice(0, playerCount).filter(bot => !bot).length <= 1) return;
      bots[id] = !bots[id];
      render();
    }));
    document.querySelector('#start')!.addEventListener('click', () => { game = createGame(names.slice(0, playerCount), selectedBoardSide(), Math.random, bots.slice(0, playerCount)); render(); });
  } else {
    document.querySelector('#roll')?.addEventListener('click', () => { void throwDice(); });
    document.querySelector('#next')?.addEventListener('click', () => { if (moving) return; updateGame(endTurn(game!)); });
    document.querySelector('#restart')?.addEventListener('click', () => { if (game?.phase === 'finished' || window.confirm('진행 중인 여행을 끝내고 새로 시작할까요?')) { game = null; render(); } });
  }
  refreshBalances(previousBalances);
  if (game?.phase === 'fund' && game.pendingFund && !moving && !islandNotice) {
    const expectedGame = game;
    const { gift, amount } = game.pendingFund;
    root.insertAdjacentHTML('beforeend', `<dialog id="fund-notice" aria-labelledby="fund-title"><p class="popup-traveler">${travelerName}님의 여행</p><h2 id="fund-title">${gift ? '🎁 여행선물' : '💰 여행기금'}</h2><p>${gift ? '여행자들이 모은 기금을 선물로 받아요.' : '다음 여행자를 위해 공동 여행기금을 모아요. 여행선물 칸에 도착하면 적립된 기금을 받을 수 있어요.'}</p><p class="rent-amount">${gift ? '받을 금액' : '납부할 금액'} <strong class="amount-${gift ? 'income' : 'expense'}">${gift ? '+' : '−'}${money(amount)}<small>만 원</small></strong></p><p>${gift && amount === 0 ? '아직 적립된 기금이 없어요.' : `현재 공동 기금: ${money(game.travelFund)}만 원`}</p><button class="primary" id="close-fund" autofocus>확인하고 정산</button></dialog>`);
    const dialog = root.querySelector<HTMLDialogElement>('#fund-notice')!;
    const close = () => {
      if (game !== expectedGame || moving) return;
      dismissDialog(dialog, () => {
        if (game !== expectedGame) return;
        updateGame(settleFund(game));
      });
    };
    dialog.querySelector('#close-fund')!.addEventListener('click', close);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.showModal();
  }
  if (islandNotice) {
    root.insertAdjacentHTML('beforeend', `<dialog id="island-notice" aria-labelledby="island-title"><div class="event-icon" aria-hidden="true">🏝️</div><p class="popup-traveler">${travelerName}님의 무인도 소식</p><h2 id="island-title">${escape(islandNotice.title)}</h2><p>${escape(islandNotice.description)}</p>${islandNotice.remaining !== null ? `<p class="island-attempts">남은 탈출 시도 <strong>${islandNotice.remaining}회</strong></p>` : ''}<button class="primary" id="close-island" autofocus>확인</button></dialog>`);
    const dialog = root.querySelector<HTMLDialogElement>('#island-notice')!;
    const close = () => dismissDialog(dialog, () => { pendingIslandNotice = null; render(); });
    dialog.querySelector('#close-island')!.addEventListener('click', close);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.showModal();
  }
  if (game?.phase === 'end' && !moving && !islandNotice) {
    const expectedGame = game;
    const button = root.querySelector<HTMLButtonElement>('#next')!;
    cancelHandoff = startCountdown({
      canTick: () => game === expectedGame && !moving && !document.hidden && !root.querySelector('dialog[open]'),
      onTick: remaining => {
        button.textContent = expectedGame.extraRoll
          ? `도착 처리 완료 · ${remaining}초 후 추가 주사위 준비 →`
          : `기기 전달 · ${remaining}초 후 다음 차례 →`;
      },
      onComplete: () => {
        if (game !== expectedGame || game.phase !== 'end' || moving) return;
        updateGame(endTurn(game));
      },
    });
  }
  scheduleBot();
}
function scheduleBot() {
  if (botTimer !== null) { window.clearTimeout(botTimer); botTimer = null; }
  const expected = game;
  if (!expected || !expected.players[expected.current].isBot || expected.phase === 'finished') return;
  const tick = () => {
    botTimer = null;
    if (game !== expected || !game.players[game.current].isBot || game.phase === 'finished') return;
    const retry = () => { botTimer = window.setTimeout(tick, 250); };
    if (document.hidden) { retry(); return; }
    const dialogs = [...root.querySelectorAll<HTMLDialogElement>('dialog[open]')];
    if (dialogs.length) {
      const dialog = dialogs[dialogs.length - 1];
      const allowed = ['purchase-options', 'event-card', 'rent-notice', 'fund-notice', 'disaster-notice', 'festival-notice', 'travel-deal-notice', 'island-notice', 'island-escape'];
      if (dialogs.length !== 1 || !allowed.includes(dialog.id) || dialog.inert || dialog.classList.contains('closing')) { retry(); return; }
      let selector = '.primary';
      if (dialog.id === 'purchase-options') {
        const decision = botDecision(game);
        selector = decision?.type === 'buy' ? `[data-purchase="${decision.landmark ? 'landmark' : 'city'}"]` : decision?.type === 'upgrade' ? '[data-purchase="upgrade"]' : '#close-purchase';
      }
      const button = dialog.querySelector<HTMLButtonElement>(selector);
      if (!button || button.disabled) { retry(); return; }
      button.click();
      return;
    }
    if (moving) { retry(); return; }
    const decision = botDecision(game);
    if (decision?.type === 'travel' && pickingTravelGame === game) { void takeTravel(decision.position); return; }
    const button = root.querySelector<HTMLButtonElement>(decision?.type === 'roll' ? '#roll' : '#next');
    if (button && !button.disabled) button.click();
    else retry();
  };
  botTimer = window.setTimeout(tick, 900);
}
function displayedBalances(): number[] {
  return [...root.querySelectorAll<HTMLElement>('[data-balance]')].map(node => Number(node.dataset.amount));
}
function refreshBalances(previous: number[]) {
  if (balanceFrame !== null) cancelAnimationFrame(balanceFrame);
  balanceFrame = null;
  if (!game) { effects.clear(); lastBalanceTargets = []; return; }
  const nodes = [...root.querySelectorAll<HTMLElement>('[data-balance]')];
  const targets = game.players.map(player => player.money);
  const reduced = !effects.motionEnabled;
  const changes = nodes.map((node, index) => {
    const target = targets[index];
    const from = previous[index] ?? target;
    const delta = target - (lastBalanceTargets[index] ?? target);
    if (delta) {
      node.parentElement!.querySelector('.money-change')?.remove();
      const badge = document.createElement('span');
      badge.className = `money-change ${delta > 0 ? 'gain' : 'loss'}`;
      badge.textContent = `${delta > 0 ? '+' : '−'}${money(Math.abs(delta))}만`;
      badge.setAttribute('role', 'status');
      node.parentElement!.append(badge);
    }
    node.setAttribute('aria-label', `보유 금액 ${money(target)}만 원`);
    return { node, from, target };
  });
  lastBalanceTargets = targets;
  const paint = (progress: number) => {
    for (const { node, from, target } of changes) {
      const value = interpolateBalance(from, target, progress);
      node.dataset.amount = String(value);
      node.querySelector('.balance-number')!.textContent = money(value);
    }
  };
  if (reduced || changes.every(change => change.from === change.target)) { paint(1); return; }
  paint(0);
  const start = performance.now();
  const frame = (now: number) => {
    const progress = Math.min(1, (now - start) / 650);
    paint(progress);
    balanceFrame = progress < 1 ? requestAnimationFrame(frame) : null;
  };
  balanceFrame = requestAnimationFrame(frame);
}
async function showDestinationPhoto(tile: Tile) {
  photoRequest?.abort();
  const request = new AbortController();
  photoRequest = request;
  const container = root.querySelector<HTMLElement>('#destination-photo')!;
  const unavailable = () => {
    container.innerHTML = `<p>사진을 불러오지 못했어요. 구매는 계속할 수 있어요.</p><a href="https://ko.wikipedia.org/wiki/${encodeURIComponent(tile.landmark ?? tile.name)}" target="_blank" rel="noopener noreferrer">${escape(tile.landmark ?? tile.name)} 알아보기 ↗</a>`;
  };
  container.innerHTML = '<p>명소 사진을 불러오는 중…</p>';
  const timeout = window.setTimeout(() => request.abort(), 10000);
  try {
    const photo = await loadPackagedPhoto(tile.name, tile.landmark, request.signal, import.meta.env.BASE_URL);
    if (photoRequest !== request || !container.isConnected) return;
    if (!photo) { unavailable(); return; }
    container.innerHTML = `<a href="${escape(photo.sourceUrl)}" target="_blank" rel="noopener noreferrer"><img src="${escape(photo.url)}" alt="${escape(photo.title)} 사진" referrerpolicy="no-referrer" decoding="async" /></a><figcaption><strong>${escape(photo.title)}</strong> · ${escape(tile.name)}<br />사진: ${escape(photo.artist)} · <a href="${escape(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escape(photo.license)}</a> · <a href="${escape(photo.sourceUrl)}" target="_blank" rel="noopener noreferrer">출처</a> · <a href="${escape(photo.articleUrl)}" target="_blank" rel="noopener noreferrer">더 알아보기 ↗</a></figcaption>`;
    const image = container.querySelector('img')!;
    let retried = false;
    image.addEventListener('error', () => {
      if (photoRequest !== request || !container.isConnected) return;
      if (retried) { unavailable(); return; }
      retried = true;
      image.src = `${photo.url}?retry=1`;
    });
  } catch {
    if (photoRequest === request && container.isConnected) unavailable();
  } finally {
    window.clearTimeout(timeout);
  }
}
function randomDie(): number {
  const data = new Uint32Array(1);
  do { crypto.getRandomValues(data); } while (data[0] >= 4294967292);
  return data[0] % 6 + 1;
}
async function walkMovement(before: Game, result: Game) {
  const animated = game!;
  let bonusShown = false;
    for (const position of result.movement) {
      await new Promise(resolve => window.setTimeout(resolve, 180));
      animated.players[before.current].position = position;
      if (position === 0) {
        // Show the crossing bonus immediately; result already contains it once.
        animated.players[before.current].money += START_BONUS;
        refreshBalances(displayedBalances());
      }
      const scroller = root.querySelector<HTMLDivElement>('.board-scroll')!;
      scroller.innerHTML = board(animated);
      const active = scroller.querySelector<HTMLElement>('.tile.active')!;
      scroller.scrollLeft = active.offsetLeft - (scroller.clientWidth - active.clientWidth) / 2;
      if (position === 0) {
        bonusShown = true;
        effects.play([{ type: 'bonus', player: before.current, amount: START_BONUS }]);
      }
    }
  return bonusShown;
}
async function takeTravel(destination: number) {
  if (moving || !game || game.phase !== 'travel') return;
  const before = game;
  const result = chooseTravelDestination(before, destination);
  if (result === before) return;
  pickingTravelGame = null;
  const notice = getIslandNotice(before, result);
  pendingIslandNotice = notice ? { game: result, notice } : null;
  if (!effects.motionEnabled) { updateGame(result, before); return; }
  moving = true;
  game = structuredClone(before);
  render();
  root.querySelectorAll<HTMLButtonElement>('button:not(.landmark-badge)').forEach(button => { button.disabled = true; });
  effects.playSound('card');
  let bonusShown = false;
  try { bonusShown = await walkMovement(before, result); }
  finally { moving = false; updateGame(result, before, bonusShown); }
}
function announceIslandEscape(before: Game): Promise<void> {
  root.insertAdjacentHTML('beforeend', `<dialog id="island-escape" aria-labelledby="island-escape-title"><div class="event-icon" aria-hidden="true">🏝️</div><p class="popup-traveler">${escape(before.players[before.current].name)}님의 무인도 소식</p><h2 id="island-escape-title">더블! 무인도 탈출 성공!</h2><p>확인하면 주사위 합만큼 이동하고,<br />도착한 칸의 처리를 이어가요.</p><button class="primary" id="confirm-island-escape" autofocus>확인하고 이동</button></dialog>`);
  const dialog = root.querySelector<HTMLDialogElement>('#island-escape')!;
  return new Promise(resolve => {
    const confirm = () => dismissDialog(dialog, () => { dialog.remove(); resolve(); });
    dialog.querySelector('#confirm-island-escape')!.addEventListener('click', confirm);
    dialog.addEventListener('cancel', event => { event.preventDefault(); confirm(); });
    dialog.showModal();
    effects.play([{ type: 'escape', player: before.current, position: before.players[before.current].position }]);
    scheduleBot();
  });
}
async function throwDice() {
  if (moving || !game || game.phase !== 'roll') return;
  const before = game;
  const result = roll(before, [randomDie(), randomDie()]);
  const escaping = before.players[before.current].islandTurns > 0 && result.movement.length > 0;
  const notice = getIslandNotice(before, result);
  pendingIslandNotice = notice && !escaping ? { game: result, notice } : null;
  if (!effects.motionEnabled) {
    if (escaping) {
      moving = true;
      game = structuredClone(before);
      game.dice = result.dice;
      render();
      await announceIslandEscape(before);
      moving = false;
    }
    updateGame(result, before, false, escaping);
    return;
  }
  let bonusShown = false;
  effects.playSound('dice');
  moving = true;
  game = structuredClone(before);
  game.extraRoll = false;
  render();
  root.querySelectorAll<HTMLButtonElement>('button:not(.landmark-badge)').forEach(button => { button.disabled = true; });
  const primary = root.querySelector<HTMLButtonElement>('[data-primary-action]');
  if (primary) primary.textContent = '주사위 굴리는 중…';
  try {
    const display = root.querySelector<HTMLElement>('.dice-result')!;
    display.classList.add('rolling');
    display.classList.toggle('roll-light', effects.light);
    display.setAttribute('role', 'img');
    display.setAttribute('aria-label', '주사위를 굴리는 중');
    display.querySelector('.double-label')!.textContent = '주사위를 굴리는 중…';
    for (let frame = 0; frame < 10; frame++) {
      const preview = [randomDie(), randomDie()];
      display.querySelectorAll('.die').forEach((die, index) => {
        (die.querySelector('.die-face') as HTMLElement).dataset.value = String(preview[index]);
        die.querySelector('strong')!.textContent = String(preview[index]);
      });
      display.querySelector('.dice-total strong')!.textContent = String(preview[0] + preview[1]);
      await new Promise(resolve => window.setTimeout(resolve, 45 + frame * 7));
    }
    // Preview values are visual only; resolve the game with the final roll once.
    game.dice = result.dice;
    const isDouble = result.dice[0] === result.dice[1];
    if (isDouble) effects.playSound('double');
    display.outerHTML = diceDisplay({ ...game, extraRoll: result.extraRoll }, isDouble);
    const settledDice = root.querySelector<HTMLElement>('.dice-result')!;
    settledDice.classList.add('dice-settling');
    settledDice.classList.toggle('roll-light', effects.light);
    if (!isDouble) effects.playSound('land');
    await new Promise(resolve => window.setTimeout(resolve, isDouble ? 700 : 280));
    if (escaping) {
      await announceIslandEscape(before);
      game.players[before.current].islandTurns = 0;
    }
    if (primary) primary.textContent = result.movement.length ? '이동 중…' : '결과 확인 중…';
    bonusShown = await walkMovement(before, result);
  } finally {
    moving = false;
    updateGame(result, before, bonusShown, escaping);
  }
}
function lobby() {
  return `<section class="panel"><span class="eyebrow">READY, SET, TRAVEL</span><h2>여행을 준비해요</h2><p class="muted">가족의 이름을 정하면 새로운 도시 여행이 시작돼요.</p><label class="field-label">함께할 여행자</label><div class="count-options">${[2,3,4].map(n => `<button data-count="${n}" class="${n === playerCount ? 'selected' : ''}" aria-pressed="${n === playerCount}">${n}명</button>`).join('')}</div><div class="name-list">${names.slice(0, playerCount).map((name, i) => `<div class="name-row"><span class="avatar" style="--player:${colors[i]}">${i + 1}</span><input aria-label="${i + 1}번 여행자 이름" data-name="${i}" maxlength="12" value="${escape(name)}" autocomplete="off" /><button type="button" class="bot-toggle ${bots[i] ? 'selected' : ''}" data-bot="${i}" aria-label="${i + 1}번 여행자 봇" aria-pressed="${bots[i]}" ${!bots[i] && bots.slice(0, playerCount).filter(bot => !bot).length === 1 ? 'disabled title="최소 한 명은 직접 플레이해야 합니다"' : ''}><span aria-hidden="true">🤖</span></button></div>`).join('')}</div><p class="lobby-hint">이름을 눌러 수정하세요 · 최소 1명은 직접 플레이해요</p><div class="ticket"><span>여행 준비금</span><strong>${money(startingMoney(playerCount))} <small>만 원 / 인</small></strong></div><button class="primary" id="start">여행 시작하기 <span>→</span></button><p class="panel-note">새 게임마다 다양한 나라의 도시를 새로 뽑아요.</p></section><div class="tip"><span>♡</span><div><strong>오늘은 함께 앉아볼까요?</strong><p>차례가 끝나면 다음 가족에게 기기를 건네주세요.</p></div></div>`;
}
function arrivalMessage(state: Game): string {
  return state.log.find(message => !message.startsWith('더블!')) ?? state.log[0];
}
function playPanel(state: Game) {
  const current = state.players[state.current];
  const tile = state.boardTiles[current.position];
  const winner = state.players.find(p => !p.bankrupt)!;
  const investing = state.phase === 'purchase' || state.phase === 'upgrade';
  const action = state.phase === 'travel'
    ? '<button class="primary" disabled>지도에서 무료 여행 목적지를 선택하세요</button>'
    : state.phase === 'festival'
    ? '<button class="primary" disabled>세계 축제 확인 중…</button>'
    : state.phase === 'disaster'
    ? '<button class="primary" disabled>자연재해 확인 중…</button>'
    : state.phase === 'fund'
    ? '<button class="primary" disabled>여행기금·선물 확인 중…</button>'
    : state.phase === 'rent'
    ? '<button class="primary" disabled>통행료 확인 중…</button>'
    : state.phase === 'event'
    ? '<button class="primary" disabled>여행의 변수 카드 확인 중…</button>'
    : state.phase === 'purchase'
    ? '<button class="primary" disabled>구매 선택 중…</button>'
    : state.phase === 'upgrade'
    ? '<button class="primary" disabled>명소 구매 선택 중…</button>'
    : state.phase === 'roll'
    ? '<button class="primary" id="roll" data-primary-action aria-keyshortcuts="Space">주사위 굴리기 <span aria-hidden="true">🎲</span></button>'
    : state.phase === 'end'
    ? `<button class="primary" id="next" data-primary-action aria-keyshortcuts="Space">${state.extraRoll ? '도착 처리 완료 · 추가 주사위 준비 →' : '다음 여행자에게 기기 전달 →'}</button>`
    : '<button class="primary" data-new-game>새 여행 시작하기</button>';
  return `<section class="panel play-panel" style="--turn-color:${colors[state.phase === 'finished' ? state.players.indexOf(winner) : state.current]}">
    <div class="turn-heading"><span class="eyebrow">TURN ${state.turns.toString().padStart(2, '0')}</span><h2>${state.phase === 'finished' ? `${escape(winner.name)} 승리!` : `${escape(current.name)}의 차례${current.isBot ? ' · 봇' : ''}`}</h2><p class="muted" role="status">${state.phase === 'roll' ? '기기를 받았다면 주사위를 굴려주세요.' : state.phase === 'finished' ? '함께한 여행, 즐거우셨나요?' : `${tile.name}에 도착했어요.`}</p></div>
    <div class="players">${state.players.map((p, i) => `<div data-player="${i}" class="player-row ${state.current === i ? 'current' : ''} ${p.bankrupt ? 'eliminated' : ''}"><span class="avatar" style="--player:${colors[i]}">${i + 1}</span><div><strong>${escape(p.name)}${p.isBot ? ' <span class="bot-tag">🤖</span>' : ''}</strong><small>${p.bankrupt ? '탈락 · 여행 종료' : p.islandTurns ? `무인도 · 남은 시도 ${p.islandTurns}회` : `${Object.values(state.owners).filter(id => id === i).length}개 도시`}</small></div><b data-balance="${i}" data-amount="${p.money}" aria-label="보유 금액 ${money(p.money)}만 원"><span class="balance-number">${money(p.money)}</span><small> 만</small></b></div>`).join('')}</div>
    <div class="turn-actions ${investing ? 'can-buy' : ''}"><div class="action-details"><div class="mobile-turn-label">${state.phase === 'finished' ? `🏆 ${escape(winner.name)} 우승!` : `${escape(current.name)}의 차례${current.isBot ? ' · 봇' : ''}`}</div>${investing ? `<span>${escape(tile.name)}<br />통행료 ${cityRent(state, current.position, false)} → ${cityRent(state, current.position, true)}만 원</span><strong>${state.phase === 'upgrade' ? landmarkPrice(tile) : tile.price}<small>만 원</small></strong>` : `<span>${state.phase === 'roll' ? '다음 도시로 떠날 준비가 됐나요?' : state.phase === 'finished' ? '다음 여행도 함께해요.' : escape(arrivalMessage(state))}</span>`}</div>
    ${action}<div class="secondary-slot">${investing ? '<button class="secondary" id="next">구매하지 않고 계속하기</button>' : ''}</div><p class="keyboard-hint">스페이스 키로 행동 버튼 실행</p></div>
    <button class="text-button" id="restart">${state.phase === 'finished' ? '새 여행 시작하기' : '여행 다시 준비하기'}</button></section>
    <section class="history"><details id="travel-history" ${historyExpanded || window.innerWidth >= WIDE_BOARD_MIN_WIDTH ? 'open' : ''}><summary>여행 기록 보기</summary><ol aria-live="polite" aria-relevant="additions">${state.log.slice(0, 5).map((line, i) => `<li${i === 0 ? ' class="latest"' : ''}>${escape(line)}</li>`).join('')}</ol></details></section>`;
}
// Register once: render() replaces the controls after every action.
let spaceHeld = false;
document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return;
  if (!game) return;
  const dialogs = [...root.querySelectorAll<HTMLDialogElement>('dialog[open]')];
  if (dialogs.length) {
    if (dialogs.length !== 1 || !['event-card', 'disaster-notice', 'festival-notice', 'travel-deal-notice'].includes(dialogs[0].id)) return;
    event.preventDefault();
    if (spaceHeld || event.repeat) return;
    spaceHeld = true;
    const dialog = dialogs[0];
    if (moving || dialog.inert || dialog.classList.contains('closing')) return;
    const confirm = dialog.querySelector<HTMLButtonElement>('#resolve-event, #resolve-disaster, #resolve-festival, #pick-travel');
    if (confirm && !confirm.disabled) confirm.click();
    return;
  }
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
  const focusedControl = target?.closest('button, a, [role="button"]');
  if (focusedControl && !focusedControl.matches('[data-primary-action]')) return;
  const button = document.querySelector<HTMLButtonElement>('[data-primary-action]');
  if (!button || button.disabled) return;
  event.preventDefault();
  if (spaceHeld || event.repeat) return;
  spaceHeld = true;
  button.click();
});
document.addEventListener('keyup', event => {
  if (event.code !== 'Space') return;
  if (spaceHeld) event.preventDefault();
  spaceHeld = false;
});
window.addEventListener('blur', () => { spaceHeld = false; });
render();
