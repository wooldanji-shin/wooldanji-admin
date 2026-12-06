'use client';

import { Megaphone } from 'lucide-react';
import { Badge, Button, Divider, Group, Stack, Table, Text } from '@mantine/core';
import { PageContent, PageHeader, PageHeaderActions, PageHeaderTitle, PageShell } from '@/components/page-shell';
import { DataTableShell } from '@/components/data-table-shell';
import { FilterChips, FilterRow } from '@/components/filter-chips';
import { EmptyState } from '@/components/empty-state';
import { TableSkeleton } from '@/components/skeletons';
import { ApartmentCombobox } from '@/components/apartment-combobox';
import {
  NOTICE_AUTHOR_LABEL,
  formatEndDate,
  formatPerson,
  formatPublishedAt,
  formatTarget,
  type NoticeTab,
} from '@/lib/apartment-notice';
import { useApartmentNoticesPage } from './useApartmentNoticesPage';

const TAB_OPTIONS: { value: NoticeTab; label: string }[] = [
  { value: 'live', label: '게시중' },
  { value: 'ended', label: '종료' },
  { value: 'draft', label: '임시저장' },
  { value: 'hidden', label: '숨김' },
];

export default function ApartmentNoticesPage(): React.ReactElement {
  const p = useApartmentNoticesPage();

  return (
    <PageShell>
      <PageHeader>
        <PageHeaderTitle
          title="관리사무소 공지"
          description="공지를 등록하고, 올라온 공지를 확인·수정·숨김합니다."
        />
        <PageHeaderActions>
          <Button onClick={p.openNew}>새 공지</Button>
        </PageHeaderActions>
      </PageHeader>

      <PageContent>
        <DataTableShell
          toolbar={
            <Stack gap="md">
              <Group gap="xs">
                <ApartmentCombobox
                  apartments={p.apartments}
                  value={p.apartmentFilter}
                  onChange={p.setApartmentFilter}
                  placeholder="아파트 필터"
                />
              </Group>
              <Divider />
              <FilterRow label="상태">
                <FilterChips
                  options={TAB_OPTIONS.map((t) => ({ ...t, count: p.tabCounts[t.value] }))}
                  value={p.tab}
                  onChange={p.setTab}
                />
              </FilterRow>
            </Stack>
          }
          pagination={
            p.totalPages > 1 ? (
              <Group justify="center" gap="sm" py="sm">
                <Button variant="default" size="xs" disabled={p.page <= 1} onClick={() => p.setPage(p.page - 1)}>이전</Button>
                <Text size="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>{p.page} / {p.totalPages}</Text>
                <Button variant="default" size="xs" disabled={p.page >= p.totalPages} onClick={() => p.setPage(p.page + 1)}>다음</Button>
              </Group>
            ) : undefined
          }
        >
          {p.loading ? (
            <TableSkeleton rows={6} columns={9} />
          ) : p.pageRows.length === 0 ? (
            <EmptyState icon={Megaphone} title="해당하는 공지가 없습니다" description="필터를 변경해 보세요." />
          ) : (
            <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>아파트</Table.Th>
                  <Table.Th>제목</Table.Th>
                  <Table.Th>중요</Table.Th>
                  <Table.Th>대상</Table.Th>
                  <Table.Th>게시자</Table.Th>
                  <Table.Th>게시일</Table.Th>
                  <Table.Th>종료일</Table.Th>
                  <Table.Th ta="center">조회수</Table.Th>
                  <Table.Th ta="right">작업</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {p.pageRows.map((row) => (
                  <Table.Tr key={row.id} style={{ cursor: 'pointer' }} onClick={() => p.openDetail(row.id)}>
                    <Table.Td c="dimmed">{row.apartments?.name ?? '-'}</Table.Td>
                    <Table.Td fw={500}>
                      <Group gap="xs" wrap="nowrap" justify="center">
                        {row.isDraft && <Badge color="gray" variant="light">임시저장</Badge>}
                        {row.title}
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      {row.isImportant ? <Badge color="red" variant="light">중요</Badge> : '-'}
                    </Table.Td>
                    <Table.Td>{formatTarget(row.targetBuildingNumbers)}</Table.Td>
                    <Table.Td>
                      <Group gap="xs" wrap="nowrap" justify="center">
                        {formatPerson(row.author)}
                        <Badge color={row.authorType === 'WOOLDANJI_ADMIN' ? 'violet' : 'blue'} variant="light">
                          {NOTICE_AUTHOR_LABEL[row.authorType]}
                        </Badge>
                      </Group>
                    </Table.Td>
                    <Table.Td c="dimmed">
                      {row.isDraft ? `${formatPublishedAt(row.updatedAt)} 수정` : formatPublishedAt(row.publishedAt)}
                    </Table.Td>
                    <Table.Td c="dimmed">{formatEndDate(row.endDate)}</Table.Td>
                    <Table.Td ta="center" c="dimmed">{row.viewCount}</Table.Td>
                    <Table.Td onClick={(e) => e.stopPropagation()}>
                      <Group justify="flex-end" gap="xs" wrap="nowrap">
                        <Button variant="default" size="xs" onClick={() => p.openEdit(row.id)}>수정</Button>
                        <Button
                          variant="light"
                          size="xs"
                          color={row.deletedAt ? 'blue' : 'red'}
                          loading={p.busyId === row.id}
                          onClick={() => p.toggleHidden(row)}
                        >
                          {row.deletedAt ? '복구' : '숨김'}
                        </Button>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </DataTableShell>
      </PageContent>
    </PageShell>
  );
}
