import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/ads/solo-popup-server';
import { targetingError, type SoloTargeting } from '@/lib/ads/solo-popup-targeting';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/** 노출 시간·대상 연령 설정 저장 (DB CHECK 와 같은 규칙으로 서버에서도 검증) */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { supabase, error } = await requireAdmin();
    if (error) return error;

    const body = await request.json().catch(() => ({}));
    const targeting: SoloTargeting = {
      displayStartTime: body?.displayStartTime || null,
      displayEndTime: body?.displayEndTime || null,
      targetAgeGroups: Array.isArray(body?.targetAgeGroups) ? body.targetAgeGroups : null,
    };
    const times = [targeting.displayStartTime, targeting.displayEndTime];
    if (times.some((t) => t !== null && !TIME_PATTERN.test(t))) {
      return NextResponse.json({ error: '시간 형식이 올바르지 않습니다.' }, { status: 400 });
    }
    const invalid = targetingError(targeting);
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });

    const { error: updateError } = await (supabase as any)
      .from('solo_popup_ads_v2')
      .update(targeting)
      .eq('id', id);
    if (updateError) {
      console.error('Failed to update targeting:', updateError);
      return NextResponse.json({ error: '노출 설정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Server error:', err);
    return NextResponse.json({ error: '일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' }, { status: 500 });
  }
}
