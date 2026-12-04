// 단독 팝업 노출 설정(시간·연령) 공용 상수/검증 — DB CHECK 와 같은 규칙

export const AGE_GROUPS = [
  { value: 'under20', label: '20대 미만' },
  { value: '20s', label: '20대' },
  { value: '30s', label: '30대' },
  { value: '40s', label: '40대' },
  { value: '50s', label: '50대' },
  { value: '60plus', label: '60대 이상' },
] as const;

export type AgeGroup = (typeof AGE_GROUPS)[number]['value'];

const AGE_GROUP_VALUES: string[] = AGE_GROUPS.map((g) => g.value);

export interface SoloTargeting {
  /** 'HH:MM' 또는 'HH:MM:SS'. null 이면 전체 시간 (종료와 함께 null/값) */
  displayStartTime: string | null;
  displayEndTime: string | null;
  /** null 이면 전체 연령 */
  targetAgeGroups: AgeGroup[] | null;
}

/** 시간 선택지: 정시 단위 00:00 ~ 23:00 */
export const HOUR_OPTIONS: string[] = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);

/** DB time('12:00:00') → 'HH:MM' */
export const toHm = (t: string | null): string | null => (t ? t.slice(0, 5) : null);

/** 저장 전 검증. 문제가 없으면 null, 있으면 안내 문구 */
export function targetingError(t: SoloTargeting): string | null {
  const { displayStartTime: s, displayEndTime: e, targetAgeGroups: ages } = t;
  if ((s === null) !== (e === null)) return '노출 시작·종료 시간을 모두 선택해 주세요.';
  if (s !== null && toHm(s) === toHm(e)) return '시작 시간과 종료 시간은 같을 수 없습니다.';
  if (ages !== null) {
    if (ages.length === 0) return '대상 연령을 하나 이상 선택해 주세요.';
    if (!ages.every((a) => AGE_GROUP_VALUES.includes(a))) return '대상 연령 값이 올바르지 않습니다.';
  }
  return null;
}

/** 설정 요약 — 예: "매일 12:00~23:00 · 30대, 40대" / "전체 시간 · 전체 연령" */
export function targetingSummary(t: SoloTargeting): string {
  const s = toHm(t.displayStartTime);
  const e = toHm(t.displayEndTime);
  const time = s && e ? `매일 ${s}~${e}${s > e ? '(다음날)' : ''}` : '전체 시간';
  const age = t.targetAgeGroups
    ? AGE_GROUPS.filter((g) => t.targetAgeGroups!.includes(g.value)).map((g) => g.label).join(', ')
    : '전체 연령';
  return `${time} · ${age}`;
}

const AGE_SHORT: Record<AgeGroup, string> = {
  under20: '20대미만', '20s': '20', '30s': '30', '40s': '40', '50s': '50', '60plus': '60+',
};

/** 목록 표용 짧은 요약 — 예: "12~23시 · 30·40대" / "22~02시(다음날)" / "전체" */
export function targetingShort(t: SoloTargeting): string {
  const s = toHm(t.displayStartTime);
  const e = toHm(t.displayEndTime);
  const hour = (hm: string) => hm.slice(0, 2);
  const time = s && e ? `${hour(s)}~${hour(e)}시${s > e ? '(다음날)' : ''}` : null;
  const picked = t.targetAgeGroups ? AGE_GROUPS.filter((g) => t.targetAgeGroups!.includes(g.value)) : [];
  // 숫자만 있는 그룹(20~50)은 '·'로 묶고 '대'를 한 번만 붙인다. 예외 그룹(20대 미만·60대 이상)은 따로 붙인다
  const nums = picked.filter((g) => /^\d0s$/.test(g.value)).map((g) => AGE_SHORT[g.value]);
  const extras = picked.filter((g) => !/^\d0s$/.test(g.value)).map((g) => g.label);
  const ageParts = [nums.length ? `${nums.join('·')}대` : null, ...extras].filter(Boolean);
  const age = ageParts.length ? ageParts.join('·') : null;
  return [time, age].filter(Boolean).join(' · ') || '전체';
}
