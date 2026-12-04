import { useCallback } from 'react';
import { toast } from 'sonner';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { confirmModal } from '@/components/confirm-modal';
import { digitsOnly, toContactErrorMessage } from '../contactUtils';
import type { ApartmentContact, ContactFormValues, SupabaseClient } from '../types';

interface Deps {
  supabase: SupabaseClient;
  apartmentId: string;
  contacts: ApartmentContact[];
  setContacts: React.Dispatch<React.SetStateAction<ApartmentContact[]>>;
  refetch: () => Promise<void>;
}

export interface UseContactMutationsReturn {
  saveContact: (editing: ApartmentContact | null, values: ContactFormValues) => Promise<boolean>;
  deleteContact: (contact: ApartmentContact) => Promise<void>;
  toggleActive: (contact: ApartmentContact) => Promise<void>;
  handleDragEnd: (event: DragEndEvent) => Promise<void>;
}

export function useContactMutations({
  supabase,
  apartmentId,
  contacts,
  setContacts,
  refetch,
}: Deps): UseContactMutationsReturn {
  const setOffice = useCallback(
    (contactId: string) => supabase.rpc('set_apartment_office_contact', { p_contact_id: contactId }),
    [supabase],
  );

  // 대표 지정 전 기존 대표 해제 여부 확인. 취소하면 false
  const confirmReplaceOffice = useCallback(
    async (editing: ApartmentContact | null): Promise<boolean> => {
      const current = contacts.find((c) => c.isOffice && c.isActive && c.id !== editing?.id);
      if (!current) return true;
      return confirmModal({
        title: '관리사무소 대표 변경',
        message: `기존 대표(${current.name})를 해제하고 이 연락처를 대표로 지정할까요?`,
        confirmLabel: '변경',
      });
    },
    [contacts],
  );

  const insertRow = useCallback(
    async (values: ContactFormValues) => {
      const nextOrder = contacts.reduce((max, c) => Math.max(max, c.sortOrder), -1) + 1;
      return supabase
        .from('apartment_contacts')
        .insert({
          apartmentId,
          name: values.name.trim(),
          phoneNumber: digitsOnly(values.phoneNumber),
          hoursText: values.hoursText.trim() || null,
          isOffice: false,
          isActive: values.isActive,
          sortOrder: nextOrder,
        })
        .select('id')
        .single();
    },
    [supabase, apartmentId, contacts],
  );

  const updateRow = useCallback(
    async (editing: ApartmentContact, values: ContactFormValues) => {
      // 대표 지정은 RPC가 처리하므로 여기선 해제만 반영
      const releaseOffice = editing.isOffice && !values.isOffice;
      return supabase
        .from('apartment_contacts')
        .update({
          name: values.name.trim(),
          phoneNumber: digitsOnly(values.phoneNumber),
          hoursText: values.hoursText.trim() || null,
          isActive: values.isActive,
          ...(releaseOffice ? { isOffice: false } : {}),
        })
        .eq('id', editing.id);
    },
    [supabase],
  );

  const saveContact = useCallback(
    async (editing: ApartmentContact | null, values: ContactFormValues): Promise<boolean> => {
      const wantsNewOffice = values.isOffice && !editing?.isOffice;
      if (wantsNewOffice && !(await confirmReplaceOffice(editing))) return false;

      let savedId = editing?.id ?? '';
      if (editing) {
        const { error } = await updateRow(editing, values);
        if (error) return failSave(error, '연락처를 저장하지 못했어요.');
      } else {
        const { data, error } = await insertRow(values);
        if (error || !data) return failSave(error, '연락처를 저장하지 못했어요.');
        savedId = (data as { id: string }).id;
      }

      if (wantsNewOffice) {
        const { error } = await setOffice(savedId);
        if (error) {
          // 행은 저장됐으므로 목록만 갱신하고 대표 지정 실패를 알린다
          await refetch();
          toast.error(`저장은 됐지만 대표 지정에 실패했어요. ${toContactErrorMessage(error, '다시 시도해 주세요.')}`);
          return true;
        }
      }
      await refetch();
      toast.success(editing ? '연락처를 수정했어요.' : '연락처를 추가했어요.');
      return true;
    },
    [confirmReplaceOffice, updateRow, insertRow, setOffice, refetch],
  );

  const deleteContact = useCallback(
    async (contact: ApartmentContact): Promise<void> => {
      const ok = await confirmModal({
        title: '연락처 삭제',
        message: `'${contact.name}' 연락처를 삭제할까요?\n삭제하면 되돌릴 수 없어요.`,
        confirmLabel: '삭제',
        danger: true,
      });
      if (!ok) return;
      const { error } = await supabase.from('apartment_contacts').delete().eq('id', contact.id);
      if (error) {
        toast.error(toContactErrorMessage(error, '연락처를 삭제하지 못했어요.'));
        return;
      }
      setContacts((prev) => prev.filter((c) => c.id !== contact.id));
      toast.success('연락처를 삭제했어요.');
    },
    [supabase, setContacts],
  );

  const toggleActive = useCallback(
    async (contact: ApartmentContact): Promise<void> => {
      const next = !contact.isActive;
      const { error } = await supabase
        .from('apartment_contacts')
        .update({ isActive: next })
        .eq('id', contact.id);
      if (error) {
        toast.error(toContactErrorMessage(error, '노출 설정을 바꾸지 못했어요.'));
        return;
      }
      setContacts((prev) => prev.map((c) => (c.id === contact.id ? { ...c, isActive: next } : c)));
    },
    [supabase, setContacts],
  );

  const handleDragEnd = useCallback(
    async (event: DragEndEvent): Promise<void> => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const previous = contacts;
      const oldIndex = previous.findIndex((c) => c.id === active.id);
      const newIndex = previous.findIndex((c) => c.id === over.id);
      const reordered = arrayMove(previous, oldIndex, newIndex).map((c, idx) => ({ ...c, sortOrder: idx }));
      setContacts(reordered);

      const { error } = await supabase.rpc('reorder_apartment_contacts', {
        p_apartment_id: apartmentId,
        p_ids: reordered.map((c) => c.id),
      });
      if (error) {
        setContacts(previous);
        toast.error(toContactErrorMessage(error, '순서를 바꾸지 못했어요.'));
      }
    },
    [supabase, apartmentId, contacts, setContacts],
  );

  return { saveContact, deleteContact, toggleActive, handleDragEnd };
}

function failSave(error: unknown, fallback: string): false {
  toast.error(toContactErrorMessage(error, fallback));
  return false;
}
