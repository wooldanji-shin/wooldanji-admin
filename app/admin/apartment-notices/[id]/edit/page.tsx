'use client';

import { Badge, Button, Group, Paper, Text } from '@mantine/core';
import { useRouter } from 'next/navigation';
import { PageShell } from '@/components/page-shell';
import { HeaderTitle } from '@/components/header-title';
import { DetailSkeleton } from '@/components/skeletons';
import type { NoticeDetail } from '@/lib/apartment-notice';
import { NoticeForm } from '../../components/notice-form';
import { useNoticeForm } from '../../components/useNoticeForm';
import { useNoticeEditPage } from './useNoticeEditPage';

export default function ApartmentNoticeEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): React.ReactElement {
  const p = useNoticeEditPage(params);

  if (p.loading) return <DetailSkeleton sections={2} />;

  if (!p.notice) {
    return (
      <PageShell>
        <HeaderTitle title="공지 수정" onBack={p.goList} />
        <Paper radius="md" py={48} px="lg">
          <Text ta="center" c="dimmed">공지를 찾을 수 없거나 수정할 권한이 없어요.</Text>
        </Paper>
      </PageShell>
    );
  }

  return <EditBody notice={p.notice} goBack={p.goBack} />;
}

/** 공지를 읽은 뒤에만 렌더해서 폼 초기값을 한 번에 채운다 */
function EditBody({ notice, goBack }: { notice: NoticeDetail; goBack: () => void }): React.ReactElement {
  const router = useRouter();
  const form = useNoticeForm({ apartmentId: notice.apartmentId, notice });

  const submit = async (isDraft: boolean): Promise<void> => {
    const id = await form.submit(isDraft);
    if (id) router.push(`/admin/apartment-notices/${id}`);
  };

  return (
    <PageShell>
      <HeaderTitle title="공지 수정" onBack={goBack} />
      <Group gap="xs">
        <Text c="dimmed">{notice.apartments?.name ?? ''}</Text>
        {notice.isDraft && <Badge color="gray" variant="light" radius={6}>임시저장</Badge>}
      </Group>

      <NoticeForm form={form} />

      <Group justify="flex-end">
        <Button variant="default" onClick={goBack} disabled={form.saving}>취소</Button>
        {notice.isDraft ? (
          <>
            <Button variant="light" onClick={() => submit(true)} disabled={form.saving}>임시저장</Button>
            <Button onClick={() => submit(false)} loading={form.saving}>게시</Button>
          </>
        ) : (
          <Button onClick={() => submit(false)} loading={form.saving}>저장</Button>
        )}
      </Group>
    </PageShell>
  );
}
