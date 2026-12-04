// 허용 번호 형식: 휴대폰 / 서울 / 지역 / 대표번호 / 안심번호
const _PHONE_PATTERNS: RegExp[] = [
  /^01[016789]\d{7,8}$/,
  /^02\d{7,8}$/,
  /^0[3-6][1-5]\d{7,8}$/,
  /^1[5-9]\d{6}$/,
  /^050\d{8,9}$/,
];

const _HOURS_SUMMARY_SUFFIX = '…';

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function isValidContactPhone(digits: string): boolean {
  return _PHONE_PATTERNS.some((pattern) => pattern.test(digits));
}

// 목록 표시용 하이픈 포맷 (형식을 모르면 원문 그대로)
export function formatContactPhone(digits: string): string {
  if (/^1[5-9]\d{6}$/.test(digits)) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  if (digits.startsWith('02')) return hyphenate(digits, 2);
  if (digits.startsWith('050')) return hyphenate(digits, 4);
  if (digits.startsWith('0')) return hyphenate(digits, 3);
  return digits;
}

// 앞 prefixLen자리 + 가운데 + 끝 4자리
function hyphenate(digits: string, prefixLen: number): string {
  const prefix = digits.slice(0, prefixLen);
  const middle = digits.slice(prefixLen, -4);
  const last = digits.slice(-4);
  if (!middle) return digits;
  return `${prefix}-${middle}-${last}`;
}

// 여러 줄이면 첫 줄 + …
export function summarizeHours(hoursText: string | null): string {
  const lines = (hoursText ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return '-';
  return lines.length > 1 ? `${lines[0]}${_HOURS_SUMMARY_SUFFIX}` : lines[0];
}

const _ERROR_MESSAGES: Array<[string, string]> = [
  ['FORBIDDEN', '이 아파트의 연락처를 관리할 권한이 없어요.'],
  ['DUPLICATE_IDS', '순서 정보가 올바르지 않아요. 새로고침 후 다시 시도해 주세요.'],
  ['CONTACT_NOT_IN_APARTMENT', '목록이 최신이 아니에요. 새로고침 후 다시 시도해 주세요.'],
  ['CONTACT_INACTIVE', '노출이 꺼진 연락처는 관리사무소 대표로 지정할 수 없어요.'],
  ['uq_apartment_contacts_active_office', '관리사무소 대표는 하나만 지정할 수 있어요.'],
  ['apartment_contacts_phoneNumber_check', '전화번호 형식이 올바르지 않아요.'],
  ['apartment_contacts_name_check', '시설명을 입력해 주세요.'],
];

// RPC 예외 코드·제약 위반 → 한국어 문구
export function toContactErrorMessage(error: unknown, fallback: string): string {
  const { message = '', code = '' } = (error ?? {}) as { message?: string; code?: string };
  const matched = _ERROR_MESSAGES.find(([key]) => message.includes(key));
  if (matched) return matched[1];
  if (code === '23505') return '관리사무소 대표는 하나만 지정할 수 있어요.';
  if (code === '42501') return _ERROR_MESSAGES[0][1];
  return fallback;
}
