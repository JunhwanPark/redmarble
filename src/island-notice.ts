import type { Game } from './game.ts';

export function getIslandNotice(before: Game, after: Game) {
  const player = after.players[before.current];
  if (after.movement.length > 0 && player.position === after.boardSide - 1) {
    return { title: '무인도에 도착했어요!', description: '다음 내 차례부터 더블이 나오면 탈출해요. 최대 3회 쉬고 나면 다음 차례에는 자유롭게 출발합니다.', remaining: player.islandTurns };
  }
  if (before.players[before.current].islandTurns === 0) return null;
  if (after.movement.length > 0) {
    return { title: '더블! 무인도 탈출 성공!', description: '더블이 나와 무인도를 탈출했어요. 이동한 칸의 처리를 이어가요.', remaining: null };
  }
  return {
    title: player.islandTurns > 0 ? '아직 무인도에 있어요' : '무인도에서 3회를 쉬었어요',
    description: player.islandTurns > 0 ? '이번에는 더블이 나오지 않았어요. 다음 내 차례에 다시 도전해요.' : '다음 내 차례에는 더블이 아니어도 자유롭게 출발해요!',
    remaining: player.islandTurns,
  };
}
