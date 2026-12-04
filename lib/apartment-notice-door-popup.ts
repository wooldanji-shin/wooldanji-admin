import { toast } from 'sonner';
import type { createClient } from '@/lib/supabase/client';

type Client = ReturnType<typeof createClient>;

/** 공지가 하나도 없을 때 켜는 사람에게 보여 주는 안내 (켜기는 막지 않는다) */
const NO_NOTICE_MESSAGE = '등록된 공지가 하나도 없어요. 공지를 등록해야 문열림 팝업에 나와요.';

/** 오늘(한국 날짜) 'YYYY-MM-DD' — 서버 apt_notice_visible 의 endDate 비교와 같은 기준 */
const kstToday = (): string => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

/** '공지 문열림 팝업' 설정 저장. RLS 로 막히면 에러 없이 0행이라 결과 행으로 성공 여부를 판단한다 */
export async function saveNoticeDoorPopupEnabled(
  supabase: Client,
  apartmentId: string,
  enabled: boolean,
): Promise<boolean> {
  const { data, error } = await (supabase as any)
    .from('apartment_notice_settings')
    .upsert(
      { apartmentId, doorPopupEnabled: enabled, updatedAt: new Date().toISOString() },
      { onConflict: 'apartmentId' },
    )
    .select('apartmentId');
  if (error || !data || data.length === 0) {
    console.error('공지 팝업 설정 저장 실패:', error);
    return false;
  }
  return true;
}

/** 켠 직후 호출 — 그 아파트에 보이는 공지(삭제 안 됨, 종료일 안 지남; 동 지정은 무시)가 0건이면 안내만 띄운다 */
export async function warnIfNoVisibleNotice(supabase: Client, apartmentId: string): Promise<void> {
  const { count, error } = await (supabase as any)
    .from('apartment_notices')
    .select('id', { count: 'exact', head: true })
    .eq('apartmentId', apartmentId)
    .is('deletedAt', null)
    .or(`endDate.is.null,endDate.gte.${kstToday()}`);
  if (error) {
    console.error('공지 개수 조회 실패:', error);
    return;
  }
  if (count === 0) toast.warning(NO_NOTICE_MESSAGE);
}
