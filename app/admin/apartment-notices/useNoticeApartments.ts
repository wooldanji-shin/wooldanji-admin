import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuthUser } from '@/components/auth-user-context';
import type { ApartmentOption } from '@/components/apartment-combobox';

/** 아파트 필터 목록 — MANAGER는 담당 아파트만, 그 외(SUPER_ADMIN)는 전체 */
export function useNoticeApartments(): ApartmentOption[] {
  const authUser = useAuthUser();
  const [apartments, setApartments] = useState<ApartmentOption[]>([]);

  useEffect(() => {
    const supabase = createClient();
    const isOnlyManager = authUser.roles.includes('MANAGER') && !authUser.roles.includes('SUPER_ADMIN');

    const load = async (): Promise<void> => {
      let query = supabase.from('apartments').select('id, name').order('name');
      if (isOnlyManager) {
        const { data: links } = await supabase
          .from('manager_apartments')
          .select('apartmentId')
          .eq('managerId', authUser.id);
        const ids = (links ?? []).map((l: { apartmentId: string }) => l.apartmentId);
        if (ids.length === 0) return;
        query = query.in('id', ids);
      }
      const { data } = await query;
      setApartments((data ?? []) as ApartmentOption[]);
    };
    load();
  }, [authUser.id, authUser.roles]);

  return apartments;
}
