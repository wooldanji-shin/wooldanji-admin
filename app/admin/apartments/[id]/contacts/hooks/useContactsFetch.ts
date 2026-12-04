import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { getSessionUser } from '@/lib/auth';
import type { ApartmentContact, SupabaseClient } from '../types';

const _CONTACT_COLUMNS =
  'id, apartmentId, name, phoneNumber, hoursText, isOffice, sortOrder, isActive';

export interface UseContactsFetchReturn {
  apartmentName: string;
  contacts: ApartmentContact[];
  setContacts: React.Dispatch<React.SetStateAction<ApartmentContact[]>>;
  loading: boolean;
  refetch: () => Promise<void>;
}

// MANAGER는 담당 아파트만 접근 (RLS가 최종 방어선, 여기선 URL 직접 접근을 화면에서 막는다)
async function assertApartmentAccess(supabase: SupabaseClient, apartmentId: string): Promise<void> {
  const { data: { user } } = await getSessionUser();
  if (!user) throw new Error('로그인이 필요합니다.');

  const { data: roles } = await supabase.from('user_roles').select('role').eq('userId', user.id);
  const roleNames = (roles ?? []).map((r: { role: string }) => r.role);
  if (roleNames.includes('SUPER_ADMIN')) return;
  if (!roleNames.includes('MANAGER')) throw new Error('이 아파트에 대한 접근 권한이 없습니다.');

  const { data: links } = await supabase
    .from('manager_apartments')
    .select('apartmentId')
    .eq('managerId', user.id)
    .eq('apartmentId', apartmentId);
  if (!links || links.length === 0) throw new Error('이 아파트에 대한 접근 권한이 없습니다.');
}

export function useContactsFetch(
  supabase: SupabaseClient,
  params: Promise<{ id: string }>,
): UseContactsFetchReturn & { apartmentId: string } {
  const router = useRouter();
  const [apartmentId, setApartmentId] = useState('');
  const [apartmentName, setApartmentName] = useState('');
  const [contacts, setContacts] = useState<ApartmentContact[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    params.then((p) => setApartmentId(p.id));
  }, [params]);

  const refetch = useCallback(async (): Promise<void> => {
    if (!apartmentId) return;
    const { data, error } = await supabase
      .from('apartment_contacts')
      .select(_CONTACT_COLUMNS)
      .eq('apartmentId', apartmentId)
      .order('sortOrder', { ascending: true })
      .order('createdAt', { ascending: true });
    if (error) {
      toast.error('연락처를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      return;
    }
    setContacts((data ?? []) as unknown as ApartmentContact[]);
  }, [supabase, apartmentId]);

  useEffect(() => {
    if (!apartmentId) return;
    const load = async (): Promise<void> => {
      try {
        await assertApartmentAccess(supabase, apartmentId);
        const { data: apartment, error } = await supabase
          .from('apartments')
          .select('name')
          .eq('id', apartmentId)
          .single();
        if (error) throw error;
        setApartmentName(apartment?.name ?? '');
        await refetch();
      } catch (e) {
        toast.error(e instanceof Error && e.message.includes('권한') ? e.message : '아파트 정보를 불러오지 못했어요.');
        router.replace('/admin/apartments');
        return;
      }
      setLoading(false);
    };
    load();
  }, [supabase, apartmentId, refetch, router]);

  return { apartmentId, apartmentName, contacts, setContacts, loading, refetch };
}
