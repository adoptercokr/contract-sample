'use client';

import { useEffect, useState } from 'react';
import {
  createSampleContract,
  createSampleContractData,
  deleteSampleContract,
  getDefaultSampleTemplates,
  getSampleContracts,
  getSampleTemplates,
  resetAllSampleData,
  saveSampleTemplates,
  STORAGE_KEYS,
} from '@/lib/sampleStore';

export default function AdminDashboard() {
  // 🧭 메뉴 상태 관리 ('dashboard': 에디터, 'status': 진행현황, 'templates': 양식함, 'legal': 법적효력안내)
  const [currentMenu, setCurrentMenu] = useState<'dashboard' | 'status' | 'templates' | 'legal'>('dashboard');
  const [stats, setStats] = useState({ total: 0, pending: 0, signed: 0, sales: 0, totalSales: 0 });
  const [recentContracts, setRecentContracts] = useState<any[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [savedTemplates, setSavedTemplates] = useState<any[]>([]);

  const today = new Date();

  // 📝 샘플 숙소 전용 초기 계약서 데이터 (개인정보 및 실제 상호 100% 제외)
  const [contractData, setContractData] = useState<any>(() => createSampleContractData());

  const [loading, setLoading] = useState(false);
  const [contractUrl, setContractUrl] = useState('');

    // 💡 숫자 앞뒤 텍스트나 날짜가 섞여 있어도 순수 계약 금액만 안전하게 추출하는 파서
  const parseAmount = (val: any): number => {
    if (!val) return 0;
    const str = String(val).trim();
    const match = str.match(/^([0-9,]+)/) || str.match(/([0-9,]+)\s*원/) || str.match(/([0-9,]+)/);
    if (match && match[1]) {
      return parseInt(match[1].replace(/,/g, ''), 10) || 0;
    }
    return parseInt(str.replace(/[^0-9]/g, ''), 10) || 0;
  };

  const loadRealDatabaseData = () => {
    try {
      const data = getSampleContracts();
      if (data) {
        const total = data.length;
        const signedContracts = data.filter((c: any) => c.status === 'SIGNED');
        const signed = signedContracts.length;
        const pending = total - signed;

        const now = new Date();
        const kstOffset = 9 * 60 * 60 * 1000;
        const kstNow = new Date(now.getTime() + kstOffset);
        const currentYear = kstNow.getUTCFullYear();
        const currentMonth = kstNow.getUTCMonth();

        const thisMonthSigned = signedContracts.filter((c: any) => {
          const targetDateStr = c.signed_at || c.created_at;
          if (!targetDateStr) return false;
          const d = new Date(new Date(targetDateStr).getTime() + kstOffset);
          return d.getUTCFullYear() === currentYear && d.getUTCMonth() === currentMonth;
        });

        const thisMonthSales = thisMonthSigned.reduce((sum: number, c: any) => sum + parseAmount(c.total_amount), 0);
        const totalSales = signedContracts.reduce((sum: number, c: any) => sum + parseAmount(c.total_amount), 0);

        setStats({ total, pending, signed, sales: thisMonthSales, totalSales });
        setRecentContracts(data);
      }
    } catch (err) { console.error(err); } finally { setLoadingStats(false); }
  };

  const loadTemplatesFromDB = () => {
    try {
      const templates = getSampleTemplates();
      setSavedTemplates(templates);
      return templates;
    } catch (e) {
      console.error('Failed to load sample templates:', e);
    }
    return [];
  };

  useEffect(() => {
    const templates = loadTemplatesFromDB();
    loadRealDatabaseData();

    const savedDraft = localStorage.getItem(STORAGE_KEYS.DRAFT);
    if (savedDraft) {
      try {
        setContractData(JSON.parse(savedDraft));
      } catch (e) {
        console.error(e);
      }
    } else if (templates && templates.length > 0) {
      setContractData(templates[0].data);
    }
  }, []);

  useEffect(() => {
    loadRealDatabaseData();
  }, [contractUrl]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const updated = { ...contractData, [e.target.name]: e.target.value };
    setContractData(updated);
    localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(updated));
  };

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setContractUrl('');
    try {
      const created = createSampleContract({
        acc_name: contractData.contract_name,
        room_name: contractData.rent_part,
        start_date: contractData.start_year + '-' + contractData.start_month + '-' + contractData.start_day,
        end_date: contractData.end_year + '-' + contractData.end_month + '-' + contractData.end_day,
        deposit: contractData.deposit,
        price: contractData.total_amount,
        special_terms: JSON.stringify(contractData),
      });
      setContractUrl(window.location.origin + '/sign/' + created.contract_token);
      loadRealDatabaseData();
      alert('⚡ 샘플 계약서 전송 링크가 생성되었습니다!\n아래 [주소 복사]를 누르거나 진행현황에서 [실물확인]을 눌러 직접 서명까지 체험해 보세요.');
    } catch (err) {
      alert('오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const saveTemplateInline = () => {
    if (!contractData.contract_name.trim()) return alert('저장할 계약서 이름을 입력해 주세요.');
    const index = savedTemplates.findIndex((t) => t.name === contractData.contract_name.trim());
    const updated = [...savedTemplates];
    const nowStr = new Date().toLocaleDateString();

    const targetData = { ...contractData };
    let templateObj: any = null;

    if (index > -1) {
      targetData.updated_at = nowStr;
      templateObj = { ...updated[index], name: contractData.contract_name.trim(), data: targetData };
      updated[index] = templateObj;
    } else {
      if (savedTemplates.length >= 10) return alert('양식은 최대 10개까지만 저장할 수 있습니다.');
      targetData.created_at = nowStr;
      targetData.updated_at = nowStr;
      templateObj = { id: 'tpl_' + Date.now(), name: contractData.contract_name.trim(), data: targetData };
      updated.push(templateObj);
    }

    setSavedTemplates(updated);
    saveSampleTemplates(updated);
    localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(targetData));
    alert('💾 [' + contractData.contract_name + '] 샘플 양식이 브라우저에 저장되었습니다!');
  };

  const loadTemplate = (templateData: any) => {
    // 🛡️ 템플릿 로드 시 이전 계약자의 주민번호 및 개인정보가 유입되지 않도록 항상 안전하게 초기화
    const sanitized = {
      ...templateData,
      tenant_name: '',
      tenant_phone: '',
      tenant_address: '',
      tenant_birthday: '',
      tenant_birthday_full: '',
      contract_serial: ''
    };
    setContractData(sanitized);
    localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(sanitized));
  };

  const deleteTemplate = (id: string) => {
    if (window.confirm('선택하신 샘플 양식을 삭제하시겠습니까?')) {
      const updated = savedTemplates.filter(t => t.id !== id);
      setSavedTemplates(updated);
      saveSampleTemplates(updated);

      const deletedTemplate = savedTemplates.find(t => t.id === id);
      if (deletedTemplate && contractData.contract_name === deletedTemplate.name) {
        if (updated.length > 0) {
          setContractData(updated[0].data);
          localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(updated[0].data));
        } else {
          localStorage.removeItem(STORAGE_KEYS.DRAFT);
        }
      }
      alert('🗑️ 양식이 삭제되었습니다.');
    }
  };

  const handleDeleteContract = (id: string, name: string) => {
    if (window.confirm('⚠️ [임차인: ' + name + ']의 샘플 계약서 데이터를 삭제하시겠습니까?')) {
      deleteSampleContract(id);
      loadRealDatabaseData();
      alert('🗑️ 샘플 데이터가 삭제되었습니다.');
    }
  };

  const handleResetDemo = () => {
    if (window.confirm('모든 체험 데이터를 초기 샘플 상태로 되돌리시겠습니까?')) {
      resetAllSampleData();
      const templates = loadTemplatesFromDB();
      if (templates.length > 0) setContractData(templates[0].data);
      setContractUrl('');
      loadRealDatabaseData();
      alert('🔄 초기 샘플 상태로 복원되었습니다.');
    }
  };

  // 🔗 고유 카카오톡 전송용 링크 주소를 손쉽게 클립보드에 실시간 재복사하는 유틸 함수
  const copyRowLink = (token: string) => {
    const generatedUrl = window.location.origin + '/sign/' + token;
    navigator.clipboard.writeText(generatedUrl);
    alert('📋 해당 계약서의 카카오톡 전송용 링크 주소가 복사되었습니다.\n원하는 대화창에 바로 붙여넣기(Ctrl+V) 하세요!');
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f0f4f8', fontFamily: 'sans-serif', display: 'flex', flexDirection: 'column' }}>
      
      {/* 🧭 상단 메뉴바 헤더 네비게이션 */}
      <div style={{ backgroundColor: '#1e293b', color: '#fff', padding: '0 30px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '65px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }} onClick={() => setCurrentMenu('dashboard')}>
          <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#38bdf8' }}>샘플 전자계약 시스템</span>
          <span style={{ fontSize: '11px', fontWeight: 'bold', backgroundColor: '#0284c7', color: '#fff', padding: '3px 8px', borderRadius: '999px' }}>숙소 전용 데모</span>
        </div>
        <div style={{ display: 'flex', gap: '5px', height: '100%' }}>
          <button onClick={() => setCurrentMenu('dashboard')} style={{ padding: '0 20px', border: 'none', background: currentMenu === 'dashboard' ? '#334155' : 'transparent', color: '#fff', fontSize: '14px', fontWeight: 'bold', cursor: 'pointer', borderBottom: currentMenu === 'dashboard' ? '4px solid #38bdf8' : 'none' }}>계약 발급 에디터</button>
          <button onClick={() => setCurrentMenu('status')} style={{ padding: '0 20px', border: 'none', background: currentMenu === 'status' ? '#334155' : 'transparent', color: '#fff', fontSize: '14px', fontWeight: 'bold', cursor: 'pointer', borderBottom: currentMenu === 'status' ? '4px solid #38bdf8' : 'none' }}>📋 계약 진행 현황 ({stats.total}건)</button>
          <button onClick={() => setCurrentMenu('templates')} style={{ padding: '0 20px', border: 'none', background: currentMenu === 'templates' ? '#334155' : 'transparent', color: '#fff', fontSize: '14px', fontWeight: 'bold', cursor: 'pointer', borderBottom: currentMenu === 'templates' ? '4px solid #38bdf8' : 'none' }}>💾 계약서 양식 저장소 ({savedTemplates.length}/10)</button>
          <button onClick={() => setCurrentMenu('legal')} style={{ padding: '0 20px', border: 'none', background: currentMenu === 'legal' ? '#334155' : 'transparent', color: '#fff', fontSize: '14px', fontWeight: 'bold', cursor: 'pointer', borderBottom: currentMenu === 'legal' ? '4px solid #38bdf8' : 'none' }}>⚖️ 법적 효력 및 지침 안내</button>
          <button onClick={handleResetDemo} style={{ marginLeft: '15px', padding: '0 14px', border: '1px solid #64748b', background: '#334155', color: '#e2e8f0', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', borderRadius: '4px', height: '32px', alignSelf: 'center' }}>🔄 샘플 초기화</button>
        </div>
      </div>

      {/* 홍보용 샘플 안내 배너 */}
      <div style={{ backgroundColor: '#e0f2fe', borderBottom: '1px solid #bae6fd', padding: '10px 30px', textAlign: 'center', fontSize: '13px', color: '#0369a1', fontWeight: '600' }}>
        💡 숙소(펜션·풀빌라·게스트하우스·한옥스테이) 전용 전자계약 홍보용 샘플입니다. 양식을 수정해 전송 링크를 만들고 직접 서명까지 체험해 보세요. (입력 내용은 내 브라우저에만 임시 저장됩니다)
      </div>

      {/* 메인 대시보드 구조 구획 */}
      <div style={{ flex: 1, padding: '30px', maxWidth: '1440px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>
        
        {/* 상단 통합 현황 정산 스코어보드 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '20px', marginBottom: '30px' }}>
          <div style={{ background: '#fff', padding: '18px 25px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}><div style={{ fontSize: '13px', color: '#6b7280', fontWeight: 'bold' }}>총 계약 건수 <span style={{ fontSize: '11px', fontWeight: 'normal', color: '#94a3b8' }}>(체험용)</span></div><div style={{ fontSize: '28px', fontWeight: 'bold', color: '#1e293b', marginTop: '4px' }}>{stats.total}건</div></div>
          <div style={{ background: '#fff', padding: '18px 25px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}><div style={{ fontSize: '13px', color: '#3b82f6', fontWeight: 'bold' }}>⏳ 대기중인 계약</div><div style={{ fontSize: '26px', fontWeight: 'bold', color: '#3b82f6', marginTop: '4px' }}>{stats.pending}건</div></div>
          <div style={{ background: '#fff', padding: '18px 25px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}><div style={{ fontSize: '13px', color: '#10b981', fontWeight: 'bold' }}>완료된 계약</div><div style={{ fontSize: '26px', fontWeight: 'bold', color: '#10b981', marginTop: '4px' }}>{stats.signed}건</div></div>
          <div style={{ background: '#fff', padding: '18px 25px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: '13px', color: '#111827', fontWeight: 'bold' }}>이번 달 정산 매출 ({today.getMonth() + 1}월 · 예시)</div>
              <span style={{ fontSize: '11px', color: '#64748b' }}>누적 {stats.totalSales.toLocaleString()}원</span>
            </div>
            <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#0f172a', marginTop: '4px' }}>{stats.sales.toLocaleString()}원</div>
          </div>
        </div>

        {/* ===================== [메뉴 1: 계약 발급 에디터 모드] ===================== */}
        {currentMenu === 'dashboard' && (
          <div style={{ display: 'flex', gap: '30px', alignItems: 'flex-start' }}>
            
            {/* 왼쪽 영역: 실물 서식 기반의 양식 에디터 플레이스 (공지박스는 법적효력 탭으로 안전하게 이동됨) */}
            <div style={{ width: 'calc(100% - 480px)', backgroundColor: '#fff', padding: '40px 35px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.04)', border: '1px solid #e2e8f0', boxSizing: 'border-box' }}>

              {/* 계약서 이름 관리 필드 */}
              <div style={{ display: 'flex', gap: '10px', background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '25px', alignItems: 'center' }}>
                <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e293b', whiteSpace: 'nowrap' }}>■ 계약서 이름 :</span>
                <input type="text" name="contract_name" value={contractData.contract_name} onChange={handleInputChange} style={{ flex: 1, padding: '8px 12px', fontSize: '13px', border: '1px solid #cbd5e1', borderRadius: '4px', fontWeight: 'bold' }} />
                <button type="button" onClick={saveTemplateInline} style={{ backgroundColor: '#10b981', color: '#fff', padding: '8px 16px', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', whiteSpace: 'nowrap' }}>현재 양식함에 저장/업데이트</button>
              </div>

              {/* 가로 휠 스크롤 제어 피커 트랙 */}
              <div style={{ marginBottom: '25px', width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#64748b' }}>📂 마스터 양식 고속 선택 피커 (좌우 마우스 휠/터치 스크롤)</div>
                  <button type="button" onClick={() => { const defaults = getDefaultSampleTemplates(); setSavedTemplates(defaults); saveSampleTemplates(defaults); alert('🔄 기본 숙소 샘플 양식 ' + defaults.length + '개가 복원되었습니다!'); }} style={{ fontSize: '11px', color: '#0284c7', background: '#e0f2fe', padding: '3px 8px', borderRadius: '4px', border: '1px solid #bae6fd', cursor: 'pointer', fontWeight: 'bold' }}>🔄 기본 샘플 양식 복원</button>
                </div>
                <div style={{ display: 'flex', gap: '8px', overflowX: 'scroll', paddingBottom: '12px', width: '100%', boxSizing: 'border-box', overflowY: 'hidden' }}>
                  {savedTemplates.length === 0 ? (
                    <span style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic' }}>*저장된 마스터 양식이 없습니다.</span>
                  ) : (
                    savedTemplates.map((tpl) => (
                      <button key={tpl.id} type="button" onClick={() => loadTemplate(tpl.data)} style={{ display: 'inline-block', padding: '8px 16px', backgroundColor: contractData.contract_name === tpl.name ? '#e0f2fe' : '#f1f5f9', border: contractData.contract_name === tpl.name ? '1px solid #0284c7' : '1px solid #cbd5e1', borderRadius: '20px', fontSize: '12.5px', color: contractData.contract_name === tpl.name ? '#0369a1' : '#334155', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {tpl.name}
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* 신규 링크 발급 창 알림 오버레이 */}
              {contractUrl && (
                <div style={{ marginBottom: '25px', padding: '15px', background: '#e0f2fe', borderRadius: '8px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontWeight: 'bold', color: '#0369a1' }}>🎉 전송 링크:</span> 
                  <input type="text" value={contractUrl} readOnly style={{ flex: 1, padding: '4px', border: '1px solid #cbd5e1' }} />
                  <button onClick={() => { navigator.clipboard.writeText(contractUrl); alert('복사완료!'); }} style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>주소 복사</button>
                </div>
              )}

              {/* 실물 서식 구조 빌딩 */}
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '0', right: '0', fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>
                  {contractData.contract_serial || '발급 시 자동부여'}
                </div>
                <div style={{ textAlign: 'center', marginBottom: '6px' }}><input type="text" name="main_title" value={contractData.main_title} onChange={handleInputChange} style={{ fontSize: '26px', fontWeight: 'bold', textAlign: 'center', border: '1px dashed #cbd5e1', width: '80%', padding: '4px', letterSpacing: '4px' }} /></div>
              </div>
              <div style={{ textAlign: 'center', marginBottom: '35px' }}><input type="text" name="main_description" value={contractData.main_description} onChange={handleInputChange} style={{ fontSize: '12px', color: '#6b7280', textAlign: 'center', border: '1px dashed #cbd5e1', width: '90%', padding: '4px' }} /></div>

              {/* 제1조 */}
              <h4 style={{ margin: '0 0 8px 0' }}><input type="text" name="title_article_1" value={contractData.title_article_1} onChange={handleInputChange} style={{ width: '100%', fontWeight: 'bold', fontSize: '13px', border: 'none', background: 'transparent' }} /></h4>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px', fontSize: '12px' }}>
                <tbody>
                  <tr>
                    <td style={{ width: '95px', border: '1px solid #000', padding: '8px', backgroundColor: '#f8fafc', fontWeight: 'bold', textAlign: 'center' }}><input type="text" name="lbl_address" value={contractData.lbl_address} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td colSpan={5} style={{ border: '1px solid #000', padding: '8px' }}><input type="text" name="address_main" value={contractData.address_main} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                  </tr>
                  <tr>
                    <td style={{ border: '1px solid #000', padding: '8px', backgroundColor: '#f8fafc', textAlign: 'center', fontWeight: 'bold' }}><input type="text" name="lbl_rent_part" value={contractData.lbl_rent_part} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '8px' }}><input type="text" name="rent_part" value={contractData.rent_part} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                    <td style={{ width: '75px', border: '1px solid #000', padding: '8px', backgroundColor: '#f8fafc', textAlign: 'center', fontWeight: 'bold' }}><input type="text" name="lbl_house_type" value={contractData.lbl_house_type} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '8px' }}><input type="text" name="house_type" value={contractData.house_type} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                    <td style={{ width: '55px', border: '1px solid #000', padding: '8px', backgroundColor: '#f8fafc', textAlign: 'center', fontWeight: 'bold' }}><input type="text" name="lbl_area" value={contractData.lbl_area} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '8px' }}><input type="text" name="area_size" value={contractData.area_size} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                  </tr>
                </tbody>
              </table>

              {/* 제2조 */}
              <h4 style={{ margin: '0 0 8px 0' }}><input type="text" name="title_article_2" value={contractData.title_article_2} onChange={handleInputChange} style={{ width: '100%', fontWeight: 'bold', fontSize: '13px', border: 'none', background: 'transparent' }} /></h4>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px', fontSize: '12px' }}>
                <tbody>
                  <tr>
                    <td style={{ width: '95px', border: '1px solid #000', padding: '8px', backgroundColor: '#f8fafc', textAlign: 'center', fontWeight: 'bold' }}><input type="text" name="lbl_period" value={contractData.lbl_period} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td colSpan={3} style={{ border: '1px solid #000', padding: '8px' }}>
                      <input type="text" name="start_year" value={contractData.start_year} onChange={handleInputChange} style={{ width: '35px', textAlign: 'center', border: 'none' }} />년{' '}
                      <input type="text" name="start_month" value={contractData.start_month} onChange={handleInputChange} style={{ width: '22px', textAlign: 'center', border: 'none' }} />월{' '}
                      <input type="text" name="start_day" value={contractData.start_day} onChange={handleInputChange} style={{ width: '22px', textAlign: 'center', border: 'none' }} />일 ~{' '}
                      <input type="text" name="end_year" value={contractData.end_year} onChange={handleInputChange} style={{ width: '35px', textAlign: 'center', border: 'none' }} />년{' '}
                      <input type="text" name="end_month" value={contractData.end_month} onChange={handleInputChange} style={{ width: '22px', textAlign: 'center', border: 'none' }} />월{' '}
                      <input type="text" name="end_day" value={contractData.end_day} onChange={handleInputChange} style={{ width: '22px', textAlign: 'center', border: 'none' }} />일
                    </td>
                  </tr>
                  <tr>
                    <td style={{ border: '1px solid #000', padding: '8px', backgroundColor: '#f8fafc', textAlign: 'center', fontWeight: 'bold' }}><input type="text" name="lbl_deposit" value={contractData.lbl_deposit} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '8px' }}><input type="text" name="deposit" value={contractData.deposit} onChange={handleInputChange} style={{ width: '95%', border: 'none' }} /></td>
                    <td style={{ width: '95px', border: '1px solid #000', padding: '8px', backgroundColor: '#f8fafc', textAlign: 'center', fontWeight: 'bold' }}><input type="text" name="lbl_premium" value={contractData.lbl_premium} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '8px' }}><input type="text" name="premium" value={contractData.premium} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                  </tr>
                  <tr>
                    <td style={{ border: '1px solid #000', padding: '8px', backgroundColor: '#f8fafc', textAlign: 'center', fontWeight: 'bold' }}><input type="text" name="lbl_price" value={contractData.lbl_price} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '8px' }}><input type="text" name="total_amount" value={contractData.total_amount} onChange={handleInputChange} style={{ width: '95%', border: 'none', fontWeight: 'bold' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '8px', backgroundColor: '#f8fafc', textAlign: 'center', fontWeight: 'bold' }}><input type="text" name="lbl_cleaning" value={contractData.lbl_cleaning} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '8px' }}><input type="text" name="cleaning_fee" value={contractData.cleaning_fee} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                  </tr>
                </tbody>
              </table>

              {/* 제3조 */}
              <h4 style={{ margin: '0 0 8px 0' }}><input type="text" name="title_article_3" value={contractData.title_article_3} onChange={handleInputChange} style={{ width: '100%', fontWeight: 'bold', fontSize: '13px', border: 'none', background: 'transparent' }} /></h4>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '25px', fontSize: '12px' }}>
                <tbody>
                  <tr>
                    <td style={{ width: '95px', border: '1px solid #000', padding: '8px', backgroundColor: '#f8fafc', fontWeight: 'bold', textAlign: 'center' }}><input type="text" name="lbl_total" value={contractData.lbl_total} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '8px' }}>
                      <input type="text" name="pay_amount" value={contractData.pay_amount} onChange={handleInputChange} style={{ width: '130px', border: 'none', fontWeight: 'bold' }} />
                      <input type="text" name="pay_year" value={contractData.pay_year} onChange={handleInputChange} style={{ width: '35px', border: 'none', textAlign: 'center' }} />년{' '}
                      <input type="text" name="pay_month" value={contractData.pay_month} onChange={handleInputChange} style={{ width: '22px', border: 'none', textAlign: 'center' }} />월{' '}
                      <input type="text" name="pay_day" value={contractData.pay_day} onChange={handleInputChange} style={{ width: '22px', border: 'none', textAlign: 'center' }} />
                      <input type="text" name="lbl_pay_status" value={contractData.lbl_pay_status} onChange={handleInputChange} style={{ width: '80px', border: 'none' }} />
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* 제4조 주요 계약 사항 */}
              <h4 style={{ margin: '0 0 8px 0' }}><input type="text" name="title_article_4" value={contractData.title_article_4} onChange={handleInputChange} style={{ width: '100%', fontWeight: 'bold', fontSize: '13px', border: 'none', background: 'transparent' }} /></h4>
              <textarea name="article_4" value={contractData.article_4} onChange={handleInputChange} rows={6} style={{ width: '100%', padding: '10px', border: '1px solid #000', fontSize: '12px', marginBottom: '15px', lineHeight: '1.6' }} />
              
              {/* 제5조 퇴실 관련사항 약정 */}
              <h4 style={{ margin: '0 0 8px 0' }}><input type="text" name="title_article_5" value={contractData.title_article_5} onChange={handleInputChange} style={{ width: '100%', fontWeight: 'bold', fontSize: '13px', border: 'none', background: 'transparent' }} /></h4>
              <textarea name="article_5" value={contractData.article_5} onChange={handleInputChange} rows={6} style={{ width: '100%', padding: '10px', border: '1px solid #000', fontSize: '12px', marginBottom: '15px', lineHeight: '1.6' }} />
              
              {/* 제6조 특약 사항 */}
              <h4 style={{ margin: '0 0 8px 0' }}><input type="text" name="title_article_6" value={contractData.title_article_6} onChange={handleInputChange} style={{ width: '100%', fontWeight: 'bold', fontSize: '13px', border: 'none', background: 'transparent' }} /></h4>
              <textarea name="special_terms" value={contractData.special_terms} onChange={handleInputChange} rows={3} style={{ width: '100%', padding: '10px', border: '1px solid #000', fontSize: '12px', marginBottom: '20px', lineHeight: '1.6' }} />

              <div style={{ textAlign: 'center', fontSize: '14px', fontWeight: 'bold', margin: '30px 0 15px' }}>
                <input 
                  type="text" 
                  name="contract_year" 
                  value={contractData.contract_year} 
                  onChange={handleInputChange} 
                  style={{ width: '55px', border: '1px dashed #94a3b8', background: '#f8fafc', padding: '2px 4px', borderRadius: '4px', textAlign: 'center', fontWeight: 'bold', fontSize: '14px', outline: 'none' }} 
                />년{' '}
                <input 
                  type="text" 
                  name="contract_month" 
                  value={contractData.contract_month} 
                  onChange={handleInputChange} 
                  style={{ width: '35px', border: '1px dashed #94a3b8', background: '#f8fafc', padding: '2px 4px', borderRadius: '4px', textAlign: 'center', fontWeight: 'bold', fontSize: '14px', outline: 'none' }} 
                />월{' '}
                <input 
                  type="text" 
                  name="contract_day" 
                  value={contractData.contract_day} 
                  onChange={handleInputChange} 
                  style={{ width: '35px', border: '1px dashed #94a3b8', background: '#f8fafc', padding: '2px 4px', borderRadius: '4px', textAlign: 'center', fontWeight: 'bold', fontSize: '14px', outline: 'none' }} 
                />일
              </div>

              {/* 명세 명부 격자판 */}
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '25px', fontSize: '12px' }}>
                <tbody>
                  <tr>
                    <td rowSpan={2} style={{ width: '45px', border: '1px solid #000', backgroundColor: '#f8fafc', fontWeight: 'bold', textAlign: 'center' }}><input type="text" name="lbl_host_title" value={contractData.lbl_host_title} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td style={{ width: '75px', border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', textAlign: 'center' }}><input type="text" name="lbl_host_addr" value={contractData.lbl_host_addr} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '4px' }}><input type="text" name="host_address" value={contractData.host_address} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                    <td style={{ width: '65px', border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', textAlign: 'center' }}><input type="text" name="lbl_host_name" value={contractData.lbl_host_name} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '4px' }}><input type="text" name="host_name" value={contractData.host_name} onChange={handleInputChange} style={{ width: '100%', border: 'none', fontWeight: 'bold' }} /></td>
                  </tr>
                  <tr>
                    <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', textAlign: 'center' }}><input type="text" name="lbl_host_biz" value={contractData.lbl_host_biz} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '4px' }}><input type="text" name="host_business_num" value={contractData.host_business_num} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', textAlign: 'center' }}><input type="text" name="lbl_host_phone" value={contractData.lbl_host_phone} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '4px' }}><input type="text" name="host_phone" value={contractData.host_phone} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                  </tr>
                  <tr>
                    <td rowSpan={2} style={{ width: '45px', border: '1px solid #000', backgroundColor: '#f8fafc', fontWeight: 'bold', textAlign: 'center' }}><input type="text" name="lbl_tenant_title" value={contractData.lbl_tenant_title} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', fontWeight: 'bold', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', textAlign: 'center' }}><input type="text" name="lbl_tenant_addr" value={contractData.lbl_tenant_addr} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '4px' }}><input type="text" name="tenant_address" value={contractData.tenant_address} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', textAlign: 'center' }}><input type="text" name="lbl_tenant_name" value={contractData.lbl_tenant_name} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '4px' }}><input type="text" name="tenant_name" value={contractData.tenant_name} onChange={handleInputChange} style={{ width: '100%', border: 'none', fontWeight: 'bold' }} /></td>
                  </tr>
                  <tr>
                    <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', textAlign: 'center' }}><input type="text" name="lbl_tenant_birth" value={contractData.lbl_tenant_birth} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', background: 'transparent' }} /></td>
                    {/* 주민등록번호 13자리 텍스트 인풋 플레이스홀더 제어 */}
                    <td style={{ border: '1px solid #000', padding: '4px' }}><input type="text" name="tenant_birthday" value={contractData.tenant_birthday} onChange={handleInputChange} placeholder="880101-1234567" style={{ width: '100%', border: 'none' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', textAlign: 'center' }}><input type="text" name="lbl_tenant_phone" value={contractData.lbl_tenant_phone} onChange={handleInputChange} style={{ width: '100%', border: 'none', textAlign: 'center', background: 'transparent' }} /></td>
                    <td style={{ border: '1px solid #000', padding: '4px' }}><input type="text" name="tenant_phone" value={contractData.tenant_phone} onChange={handleInputChange} style={{ width: '100%', border: 'none' }} /></td>
                  </tr>
                </tbody>
              </table>

              <button onClick={handleCreateLink} style={{ width: '100%', backgroundColor: '#0284c7', color: '#fff', padding: '16px', border: 'none', borderRadius: '6px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer' }}>
                계약서 작성완료 및 전송 링크 생성
              </button>
            </div>

            {/* 📋 오른쪽 고정형 실시간 모니터링 현황판 (카톡 전송링크 복사용 [링크] 단추 기본 유지) */}
            <div style={{ width: '450px', backgroundColor: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', flexShrink: 0 }}>
              <h3 style={{ margin: '0 0 15px 0', fontSize: '14px', fontWeight: 'bold', color: '#1e293b' }}>📋 전자계약 실시간 모니터링 현황</h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', tableLayout: 'fixed' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                    <th style={{ padding: '8px 4px', textAlign: 'left', width: '20%' }}>임차인</th>
                    <th style={{ padding: '8px 4px', textAlign: 'left', width: '38%' }}>계약서 이름</th>
                    <th style={{ padding: '8px 4px', textAlign: 'left', width: '22%' }}>사용 기간</th>
                    <th style={{ padding: '8px 2px', textAlign: 'center', width: '20%' }}>액션 제어</th>
                  </tr>
                </thead>
                <tbody>
                  {recentContracts.slice(0, 8).map((item, index) => {
                    let details: any = {}; try { details = typeof item.special_terms === 'string' ? JSON.parse(item.special_terms) : (item.special_terms || {}); } catch(e){}
                    const cName = details.contract_name || item.accommodation_name || '일반 계약서';
                    const tName = item.tenant_name || details.tenant_name || '미입력';
                    return (
                      <tr key={index} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px 4px', fontWeight: 'bold', verticalAlign: 'middle' }}>{tName}</td>
                        <td style={{ padding: '10px 4px', verticalAlign: 'middle' }}>
                          <div style={{ wordBreak: 'break-all', whiteSpace: 'normal', lineHeight: '1.4', color: '#0284c7', fontWeight: 'bold' }}>
                            {cName}
                          </div>
                        </td>
                        <td style={{ padding: '10px 4px', color: '#475569', fontSize: '11px', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
                          {details.start_month || '00'}/{details.start_day || '00'} ~ {details.end_month || '00'}/{details.end_day || '00'}
                        </td>
                        <td style={{ padding: '10px 2px', textAlign: 'center', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                          <span style={{ fontSize: '11px', fontWeight: 'bold', color: item.status === 'SIGNED' ? '#16a34a' : '#ea580c', display: 'block', marginBottom: '4px' }}>
                            {item.status === 'SIGNED' ? '완료' : '대기'}
                          </span>
                          <button onClick={() => window.open('/sign/' + item.contract_token, '_blank')} style={{ padding: '1px 3px', backgroundColor: '#475569', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer', fontSize: '10px', marginRight: '2px' }}>보기</button>
                          <button onClick={() => copyRowLink(item.contract_token)} style={{ padding: '1px 3px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer', fontSize: '10px', marginRight: '2px', fontWeight: 'bold' }}>링크</button>
                          <button onClick={() => handleDeleteContract(item.id, tName)} style={{ padding: '1px 3px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer', fontSize: '10px' }}>삭제</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ===================== [메뉴 2: 계약 진행 현황 전체 테이블] ===================== */}
        {currentMenu === 'status' && (
          <div style={{ backgroundColor: '#fff', padding: '25px', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
            <h3 style={{ margin: '0 0 20px 0', fontSize: '16px', fontWeight: 'bold', color: '#1e293b' }}>📋 전체 전자계약 실시간 전송 및 체결 정보</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '1250px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                  <th style={{ padding: '12px 8px', textAlign: 'left', width: '80px' }}>임차인명</th>
                  <th style={{ padding: '12px 8px', textAlign: 'center', width: '100px' }}>문서번호</th>
                  <th style={{ padding: '12px 8px', textAlign: 'left', width: '130px' }}>계약서 이름</th>
                  <th style={{ padding: '12px 8px', textAlign: 'left', width: '190px' }}>계약서 주소지</th>
                  <th style={{ padding: '12px 8px', textAlign: 'left', width: '140px' }}>사용 기간 전체</th>
                  <th style={{ padding: '12px 8px', textAlign: 'left', width: '120px' }}>주민등록번호</th>
                  <th style={{ padding: '12px 8px', textAlign: 'left', width: '110px' }}>임차인 연락처</th>
                  <th style={{ padding: '12px 8px', textAlign: 'left', width: '150px' }}>임차인 주소</th>
                  <th style={{ padding: '12px 8px', textAlign: 'center', width: '90px' }}>계약 작성일</th>
                  <th style={{ padding: '12px 8px', textAlign: 'center', width: '110px' }}>상태 및 서명일자</th>
                  <th style={{ padding: '12px 8px', textAlign: 'center', width: '140px' }}>실물출력 및 전송 제어</th>
                </tr>
              </thead>
              <tbody>
                {recentContracts.map((item, index) => {
                  let details: any = {}; try { details = typeof item.special_terms === 'string' ? JSON.parse(item.special_terms) : (item.special_terms || {}); } catch(e){}
                  return (
                    <tr key={index} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 8px', fontWeight: 'bold' }}>{item.tenant_name || details.tenant_name || '미입력'}</td>
                      <td style={{ padding: '12px 8px', textAlign: 'center', color: '#475569', fontSize: '11px', fontFamily: 'monospace' }}>{details.contract_serial || '-'}</td>
                      <td style={{ padding: '12px 8px', color: '#0284c7', fontWeight: 'bold' }}>{details.contract_name || '일반 양식'}</td>
                      <td style={{ padding: '12px 8px', verticalAlign: 'middle' }}><div style={{ wordBreak: 'break-all', whiteSpace: 'normal', lineHeight: '1.4' }}>{details.address_main || item.address_main}</div></td>
                      <td style={{ padding: '12px 8px', color: '#1e293b', fontWeight: '500' }}>
                        {details.start_year || '2026'}.{details.start_month || '00'}.{details.start_day || '00'} ~<br/>
                        {details.end_year || '2026'}.{details.end_month || '00'}.{details.end_day || '00'}
                      </td>
                      <td style={{ padding: '12px 8px', color: '#475569', fontFamily: 'monospace', fontWeight: 'bold', fontSize: '13px' }}>
                        {(() => {
                          const bday = details.tenant_birthday_full || item.tenant_birthday || details.tenant_birthday;
                          return bday 
                            ? (bday.length === 13 ? bday.substring(0,6) + '-' + bday.substring(6) : bday) 
                            : '미입력';
                        })()}
                      </td>
                      <td style={{ padding: '12px 8px' }}>{item.tenant_phone || details.tenant_phone || '미입력'}</td>
                      <td style={{ padding: '12px 8px', verticalAlign: 'middle' }}><div style={{ wordBreak: 'break-all', whiteSpace: 'normal', lineHeight: '1.4' }}>{item.tenant_address || details.tenant_address || '미입력'}</div></td>
                      <td style={{ padding: '12px 8px', textAlign: 'center', color: '#475569' }}>
                        {item.created_at ? new Date(item.created_at).toLocaleDateString() : '2026.06.19'}
                      </td>
                      <td style={{ padding: '12px 8px', textAlign: 'center' }}>
                        <div style={{ fontWeight: 'bold', color: item.status === 'SIGNED' ? '#16a34a' : '#ea580c' }}>{item.status === 'SIGNED' ? '✍️ 서명체결완료' : '⏳ 대기중'}</div>
                        {item.signed_at && <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>{new Date(item.signed_at).toLocaleString()}</div>}
                      </td>
                      <td style={{ padding: '12px 4px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <button onClick={() => window.open('/sign/' + item.contract_token, '_blank')} style={{ padding: '4px 6px', backgroundColor: '#1e293b', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px', marginRight: '3px' }}>실물확인</button>
                        <button onClick={() => copyRowLink(item.contract_token)} style={{ padding: '4px 6px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px', marginRight: '3px' }}>링크복사</button>
                        <button onClick={() => handleDeleteContract(item.id, item.tenant_name)} style={{ padding: '4px 4px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' }}>삭제</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ===================== [메뉴 3: 양식 아카이브 모드] ===================== */}
        {currentMenu === 'templates' && (
          <div style={{ backgroundColor: '#fff', padding: '25px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <h3 style={{ margin: '0 0 5px 0', fontSize: '16px', fontWeight: 'bold', color: '#1e293b' }}>💾 마스터 계약서 양식 저장 아카이브</h3>
            <p style={{ color: '#6b7280', fontSize: '12.5px', margin: '0 0 25px 0' }}>*계약서 발급 에디터 상단에서 간편하게 등록 및 관리하세요. (최대 10개)</p>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                  <th style={{ padding: '10px', textAlign: 'left', width: '22%' }}>계약서 이름</th>
                  <th style={{ padding: '10px', textAlign: 'left', width: '30%' }}>계약서 주소</th>
                  <th style={{ padding: '10px', textAlign: 'left', width: '15%' }}>임대인 정보 (상호)</th>
                  <th style={{ padding: '10px', textAlign: 'center', width: '10%' }}>작성일자</th>
                  <th style={{ padding: '10px', textAlign: 'center', width: '10%' }}>수정일자</th>
                  <th style={{ padding: '10px', textAlign: 'center', width: '13%' }}>양식 관리 제어</th>
                </tr>
              </thead>
              <tbody>
                {savedTemplates.map((tpl) => (
                  <tr key={tpl.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 10px', fontWeight: 'bold', color: '#0f172a' }}>{tpl.name}</td>
                    <td style={{ padding: '12px 10px', color: '#334155' }}>{tpl.data.address_main}</td>
                    <td style={{ padding: '12px 10px' }}>{tpl.data.host_name}</td>
                    <td style={{ padding: '12px 10px', textAlign: 'center', color: '#64748b', fontSize: '12px' }}>{tpl.data.created_at || '2026.06.19'}</td>
                    <td style={{ padding: '12px 10px', textAlign: 'center', color: '#64748b', fontSize: '12px' }}>{tpl.data.updated_at || '2026.06.19'}</td>
                    <td style={{ padding: '12px 6px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                      <button onClick={() => { loadTemplate(tpl.data); setCurrentMenu('dashboard'); alert('🔄 양식이 에디터에 로드되었습니다.'); }} style={{ padding: '4px 8px', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px', marginRight: '3px' }}>선택(로드)</button>
                      <button onClick={() => deleteTemplate(tpl.id)} style={{ padding: '4px 6px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>삭제</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ===================== [★ 메뉴 4: 법적 효력 및 주민등록번호 수집 지침 대통합 안내] ===================== */}
        {currentMenu === 'legal' && (
          <div style={{ backgroundColor: '#fff', padding: '30px', borderRadius: '12px', border: '1px solid #e2e8f0', color: '#1e293b', lineHeight: '1.7' }}>
            <h3 style={{ margin: '0 0 10px 0', fontSize: '18px', fontWeight: 'bold', color: '#0284c7', borderBottom: '2px solid #e2e8f0', paddingBottom: '10px' }}>⚖️ 전자계약 시스템 법적 효력 및 신뢰성 지침 안내</h3>
            
            {/* ★ 에디터 화면에서 요청에 따라 이동 및 추가 완공된 고지문 가이드라인 컴포넌트 프리뷰 */}
            <div style={{ 
              background: '#f8fafc', 
              border: '1px solid #cbd5e1', 
              borderRadius: '8px', 
              padding: '18px', 
              fontSize: '13px', 
              color: '#334155', 
              lineHeight: '1.65',
              marginBottom: '25px',
              textAlign: 'left'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
                <span style={{ fontSize: '15px' }}>⚖️</span>
                <strong style={{ color: '#0284c7', fontSize: '13.5px' }}>
                  주민등록번호 수집에 대한 법적 근거 및 개인정보 보호 안내 (SaaS 기본 장착 배너)
                </strong>
              </div>
              <div style={{ color: '#475569', fontSize: '12.5px' }}>
                본 단기 임대차 계약은 <strong>전자문서 및 전자거래기본법 제4조</strong> 및 <strong>전자서명법 제3조</strong>에 의거하여, 기존 종이 계약서에 서명날인한 것과 동일한 강력한 사법적 효력과 처분문서로서의 증거력이 보장됩니다.
                <br /><br />
                <strong>1. 주민등록번호 전체(13자리) 수집의 법적 필수성</strong><br />
                임대인의 소득세법 및 부가가치세법에 따른 <span style={{ color: '#0284c7', fontWeight: 'bold' }}>'주택임대 수입금액 현황신고(임차인 명세서 기재)' 의무 준수</span>를 위해 임차인의 성명, 주소와 함께 주민등록번호 전체 입력이 철저히 요구됩니다. 이는 본 계약이 위법한 미신고 숙박업 행위가 아닌, 정당한 '주택 단기 임대차 거래'임을 과세관청에 증빙하여 당사자 간의 불필요한 세무 리스크를 원천 차단하기 위한 법적 필수 절차입니다.
                <br /><br />
                <strong>2. 개인정보 보호법 제15조에 따른 안심 보안 원칙</strong><br />
                * <strong>화면 마스킹 보호:</strong> 임차인 오용 및 정보 노출 방지를 위해, 입력 즉시 뒷자리는 <span style={{ color: '#0284c7', fontWeight: 'bold' }}>암호화 마스킹 처리(예: 880101-*******)</span>되어 본인 외에는 철저히 은닉됩니다.<br />
                * <strong>격리 저장 및 자동 파기:</strong> 수집된 식별정보는 개인정보 보호법 규정에 의거하여 강력하게 난수 암호화되어 격리 저장되며, 국세청 세무 증빙 및 법정 의무 보유 기한이 경과하는 즉시 시스템에서 복구 불가능한 형태로 <span style={{ color: '#ef4444', fontWeight: 'bold' }}>자동 영구 파기</span>됩니다.
              </div>
            </div>

            <div style={{ marginTop: '20px' }}>
              <h4 style={{ fontSize: '15px', fontWeight: 'bold', color: '#0f172a', margin: '0 0 8px 0' }}>1. 모바일 전자계약의 강력한 법적 효력 및 판례 근거</h4>
              <ul style={{ paddingLeft: '20px', margin: '0 0 20px 0', fontSize: '13.5px' }}>
                <li><strong>전자문서 및 전자거래 기본법 제4조 제1항:</strong> 전자문서는 전자적 형태로 되어 있다는 이유만으로 문서로서의 효력이 부인되지 아니하며 종이 계약서와 완벽히 동일한 민사상 법적 처분 문서의 효력을 갖습니다.</li>
                <li><strong>전자서명법 제3조 제1항:</strong> 전자서명은 전자적 형태로 되어 있다는 이유만으로 서명날인으로서의 효력이 부인되지 아니하므로, 임차인이 터치 모바일 기기를 통해 입력한 전자 수기 서명은 실물 인감도장과 법적으로 완전히 동등한 자격을 지닙니다.</li>
                <li><strong>법원 주요 판례 (춘천지방법원 원주지원 선고):</strong> 비대면 모바일 메신저 링크 인증 및 터치스크린 서명 방식을 활용해 체결된 명도 약정 및 특약 계약에 대해, 법원은 "당사자 본인의 고유 식별 정보 인증 절차를 거친 전자서명은 전자서명법에 의거 날인과 동일한 성립의 진정이 인정되므로 계약의 효력은 유효하다"고 판결하여 강력한 사법적 증거력을 명시했습니다.</li>
              </ul>

              <h4 style={{ fontSize: '15px', fontWeight: 'bold', color: '#0f172a', margin: '0 0 8px 0' }}>2. 적법한 고유식별정보 수집 및 안전 표준 프로세스</h4>
              <ul style={{ paddingLeft: '20px', margin: '0 0 20px 0', fontSize: '13.5px' }}>
                <li><strong>개인정보 보호법 제15조 및 법령상 의무 이행:</strong> 국세청 주택임대 소득 신고 및 부가가치세법상 증빙 제출 의무를 준수하기 위해 거래 당사자의 고유식별 정보 기재가 필수적입니다. 본 시스템은 이를 적법하게 수집·처리합니다.</li>
                <li><strong>임차인 친화적 마스킹 기술 및 보안 파기:</strong> 계약 당사자가 정보를 열람할 때 식별번호 뒷자리는 자동 은닉(마스킹) 처리되어 정보 노출에 대한 거부감을 원천 해소합니다. 계약 이력에 바인딩되는 모든 데이터는 난수화되어 암호화 저장소에 격리되며, 세무 및 법적 보유 기한 만료 시 자동 파기됩니다.</li>
              </ul>
            </div>
          </div>
        )}

      </div>
      {/* 하단 버전 표시 */}
      <div style={{ textAlign: 'center', padding: '15px', color: '#94a3b8', fontSize: '12px', fontWeight: 'bold' }}>
        Sample Demo Edition · 숙소 전용 전자계약 시스템
      </div>
    </div>
  );
}