'use client';

import { Paper, Stack, Switch, Text, Title } from '@mantine/core';
import { useAuthUser } from '@/components/auth-user-context';
import { useNoticeDoorPopupSetting } from './useNoticeDoorPopupSetting';

/** 공지 문열림 팝업 토글 — 설정 테이블 쓰기 권한이 SUPER_ADMIN·MANAGER뿐이라 그 외에는 그리지 않는다 */
export function NoticeDoorPopupCard({ apartmentId }: { apartmentId: string }): React.ReactElement | null {
  const { roles } = useAuthUser();
  const canEdit = roles.includes('SUPER_ADMIN') || roles.includes('MANAGER');
  const setting = useNoticeDoorPopupSetting(apartmentId);

  if (!canEdit) return null;

  return (
    <Paper withBorder radius="md" p="lg">
      <Stack gap="md">
        <Stack gap={4}>
          <Title order={4}>공지 문열림 팝업</Title>
          <Text size="sm" c="dimmed">
            광고를 쓰는 단지에서, 단독 팝업 모드이고 팝업에 광고·채움 카드가 1장 이상일 때만 공지가 함께 떠요.
          </Text>
        </Stack>
        <Switch
          label="공지를 문열림 팝업에 함께 띄우기"
          description="켜고 끄면 바로 저장돼요. (아래 '저장' 버튼과 별개)"
          checked={setting.enabled}
          disabled={setting.loading || setting.saving}
          onChange={(e) => setting.toggle(e.currentTarget.checked)}
        />
      </Stack>
    </Paper>
  );
}
