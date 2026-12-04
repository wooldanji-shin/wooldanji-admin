'use client';

import React, { useEffect, useState } from 'react';
import { Button, Checkbox, Group, Modal, Stack, Switch, Textarea, TextInput } from '@mantine/core';
import { digitsOnly, isValidContactPhone } from '../contactUtils';
import { EMPTY_CONTACT_FORM, type ApartmentContact, type ContactFormValues } from '../types';

interface ContactFormModalProps {
  opened: boolean;
  editing: ApartmentContact | null;
  onClose: () => void;
  onSubmit: (values: ContactFormValues) => Promise<boolean>;
}

const _HOURS_PLACEHOLDER = '예) 평일 09:00 ~ 18:00\n토·일·공휴일 휴무\n(24시간이면 "24시간")';
const _HOURS_ROWS = 4;
// 입력 허용: 숫자·하이픈·공백
const _PHONE_INPUT_FILTER = /[^0-9\- ]/g;

function toFormValues(editing: ApartmentContact | null): ContactFormValues {
  if (!editing) return EMPTY_CONTACT_FORM;
  return {
    name: editing.name,
    phoneNumber: editing.phoneNumber,
    hoursText: editing.hoursText ?? '',
    isOffice: editing.isOffice,
    isActive: editing.isActive,
  };
}

function validate(values: ContactFormValues): { name?: string; phone?: string; office?: string } {
  return {
    name: values.name.trim() ? undefined : '시설명을 입력해 주세요.',
    phone: isValidContactPhone(digitsOnly(values.phoneNumber))
      ? undefined
      : '올바른 전화번호를 입력해 주세요. (휴대폰·지역번호·1588 등 대표번호·050 안심번호)',
    office: values.isOffice && !values.isActive
      ? '노출이 꺼진 연락처는 관리사무소 대표로 지정할 수 없어요.'
      : undefined,
  };
}

export function ContactFormModal({ opened, editing, onClose, onSubmit }: ContactFormModalProps): React.JSX.Element {
  const [values, setValues] = useState<ContactFormValues>(EMPTY_CONTACT_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!opened) return;
    setValues(toFormValues(editing));
    setSubmitted(false);
  }, [opened, editing]);

  const errors = submitted ? validate(values) : {};
  const patch = (partial: Partial<ContactFormValues>): void => setValues((prev) => ({ ...prev, ...partial }));

  const handleSubmit = async (): Promise<void> => {
    setSubmitted(true);
    if (Object.values(validate(values)).some(Boolean)) return;
    setSaving(true);
    const saved = await onSubmit(values);
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <Modal opened={opened} onClose={onClose} title={editing ? '연락처 수정' : '연락처 추가'} centered>
      <Stack gap="md">
        <TextInput
          label="시설명"
          placeholder="예) 관리사무소, 경비실"
          required
          value={values.name}
          onChange={(e) => patch({ name: e.currentTarget.value })}
          error={errors.name}
        />
        <TextInput
          label="전화번호"
          placeholder="예) 02-123-4567, 010-1234-5678"
          required
          value={values.phoneNumber}
          onChange={(e) => patch({ phoneNumber: e.currentTarget.value.replace(_PHONE_INPUT_FILTER, '') })}
          error={errors.phone}
        />
        <Textarea
          label="운영시간"
          description="운영시간·휴무 안내를 자유롭게 적어 주세요. (여러 줄 가능)"
          placeholder={_HOURS_PLACEHOLDER}
          autosize
          minRows={_HOURS_ROWS}
          value={values.hoursText}
          onChange={(e) => patch({ hoursText: e.currentTarget.value })}
        />
        <Checkbox
          label="관리사무소 대표 연락처로 지정"
          checked={values.isOffice}
          onChange={(e) => patch({ isOffice: e.currentTarget.checked })}
          error={errors.office}
        />
        <Switch
          label="앱에 노출"
          checked={values.isActive}
          onChange={(e) => patch({ isActive: e.currentTarget.checked })}
        />
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose} disabled={saving}>취소</Button>
          <Button onClick={handleSubmit} loading={saving}>저장</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
