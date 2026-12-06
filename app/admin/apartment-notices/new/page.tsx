'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Group, Paper, Select, Stack, Text, Title } from '@mantine/core';
import { PageShell } from '@/components/page-shell';
import { HeaderTitle } from '@/components/header-title';
import { NoticeForm } from '../components/notice-form';
import { useNoticeForm } from '../components/useNoticeForm';
import { useNoticeApartments } from '../useNoticeApartments';

const LIST_PATH = '/admin/apartment-notices';

export default function ApartmentNoticeNewPage(): React.ReactElement {
  const router = useRouter();
  const apartments = useNoticeApartments();
  const [apartmentId, setApartmentId] = useState<string | null>(null);
  const form = useNoticeForm({ apartmentId });

  const submit = async (isDraft: boolean): Promise<void> => {
    const id = await form.submit(isDraft);
    if (id) router.push(`${LIST_PATH}/${id}`);
  };

  const changeApartment = (value: string | null): void => {
    setApartmentId(value);
    form.resetTargets();
    form.dropUploadedImages();
  };

  return (
    <PageShell>
      <HeaderTitle title="새 공지" onBack={() => router.push(LIST_PATH)} />

      <Paper radius="md" p="lg">
        <Stack gap="xs">
          <Title order={4}>아파트</Title>
          <Select
            searchable
            value={apartmentId}
            onChange={changeApartment}
            placeholder="공지를 올릴 아파트 선택"
            nothingFoundMessage="검색 결과가 없습니다."
            data={apartments.map((a) => ({ value: a.id, label: a.name }))}
            disabled={form.saving}
            aria-label="아파트"
          />
          <Text size="sm" c="dimmed">담당 아파트만 보여요. 저장한 뒤에는 아파트를 바꿀 수 없어요.</Text>
        </Stack>
      </Paper>

      <NoticeForm form={form} />

      <Group justify="flex-end">
        <Button variant="default" onClick={() => router.push(LIST_PATH)} disabled={form.saving}>취소</Button>
        <Button variant="light" onClick={() => submit(true)} disabled={form.saving}>임시저장</Button>
        <Button onClick={() => submit(false)} loading={form.saving}>게시</Button>
      </Group>
    </PageShell>
  );
}
