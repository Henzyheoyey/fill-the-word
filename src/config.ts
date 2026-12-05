/**
 * 학습 방향 = 화면 언어(UI)에 따라 정해짐.
 * - target: 위쪽, 빈칸으로 채우는 언어 (bible/{book}/{chapter}/{target}.json 의 ⟦word⟧)
 * - native: 아래쪽, 전체를 읽는 모국어 본문
 * 한국어 사용자 → 영어 빈칸 + 한글 본문 / 영어 사용자 → 한글 빈칸 + 영어 본문
 * 본문은 `npm run content` (scripts/build-content.mjs) 로 data/raw 에서 생성합니다.
 */
export const DIRECTIONS: Record<string, { target: string; native: string }> = {
  ko: { target: 'en', native: 'ko' },
  en: { target: 'ko', native: 'en' },
}
export const directionFor = (ui: string) => DIRECTIONS[ui] ?? DIRECTIONS.ko

export const LEARNING = {
  /** 처음 화면 언어 */
  ui: 'ko',
} as const

/**
 * '추천순' 책 순서 (영어 성경 입문자에게 권하는 순서).
 * 등록된 책만 사용되므로, 아직 없는 책이 섞여 있어도 됩니다.
 */
export const RECOMMENDED_BOOKS = [
  'john', 'genesis', 'luke', 'mark', 'matthew', 'acts', 'exodus', 'romans', 'psalms', 'proverbs',
]
