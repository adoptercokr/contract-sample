export interface ContractFormData {
  contract_serial: string;
  contract_name: string;
  main_title: string;
  main_description: string;
  title_article_1: string;
  lbl_address: string;
  address_main: string;
  lbl_rent_part: string;
  rent_part: string;
  lbl_house_type: string;
  house_type: string;
  lbl_area: string;
  area_size: string;
  title_article_2: string;
  lbl_period: string;
  start_year: string;
  start_month: string;
  start_day: string;
  end_year: string;
  end_month: string;
  end_day: string;
  lbl_deposit: string;
  deposit: string;
  lbl_premium: string;
  premium: string;
  lbl_price: string;
  total_amount: string;
  lbl_cleaning: string;
  cleaning_fee: string;
  title_article_3: string;
  lbl_total: string;
  pay_amount: string;
  pay_year: string;
  pay_month: string;
  pay_day: string;
  lbl_pay_status: string;
  title_article_4: string;
  article_4: string;
  title_article_5: string;
  article_5: string;
  title_article_6: string;
  special_terms: string;
  contract_year: string;
  contract_month: string;
  contract_day: string;
  lbl_host_title: string;
  lbl_host_addr: string;
  host_address: string;
  lbl_host_biz: string;
  host_business_num: string;
  lbl_host_name: string;
  host_name: string;
  lbl_host_phone: string;
  host_phone: string;
  lbl_tenant_title: string;
  lbl_tenant_addr: string;
  tenant_address: string;
  lbl_tenant_birth: string;
  tenant_birthday: string;
  tenant_birthday_full?: string;
  lbl_tenant_name: string;
  tenant_name: string;
  lbl_tenant_phone: string;
  tenant_phone: string;
  created_at?: string;
  updated_at?: string;
}

export interface SampleTemplate {
  id: string;
  name: string;
  data: ContractFormData;
}

export interface SampleContractRecord {
  id: string;
  contract_token: string;
  accommodation_name: string;
  room_name: string;
  start_date: string;
  end_date: string;
  deposit: string;
  total_amount: string;
  tenant_name: string;
  tenant_phone: string;
  tenant_birthday: string;
  tenant_address: string;
  status: 'PENDING' | 'SIGNED';
  created_at: string;
  signed_at: string | null;
  signature_image_url: string | null;
  special_terms: string;
}

export const STORAGE_KEYS = {
  TEMPLATES: 'sample_contract_templates_v1',
  CONTRACTS: 'sample_contract_list_v1',
  DRAFT: 'sample_contract_current_draft_v1',
};

const getTodayParts = () => {
  const today = new Date();
  return {
    year: String(today.getFullYear()),
    month: String(today.getMonth() + 1).padStart(2, '0'),
    day: String(today.getDate()).padStart(2, '0'),
    ymd: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
  };
};

const BASE_ARTICLE_4 =
  '1. 본 계약의 임차인은 전입신고가 되어 있는 본 거주지가 있고, 일시적으로 단기 사용의 의사를 밝히고 단기임대차 계약을 체결한다.\n' +
  '2. 본 계약은 단기 사용을 위한 계약으로 전입신고하지 않기로 하며, 주택임대차보호법 제4조의 임대차 기간을 적용받지 않는다.\n' +
  '3. 임대인은 입실일 전에 해당 부동산의 상태가 양호한지 미리 확인하고 임차인에게 인도한다.\n' +
  '4. 임대인은 임차인이 사용 기간 동안 정상적 거주가 가능할 수 있도록 유지보수의 의무가 있다.\n' +
  '5. 임차인은 사용기간 동안 해당 부동산을 선량한 관리자의 주의로 유지·관리하여야 하며, 소모품은 임차인이 교체한다.\n' +
  '6. 임차인은 퇴실 시 입주 상태와 다른 부분(파손, 훼손, 망실 등)이 발생한 경우 원상회복하거나 그 손해를 배상하여야 한다.';

const BASE_ARTICLE_5 =
  '1. 임차인은 이용기간 만료일까지 임차인 소유의 물건과 쓰레기를 깨끗이 치우고 임대인에게 숙소를 명도하여야 한다.\n' +
  '2. 사용만료일이 경과하여 퇴실하지 않으면, 임대인은 별도의 최고 없이 출입 비밀번호 변경 등의 조치를 할 수 있으며, 임차인은 이로 인해 발생한 손해를 배상하여야 한다.\n' +
  '3. 만료일까지 치우지 못한 임차인 소유의 물건은 임대인이 지정한 보관장소에 보관하며, 이때 발생한 이전·보관 비용은 임차인이 부담한다.\n' +
  '4. 만료일 5일 이내에 해당 물품을 인수하지 않을 시에는 소유권을 포기한 것으로 간주한다.';

export function createSampleContractData(overrides: Partial<ContractFormData> = {}): ContractFormData {
  const { year, month, day, ymd } = getTodayParts();
  return {
    contract_serial: '',
    contract_name: '샘플 독채 풀빌라 A동',
    main_title: '단기 임대차 계약서',
    main_description: '임대인과 임차인은 아래 숙소 시설에 대한 “단기 시설물 사용”에 관한 임대차 계약을 아래와 같이 체결한다.',

    title_article_1: '[제1조] 단기 시설물 사용 부동산의 표시',
    lbl_address: '주 소',
    address_main: '제주특별자치도 서귀포시 샘플로 101, 샘플 독채 풀빌라 A동',
    lbl_rent_part: '임대할부분',
    rent_part: '독채전체',
    lbl_house_type: '주택유형',
    house_type: '단독주택',
    lbl_area: '면 적',
    area_size: '대지 320㎡ / 전용 95㎡',

    title_article_2: '[제2조] 계약조건',
    lbl_period: '사용기간',
    start_year: year,
    start_month: month,
    start_day: '01',
    end_year: year,
    end_month: month,
    end_day: '28',
    lbl_deposit: '보증금',
    deposit: '300,000 원',
    lbl_premium: '관리비',
    premium: '0원 (공과금 실비처리)',
    lbl_price: '이용금액',
    total_amount: '1,800,000 원',
    lbl_cleaning: '퇴실 청소비',
    cleaning_fee: '100,000 원',

    title_article_3: '[제3조] 대금 지불방식',
    lbl_total: '총액',
    pay_amount: '1,800,000 원',
    pay_year: year,
    pay_month: month,
    pay_day: day,
    lbl_pay_status: '일 지급완료',

    title_article_4: '[제4조] 주요 계약 사항',
    article_4: BASE_ARTICLE_4,

    title_article_5: '[제5조] 퇴실 관련사항 약정',
    article_5: BASE_ARTICLE_5,

    title_article_6: '[제6조] 특약 사항',
    special_terms: '모든 공과금(전기, 수도, 가스)은 실비 정산하며, Wi-Fi 및 OTT 서비스 이용료는 임대인이 부담합니다. 실내 절대 금연 및 반려동물 동반 불가 조건입니다.',

    contract_year: year,
    contract_month: month,
    contract_day: day,

    lbl_host_title: '임대인',
    lbl_host_addr: '주 소',
    host_address: '제주특별자치도 서귀포시 샘플로 123',
    lbl_host_biz: '사업자번호',
    host_business_num: '000-00-00000',
    lbl_host_name: '이 름',
    host_name: '샘플 스테이',
    lbl_host_phone: '전 화',
    host_phone: '010-0000-0000',

    lbl_tenant_title: '임차인',
    lbl_tenant_addr: '주 소',
    tenant_address: '주소를 입력하세요.',
    lbl_tenant_birth: '주민등록번호',
    tenant_birthday: '',
    lbl_tenant_name: '이 름',
    tenant_name: '성명 입력',
    lbl_tenant_phone: '전 화',
    tenant_phone: '010-0000-0000',
    created_at: ymd,
    updated_at: ymd,
    ...overrides,
  };
}

export function getDefaultSampleTemplates(): SampleTemplate[] {
  return [
    {
      id: 'sample_tpl_1',
      name: '샘플 독채 풀빌라 A동',
      data: createSampleContractData({
        contract_name: '샘플 독채 풀빌라 A동',
        address_main: '제주특별자치도 서귀포시 샘플로 101, 샘플 독채 풀빌라 A동',
        rent_part: '독채전체',
        house_type: '단독주택',
        area_size: '대지 320㎡ / 전용 95㎡',
        deposit: '300,000 원',
        total_amount: '1,800,000 원',
        pay_amount: '1,800,000 원',
        cleaning_fee: '100,000 원',
        special_terms: '온수풀 이용 및 바비큐 시설 이용 시 안전수칙을 준수해야 하며, 실내 절대 금연입니다. 공과금은 퇴실 시 계량기 기준 정산합니다.',
      }),
    },
    {
      id: 'sample_tpl_2',
      name: '샘플 감성 펜션 102호',
      data: createSampleContractData({
        contract_name: '샘플 감성 펜션 102호',
        address_main: '강원특별자치도 강릉시 샘플해변길 25, 102호',
        rent_part: '102호 전체',
        house_type: '다가구주택',
        area_size: '전용 52㎡',
        deposit: '200,000 원',
        total_amount: '950,000 원',
        pay_amount: '950,000 원',
        cleaning_fee: '50,000 원',
        special_terms: '밤 10시 이후 야외 소음 자제 부탁드리며, 비품 파손 시 실비 배상 원칙이 적용됩니다.',
      }),
    },
    {
      id: 'sample_tpl_3',
      name: '샘플 한옥 스테이 별채',
      data: createSampleContractData({
        contract_name: '샘플 한옥 스테이 별채',
        address_main: '경상북도 경주시 샘플한옥길 88, 별채',
        rent_part: '별채 전체',
        house_type: '전통한옥',
        area_size: '대지 240㎡ / 전용 66㎡',
        deposit: '300,000 원',
        total_amount: '1,400,000 원',
        pay_amount: '1,400,000 원',
        cleaning_fee: '70,000 원',
        special_terms: '목조 한옥 특성상 실내 화기 사용(촛불, 버너 등)을 엄격히 금지합니다.',
      }),
    },
    {
      id: 'sample_tpl_4',
      name: '샘플 오션뷰 게스트하우스 201호',
      data: createSampleContractData({
        contract_name: '샘플 오션뷰 게스트하우스 201호',
        address_main: '부산광역시 수영구 샘플바다로 55, 201호',
        rent_part: '201호 전체',
        house_type: '도시형생활주택',
        area_size: '전용 38㎡',
        deposit: '100,000 원',
        total_amount: '650,000 원',
        pay_amount: '650,000 원',
        cleaning_fee: '0 원',
        special_terms: '1주일 이상 단기 체류 전용 계약이며, 주차는 지정 1대만 지원됩니다.',
      }),
    },
  ];
}

// 체험용 예시 서명 이미지 (SVG Data URI)
const SAMPLE_SIGNATURE_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="80" viewBox="0 0 220 80">
      <path d="M25 52 C40 22, 58 20, 62 48 C65 62, 82 28, 98 38 C110 45, 118 25, 132 42 C145 58, 165 20, 188 44" fill="none" stroke="#0284c7" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="140" y="70" font-size="11" fill="#64748b" font-family="sans-serif">(샘플서명)</text>
    </svg>`
  );

export function getDefaultSampleContracts(): SampleContractRecord[] {
  const { year, month, ymd } = getTodayParts();
  const signedTerms = createSampleContractData({
    contract_serial: `${year.slice(-2)}${month}01-01`,
    contract_name: '샘플 독채 풀빌라 A동',
    tenant_name: '[샘플] 홍길동',
    tenant_phone: '010-1234-5678',
    tenant_address: '서울특별시 강남구 샘플로 1, 101호',
    tenant_birthday: '900101',
    tenant_birthday_full: '9001011234567',
    total_amount: '1,800,000 원',
    pay_amount: '1,800,000 원',
  });

  const pendingTerms = createSampleContractData({
    contract_serial: `${year.slice(-2)}${month}01-02`,
    contract_name: '샘플 감성 펜션 102호',
    address_main: '강원특별자치도 강릉시 샘플해변길 25, 102호',
    rent_part: '102호 전체',
    house_type: '다가구주택',
    area_size: '전용 52㎡',
    deposit: '200,000 원',
    total_amount: '950,000 원',
    pay_amount: '950,000 원',
    cleaning_fee: '50,000 원',
    tenant_name: '[샘플] 김철수',
    tenant_phone: '010-9876-5432',
    tenant_address: '주소를 입력하세요.',
    tenant_birthday: '',
  });

  return [
    {
      id: 'sample_contract_1',
      contract_token: 'sample-signed-demo',
      accommodation_name: '샘플 독채 풀빌라 A동',
      room_name: '독채전체',
      start_date: `${year}-${month}-01`,
      end_date: `${year}-${month}-28`,
      deposit: '300,000 원',
      total_amount: '1,800,000 원',
      tenant_name: '[샘플] 홍길동',
      tenant_phone: '010-1234-5678',
      tenant_birthday: '900101',
      tenant_address: '서울특별시 강남구 샘플로 1, 101호',
      status: 'SIGNED',
      created_at: new Date().toISOString(),
      signed_at: new Date().toISOString(),
      signature_image_url: SAMPLE_SIGNATURE_SVG,
      special_terms: JSON.stringify(signedTerms),
    },
    {
      id: 'sample_contract_2',
      contract_token: 'sample-pending-demo',
      accommodation_name: '샘플 감성 펜션 102호',
      room_name: '102호 전체',
      start_date: `${year}-${month}-05`,
      end_date: `${year}-${month}-20`,
      deposit: '200,000 원',
      total_amount: '950,000 원',
      tenant_name: '[샘플] 김철수',
      tenant_phone: '010-9876-5432',
      tenant_birthday: '',
      tenant_address: '주소를 입력하세요.',
      status: 'PENDING',
      created_at: new Date().toISOString(),
      signed_at: null,
      signature_image_url: null,
      special_terms: JSON.stringify(pendingTerms),
    },
  ];
}

export function getSampleTemplates(): SampleTemplate[] {
  if (typeof window === 'undefined') return getDefaultSampleTemplates();
  const raw = localStorage.getItem(STORAGE_KEYS.TEMPLATES);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {}
  }
  const defaults = getDefaultSampleTemplates();
  localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(defaults));
  return defaults;
}

export function saveSampleTemplates(templates: SampleTemplate[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(templates));
}

export function getSampleContracts(): SampleContractRecord[] {
  if (typeof window === 'undefined') return getDefaultSampleContracts();
  const raw = localStorage.getItem(STORAGE_KEYS.CONTRACTS);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
  }
  const defaults = getDefaultSampleContracts();
  localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(defaults));
  return defaults;
}

export function saveSampleContracts(contracts: SampleContractRecord[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(contracts));
}

export function createSampleContract(payload: {
  acc_name: string;
  room_name: string;
  start_date: string;
  end_date: string;
  deposit: string;
  price: string;
  special_terms: string;
}): SampleContractRecord {
  const list = getSampleContracts();
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const seq = String(list.length + 1).padStart(2, '0');
  const serial = `${yy}${mm}${dd}-${seq}`;

  let parsedTerms: any = {};
  try {
    parsedTerms = JSON.parse(payload.special_terms);
  } catch {}
  parsedTerms.contract_serial = serial;

  const token = 'demo-' + Math.random().toString(36).substring(2, 10);
  const newRecord: SampleContractRecord = {
    id: 'sample_' + Date.now(),
    contract_token: token,
    accommodation_name: payload.acc_name || '샘플 숙소',
    room_name: payload.room_name || '객실 전체',
    start_date: payload.start_date,
    end_date: payload.end_date,
    deposit: payload.deposit,
    total_amount: payload.price,
    tenant_name: parsedTerms.tenant_name && parsedTerms.tenant_name !== '성명 입력' ? parsedTerms.tenant_name : '미입력',
    tenant_phone: parsedTerms.tenant_phone || '010-0000-0000',
    tenant_birthday: parsedTerms.tenant_birthday || '',
    tenant_address: parsedTerms.tenant_address || '주소를 입력하세요.',
    status: 'PENDING',
    created_at: now.toISOString(),
    signed_at: null,
    signature_image_url: null,
    special_terms: JSON.stringify(parsedTerms),
  };

  const updated = [newRecord, ...list];
  saveSampleContracts(updated);
  return newRecord;
}

export function getSampleContractByToken(token: string): SampleContractRecord | null {
  const list = getSampleContracts();
  return list.find((c) => c.contract_token === token) || null;
}

export function signSampleContract(
  token: string,
  updateData: {
    tenant_name: string;
    tenant_phone: string;
    tenant_birthday: string;
    tenant_address: string;
    status: 'SIGNED';
    signed_at: string;
    signature_image_url: string;
    special_terms: string;
  }
): SampleContractRecord | null {
  const list = getSampleContracts();
  const idx = list.findIndex((c) => c.contract_token === token);
  if (idx === -1) return null;

  const updatedRecord: SampleContractRecord = {
    ...list[idx],
    ...updateData,
  };
  list[idx] = updatedRecord;
  saveSampleContracts(list);
  return updatedRecord;
}

export function deleteSampleContract(id: string): SampleContractRecord[] {
  const list = getSampleContracts().filter((c) => c.id !== id);
  saveSampleContracts(list);
  return list;
}

export function resetAllSampleData() {
  if (typeof window === 'undefined') return;
  const templates = getDefaultSampleTemplates();
  const contracts = getDefaultSampleContracts();
  localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(templates));
  localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(contracts));
  localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(templates[0].data));
}
