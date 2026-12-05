/**
 * 시안 미리보기 스위치: 주소 뒤에 ?preview=zoom,voice 처럼 붙였을 때만 켜짐
 * (기본 화면은 그대로 두고 새 디자인·기능을 먼저 보여 주기 위함)
 */
const params = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search)

export const previews = new Set(
  (params?.get('preview') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
)
