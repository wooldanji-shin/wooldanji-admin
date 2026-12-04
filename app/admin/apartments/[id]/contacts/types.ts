import type { SupabaseClient as BaseSupabaseClient } from '@supabase/supabase-js';

// 생성 타입에 apartment_contacts가 없어 느슨한 클라이언트 타입을 쓴다 (페이지에서 캐스팅)
export type SupabaseClient = BaseSupabaseClient;

// apartment_contacts 테이블 행 (생성된 supabase 타입에 아직 없어 로컬 정의)
export interface ApartmentContact {
  id: string;
  apartmentId: string;
  name: string;
  phoneNumber: string;
  hoursText: string | null;
  isOffice: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface ContactFormValues {
  name: string;
  phoneNumber: string; // 입력 그대로(하이픈 허용)
  hoursText: string;
  isOffice: boolean;
  isActive: boolean;
}

export const EMPTY_CONTACT_FORM: ContactFormValues = {
  name: '',
  phoneNumber: '',
  hoursText: '',
  isOffice: false,
  isActive: true,
};
