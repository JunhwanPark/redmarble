export type EventEffect =
  | { type: 'money'; amount: number }
  | { type: 'maintenance'; amount: number; per: 'city' | 'landmark' }
  | { type: 'sellHighest' | 'freeUpgrade' | 'fundDonation' | 'fundGift' };
export type EventCard = { id: string; title: string; description: string; effect: EventEffect };

export const eventCards: EventCard[] = [
  { id: 'sale', title: '반액 대매출!', description: '가장 비싼 내 도시를 도시 구매가의 절반에 은행으로 재판매하세요. 명소도 함께 반납하며 명소 값은 돌려받지 못해요. 도시가 없으면 웃으며 통과!', effect: { type: 'sellHighest' } },
  { id: 'scholarship', title: '장학금 수령!', description: '세계 도시 이름을 척척! 은행에서 장학금 100만 원을 받으세요.', effect: { type: 'money', amount: 100 } },
  { id: 'speeding', title: '과속 범칙금!', description: '주사위보다 빨리 달렸나요? 은행에 50만 원을 내세요.', effect: { type: 'money', amount: -50 } },
  { id: 'lottery', title: '영수증 복권 당첨!', description: '버리지 않은 영수증이 효자네요. 은행에서 150만 원을 받으세요.', effect: { type: 'money', amount: 150 } },
  { id: 'souvenir', title: '기념품 과소비!', description: '냉장고 자석을 냉장고보다 많이 샀어요. 은행에 80만 원을 내세요.', effect: { type: 'money', amount: -80 } },
  { id: 'busking', title: '길거리 공연 대성공!', description: '흥겨운 춤에 모자가 가득! 은행에서 70만 원을 받으세요.', effect: { type: 'money', amount: 70 } },
  { id: 'luggage', title: '가방이 너무 무거워!', description: '돌멩이를 기념품으로 챙겼군요. 은행에 수하물 요금 40만 원을 내세요.', effect: { type: 'money', amount: -40 } },
  { id: 'photo', title: '인생 사진 공모전!', description: '엄지손가락이 렌즈를 가렸는데 예술이 됐어요! 은행에서 120만 원을 받으세요.', effect: { type: 'money', amount: 120 } },
  { id: 'taxi', title: '택시로 한 바퀴!', description: '호텔이 바로 뒤였어요. 은행에 택시비 60만 원을 내세요.', effect: { type: 'money', amount: -60 } },
  { id: 'refund', title: '숨은 보증금 찾기!', description: '오래된 외투에서 보증금 영수증 발견! 은행에서 90만 원을 받으세요.', effect: { type: 'money', amount: 90 } },
  { id: 'buffet', title: '뷔페의 전설!', description: '접시를 너무 높이 쌓았어요. 은행에 식비 70만 원을 내세요.', effect: { type: 'money', amount: -70 } },
  { id: 'guide', title: '일일 가이드 데뷔!', description: '길을 알려줬더니 여행 가이드로 채용됐어요. 은행에서 80만 원을 받으세요.', effect: { type: 'money', amount: 80 } },
  { id: 'umbrella', title: '우산은 어디에?', description: '호텔마다 우산을 하나씩 두고 왔네요. 은행에 30만 원을 내세요.', effect: { type: 'money', amount: -30 } },
  { id: 'quiz', title: '국기 퀴즈 챔피언!', description: '깃발만 보고 나라도 척척! 은행에서 130만 원을 받으세요.', effect: { type: 'money', amount: 130 } },
  { id: 'roaming', title: '로밍 요금 폭탄!', description: '고양이 영상을 너무 많이 봤어요. 은행에 100만 원을 내세요.', effect: { type: 'money', amount: -100 } },
  { id: 'review', title: '맛집 후기 스타!', description: '별 다섯 개 후기가 인기 폭발! 은행에서 60만 원을 받으세요.', effect: { type: 'money', amount: 60 } },
  { id: 'laundry', title: '양말의 대탈출!', description: '세탁기에서 양말이 사라졌어요. 은행에 세탁비와 양말 값 20만 원을 내세요.', effect: { type: 'money', amount: -20 } },
  { id: 'upgrade', title: '친절왕 무료 공사!', description: '친절한 인사에 건축가가 감동했어요. 명소가 없는 내 도시 중 가장 저렴한 곳에 명소를 무료로 지어요. 해당 도시가 없으면 통과!', effect: { type: 'freeUpgrade' } },
  { id: 'cleaning', title: '우리 동네 대청소!', description: '내 도시 한 곳당 10만 원을 은행에 내세요. 먼지까지 관광객이 될 순 없죠!', effect: { type: 'maintenance', per: 'city', amount: 10 } },
  { id: 'lights', title: '반짝반짝 야간 개장!', description: '내 명소 한 곳당 조명 전기료 30만 원을 은행에 내세요.', effect: { type: 'maintenance', per: 'landmark', amount: 30 } },
  { id: 'painting', title: '도시 새 단장!', description: '내 도시 한 곳당 페인트 비용 20만 원을 은행에 내세요. 무지개색도 괜찮겠죠?', effect: { type: 'maintenance', per: 'city', amount: 20 } },
  { id: 'pigeons', title: '비둘기 퇴근 시간!', description: '내 명소 한 곳당 청소비 10만 원을 은행에 내세요. 비둘기는 무료 입장이래요.', effect: { type: 'maintenance', per: 'landmark', amount: 10 } },
  { id: 'donation', title: '통 큰 여행 후원!', description: '공동 여행 기금에 50만 원을 적립하세요. 다음 선물의 주인공은 누구?', effect: { type: 'fundDonation' } },
  { id: 'gift', title: '기금 선물 배송 완료!', description: '공동 여행 기금에 쌓인 금액을 전부 받으세요. 비어 있다면 마음만 받기!', effect: { type: 'fundGift' } },
  { id: 'lost', title: '길 잃은 지갑의 귀환!', description: '지갑을 찾아준 보답이 도착했어요. 은행에서 110만 원을 받으세요.', effect: { type: 'money', amount: 110 } },
  { id: 'birthday', title: '오늘은 생일인 척!', description: '은행이 진짜인 줄 알았나 봐요. 축하금 50만 원을 받으세요.', effect: { type: 'money', amount: 50 } },
  { id: 'snack', title: '간식은 못 참지!', description: '현지 과자를 전부 맛봤어요. 은행에 45만 원을 내세요.', effect: { type: 'money', amount: -45 } },
  { id: 'contest', title: '여행 일기 대상!', description: '첫 문장이 아직도 기억나요. 오늘도 신났다! 은행에서 140만 원을 받으세요.', effect: { type: 'money', amount: 140 } },
  { id: 'coupon', title: '쿠폰 부자의 승리!', description: '차곡차곡 모은 쿠폰이 현금으로! 은행에서 40만 원을 받으세요.', effect: { type: 'money', amount: 40 } },
  { id: 'seat', title: '창가 자리의 유혹!', description: '구름 사진만 300장 찍었어요. 은행에 좌석 변경료 35만 원을 내세요.', effect: { type: 'money', amount: -35 } },
];

export function shuffledEvents(random: () => number): EventCard[] {
  const deck = structuredClone(eventCards);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
