import type { SupabaseClient } from '@supabase/supabase-js';

/** 아파트별·일별 문열림 (2026-12 부터 기록, 탈퇴해도 줄지 않음) */
export interface DoorOpenDailyRow {
  apartmentId: string;
  date: string;
  count: number;
}

interface DoorOpenDailyRpcRow {
  apartment_id: string;
  open_date: string;
  open_count: number;
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 한국 날짜 'YYYY-MM-DD' — offsetDays 가 -1 이면 어제 */
export function kstDateString(offsetDays = 0): string {
  return new Date(Date.now() + KST_OFFSET_MS + offsetDays * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

export async function fetchDoorOpenDaily(
  supabase: SupabaseClient,
  { days, apartmentId }: { days: number; apartmentId?: string },
): Promise<DoorOpenDailyRow[]> {
  const { data, error } = await supabase.rpc('admin_get_apartment_door_open_daily', {
    p_days: days,
    p_apartment_id: apartmentId ?? null,
  });
  if (error) throw error;
  return ((data ?? []) as DoorOpenDailyRpcRow[]).map((r) => ({
    apartmentId: r.apartment_id,
    date: r.open_date,
    count: r.open_count,
  }));
}

/** 어제(한국 날짜) 아파트별 문열림 횟수 */
export function yesterdayCountMap(rows: DoorOpenDailyRow[]): Map<string, number> {
  const yesterday = kstDateString(-1);
  return new Map(rows.filter((r) => r.date === yesterday).map((r) => [r.apartmentId, r.count]));
}
