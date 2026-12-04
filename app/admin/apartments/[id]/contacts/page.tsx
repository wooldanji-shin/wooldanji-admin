'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Phone, Plus } from 'lucide-react';
import {
  Button,
  Group,
  Paper,
  Skeleton,
  Stack,
  Table,
  Text,
} from '@mantine/core';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { PageShell } from '@/components/page-shell';
import { HeaderTitle } from '@/components/header-title';
import { EmptyState } from '@/components/empty-state';
import { createClient } from '@/lib/supabase/client';
import { ContactRow } from './components/ContactRow';
import { ContactFormModal } from './components/ContactFormModal';
import { useContactsFetch } from './hooks/useContactsFetch';
import { useContactMutations } from './hooks/useContactMutations';
import type { ApartmentContact, SupabaseClient } from './types';

// useSensor는 options 객체가 바뀌면 센서를 새로 만든다 → 모듈 상수로 고정
const _KEYBOARD_SENSOR_OPTIONS = { coordinateGetter: sortableKeyboardCoordinates };

export default function ApartmentContactsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): React.ReactElement {
  const router = useRouter();
  const supabase = useMemo(() => createClient() as unknown as SupabaseClient, []);
  const fetched = useContactsFetch(supabase, params);
  const mutations = useContactMutations({ supabase, ...fetched });
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, _KEYBOARD_SENSOR_OPTIONS));

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApartmentContact | null>(null);

  const openCreate = (): void => {
    setEditing(null);
    setModalOpen(true);
  };
  const openEdit = (contact: ApartmentContact): void => {
    setEditing(contact);
    setModalOpen(true);
  };

  return (
    <PageShell>
      <HeaderTitle title="연락처 관리" onBack={() => router.push('/admin/apartments')} />
      <Group justify="space-between">
        <Text size="sm" c="dimmed">{fetched.apartmentName || '아파트'}의 주요 시설 연락처를 관리합니다</Text>
        <Button leftSection={<Plus size={16} />} onClick={openCreate} disabled={fetched.loading}>
          연락처 추가
        </Button>
      </Group>

      {fetched.loading ? (
        <Paper withBorder radius="md" p="xl">
          <Stack gap="sm"><Skeleton h={16} w="66%" /><Skeleton h={16} /><Skeleton h={16} w="80%" /></Stack>
        </Paper>
      ) : fetched.contacts.length === 0 ? (
        <Paper withBorder radius="md">
          <EmptyState
            icon={Phone}
            title="등록된 연락처가 없어요"
            description="관리사무소, 경비실 등 주민에게 보여줄 연락처를 추가해 보세요."
          />
        </Paper>
      ) : (
        <Paper withBorder radius="md">
          <Table.ScrollContainer minWidth={720}>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={mutations.handleDragEnd}>
              <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th w={48} />
                    <Table.Th>시설명</Table.Th>
                    <Table.Th>전화번호</Table.Th>
                    <Table.Th>운영시간</Table.Th>
                    <Table.Th w={80}>노출</Table.Th>
                    <Table.Th w={100} />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  <SortableContext items={fetched.contacts.map((c) => c.id)} strategy={verticalListSortingStrategy}>
                    {fetched.contacts.map((contact) => (
                      <ContactRow
                        key={contact.id}
                        contact={contact}
                        onEdit={openEdit}
                        onDelete={mutations.deleteContact}
                        onToggleActive={mutations.toggleActive}
                      />
                    ))}
                  </SortableContext>
                </Table.Tbody>
              </Table>
            </DndContext>
          </Table.ScrollContainer>
        </Paper>
      )}

      <ContactFormModal
        opened={modalOpen}
        editing={editing}
        onClose={() => setModalOpen(false)}
        onSubmit={(values) => mutations.saveContact(editing, values)}
      />
    </PageShell>
  );
}
