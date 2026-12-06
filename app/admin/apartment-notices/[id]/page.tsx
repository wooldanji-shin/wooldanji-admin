'use client';

import { Badge, Button, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { PageShell } from '@/components/page-shell';
import { HeaderTitle } from '@/components/header-title';
import { DetailSkeleton } from '@/components/skeletons';
import { ImageLightbox, ImageThumbnail } from '@/components/image-lightbox';
import { NOTICE_AUTHOR_LABEL, formatEndDate, formatPerson, formatPublishedAt, formatTarget, noticeTab, kstToday, type NoticeDetail } from '@/lib/apartment-notice';
import { useNoticeDetailPage } from './useNoticeDetailPage';

const TAB_BADGE = {
  live: { label: '게시중', color: 'green' },
  ended: { label: '종료', color: 'gray' },
  draft: { label: '임시저장', color: 'yellow' },
  hidden: { label: '숨김', color: 'red' },
} as const;

/** 게시 직후 같은 요청에서 updatedAt 이 찍히므로 1분 넘게 차이 날 때만 수정으로 본다 */
const EDITED_THRESHOLD_MS = 60 * 1000;

function wasEdited(n: Pick<NoticeDetail, 'publishedAt' | 'updatedAt' | 'isDraft'>): boolean {
  if (n.isDraft) return false;
  return new Date(n.updatedAt).getTime() - new Date(n.publishedAt).getTime() > EDITED_THRESHOLD_MS;
}

function InfoItem({ label, children }: { label: string; children: React.ReactNode }): React.ReactElement {
  return (
    <Stack gap={2}>
      <Text size="sm" c="dimmed">{label}</Text>
      <Text fw={500} component="div">{children}</Text>
    </Stack>
  );
}

export default function ApartmentNoticeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): React.ReactElement {
  const p = useNoticeDetailPage(params);

  if (p.loading) return <DetailSkeleton sections={2} />;

  if (!p.notice) {
    return (
      <PageShell>
        <HeaderTitle title="공지 상세" onBack={p.goList} />
        <Paper radius="md" py={48} px="lg">
          <Text ta="center" c="dimmed">공지를 찾을 수 없거나 볼 수 있는 권한이 없어요.</Text>
        </Paper>
      </PageShell>
    );
  }

  const n = p.notice;
  const status = TAB_BADGE[noticeTab(n, kstToday())];

  return (
    <PageShell>
      <HeaderTitle title="공지 상세" onBack={p.goList} />
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg" style={{ alignItems: 'start' }}>
        <Paper radius="md" p="lg" style={{ gridColumn: 'span 2' }}>
          <Stack gap="lg">
            <Group gap="xs">
              <Badge color={status.color} variant="light" radius={6}>{status.label}</Badge>
              {n.isImportant && <Badge color="red" variant="light" radius={6}>중요</Badge>}
            </Group>
            <Title order={3} style={{ wordBreak: 'break-word' }}>{n.title}</Title>
            <Text style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {n.content ?? <Text span c="dimmed">(내용 없음 — 사진만 있는 공지)</Text>}
            </Text>
            {n.imageUrls.length > 0 && (
              <Group gap="sm">
                {n.imageUrls.map((url, i) => (
                  <ImageThumbnail key={url} src={url} alt={`공지 사진 ${i + 1}`} onClick={() => p.openLightbox(i)} />
                ))}
              </Group>
            )}
          </Stack>
        </Paper>

        <Stack gap="lg">
          <Paper radius="md" p="lg">
            <Stack gap="md">
              <Title order={4}>정보</Title>
              <InfoItem label="아파트">{n.apartments?.name ?? '-'}</InfoItem>
              <InfoItem label="대상">{formatTarget(n.targetBuildingNumbers)}</InfoItem>
              <InfoItem label="게시자">
                <Group gap="xs">
                  {formatPerson(n.author)}
                  <Badge color={n.authorType === 'WOOLDANJI_ADMIN' ? 'violet' : 'blue'} variant="light" radius={6}>
                    {NOTICE_AUTHOR_LABEL[n.authorType]}
                  </Badge>
                </Group>
              </InfoItem>
              {n.isDraft ? (
                <InfoItem label="마지막 수정일">{formatPublishedAt(n.updatedAt)}</InfoItem>
              ) : (
                <InfoItem label="게시일">{formatPublishedAt(n.publishedAt)}</InfoItem>
              )}
              <InfoItem label="종료일">{formatEndDate(n.endDate)}</InfoItem>
              <InfoItem label="조회수">{n.viewCount}</InfoItem>
              {wasEdited(n) && (
                <InfoItem label="마지막 수정">
                  {formatPerson(n.editor)} · {formatPublishedAt(n.updatedAt)}
                </InfoItem>
              )}
            </Stack>
          </Paper>
          <Paper radius="md" p="lg">
            <Stack gap="sm">
              <Title order={4}>관리</Title>
              <Button variant="default" onClick={p.goEdit}>수정</Button>
              <Button
                variant="light"
                color={n.deletedAt ? 'blue' : 'red'}
                loading={p.busy}
                onClick={p.toggleHidden}
              >
                {n.deletedAt ? '복구' : '숨김'}
              </Button>
            </Stack>
          </Paper>
        </Stack>
      </SimpleGrid>

      <ImageLightbox
        images={p.lightbox ? n.imageUrls : null}
        index={p.lightbox?.index ?? 0}
        onClose={p.closeLightbox}
        onIndexChange={p.setLightboxIndex}
      />
    </PageShell>
  );
}
