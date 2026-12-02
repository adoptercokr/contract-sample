'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { getSampleContractByToken, signSampleContract } from '@/lib/sampleStore';
import html2canvas from 'html2canvas';

export default function TenantSignPage() {
  const params = useParams();
  const token = params?.token as string;

  const [contract, setContract] = useState<any>(null);
  const [contractData, setContractData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // 인적사항 입력 상태 관리
  const [tenantInput, setTenantInput] = useState({
    tenant_name: '',
    tenant_phone: '',
    tenant_birthday: '', 
    tenant_address: '',
  });

  const [isSigned, setIsSigned] = useState(false);
  const [showDesktopPreview, setShowDesktopPreview] = useState(false);
  
  // ✍️ 팝업 서명 패드 제어 상태 및 Canvas 참조
  const [showSignPopup, setShowSignPopup] = useState(false);
  const [signatureImage, setSignatureDataUrl] = useState(''); 
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  // 모바일 확대/축소(Pinch-zoom) 시 화면 정중앙을 추적하기 위한 위치 상태
  const [modalPosition, setModalPosition] = useState<{top: string|number, left: string|number, position: any, transform: string}>({
    top: '50%', left: '50%', position: 'fixed', transform: 'translate(-50%, -50%)'
  });

  useEffect(() => {
    if (showSignPopup && window.visualViewport) {
      const updatePosition = () => {
        const vv = window.visualViewport;
        if (vv) {
          setModalPosition({
            position: 'absolute',
            top: `${vv.pageTop + vv.height / 2}px`,
            left: `${vv.pageLeft + vv.width / 2}px`,
            transform: 'translate(-50%, -50%)'
          });
        }
      };
      updatePosition();
      window.visualViewport.addEventListener('resize', updatePosition);
      window.visualViewport.addEventListener('scroll', updatePosition);
      return () => {
        window.visualViewport?.removeEventListener('resize', updatePosition);
        window.visualViewport?.removeEventListener('scroll', updatePosition);
      };
    } else {
      setModalPosition({ top: '50%', left: '50%', position: 'fixed', transform: 'translate(-50%, -50%)' });
    }
  }, [showSignPopup]);

  // 📱 모바일 브라우저 확대/축소(Pinch-zoom) 활성화 및 메타태그 동적 주입
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'viewport';
    // user-scalable=yes 구조를 선언하여 모바일에서 두 손가락으로 자유롭게 확대/축소가 가능합니다.
    meta.content = 'width=840, initial-scale=0.4, minimum-scale=0.1, maximum-scale=3.0, user-scalable=yes';
    document.getElementsByTagName('head')[0].appendChild(meta);

    return () => {
      document.getElementsByTagName('head')[0].removeChild(meta);
    };
  }, []);

  useEffect(() => {
    if (token) {
      fetchContractData();
    }
  }, [token]);

  const fetchContractData = async () => {
    try {
      const data = getSampleContractByToken(token);
      if (!data) throw new Error('존재하지 않는 샘플 계약서 링크입니다.');

      if (data) {
        setContract(data);
        if (data.status === 'SIGNED') {
          setIsSigned(true);
        }
        if (data.signature_image_url) {
          setSignatureDataUrl(data.signature_image_url);
        }
        let parsed;
        try {
          parsed = typeof data.special_terms === 'string' ? JSON.parse(data.special_terms) : data.special_terms;
          setContractData(parsed);
          
          const initialBirth = (parsed.tenant_birthday_full || data.tenant_birthday || parsed.tenant_birthday || '').replace(/[^0-9]/g, '');
          setTenantInput({
            tenant_name: data.tenant_name || parsed.tenant_name || '',
            tenant_phone: data.tenant_phone || parsed.tenant_phone || '',
            tenant_birthday: initialBirth.substring(0, 13),
            tenant_address: data.tenant_address || parsed.tenant_address || '',
          });
        } catch (e) {
          setContractData(parsed || data);
        }
      }
    } catch (err) {
      console.error(err);
      alert('계약서 데이터를 불러오는 중 오류가 발생했거나 존재하지 않는 링크입니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setTenantInput((prev) => ({ ...prev, [name]: value }));
  };

  // 🔒 주민등록번호 입력 핸들러 (붙여넣기 및 삭제 완벽 대응)
  const handleBirthdayChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    
    // 만약 다 지웠을 경우
    if (value === '') {
      setTenantInput((prev) => ({ ...prev, tenant_birthday: '' }));
      return;
    }

    // 화면 표시값
    const currentDisplay = getDisplayBirthday(tenantInput.tenant_birthday);

    // 지우기 처리 (백스페이스 등)
    if (value.length < currentDisplay.length) {
      setTenantInput((prev) => ({ ...prev, tenant_birthday: prev.tenant_birthday.slice(0, -1) }));
      return;
    }

    // 붙여넣기 또는 끝에 텍스트 추가 처리
    if (value.length > currentDisplay.length) {
      // 기존에 표시되던 부분을 제외하고 새로 추가된 부분만 추출
      const addedPart = value.slice(currentDisplay.length);
      const addedDigits = addedPart.replace(/[^0-9]/g, '');
      
      // 기존 입력값 끝에 새로 들어온 숫자만 이어붙이고 13자리로 제한
      if (addedDigits) {
        setTenantInput((prev) => ({
          ...prev,
          tenant_birthday: (prev.tenant_birthday + addedDigits).substring(0, 13)
        }));
      }
    }
  };

  // 👁️ 마스킹 포맷팅 함수
  const getDisplayBirthday = (raw: string) => {
    if (!raw) return '';
    if (raw.length <= 6) return raw;
    
    const front = raw.substring(0, 6);
    const gender = raw.charAt(6);
    const maskedLength = raw.length - 7;
    const stars = '*'.repeat(maskedLength > 0 ? maskedLength : 0);
    
    return front + '-' + gender + stars;
  };

  // 🎨 Canvas 드로잉 이벤트 제어 핸들러 (모바일 터치 튕김 방지 패치 포함)
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    // 팝업 패드 안에서 서명할 때 화면 전체가 스크롤되거나 움직이는 현상 방지
    if (e.cancelable) e.preventDefault();
    isDrawingRef.current = true;
    draw(e);
  };

  const stopDrawing = () => {
    isDrawingRef.current = false;
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) ctx.beginPath();
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0284c7';

    const rect = canvas.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      if (e.touches.length === 0) return;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const clearCanvas = () => {
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      ctx.beginPath();
    }
  };

  const saveSignatureFromPopup = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL();
    setSignatureDataUrl(dataUrl);
    setShowSignPopup(false);
  };

  const handleDownloadImage = async () => {
    const container = document.querySelector('.print-container') as HTMLElement;
    if (!container) return;
    try {
      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        ignoreElements: (element) => element.classList.contains('no-print')
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.9);
      
      const terms = contractData || {};
      const yy = terms.start_year ? terms.start_year.toString().slice(-2) : '26';
      const inDate = (terms.start_month || '') + (terms.start_day || '');
      const outDate = (terms.end_month || '') + (terms.end_day || '');
      
      let room = contract?.room_name || terms.rent_part || '';
      if (room === '독채전체' && contract?.accommodation_name) {
        const match = contract.accommodation_name.match(/(\d+)호/);
        if (match) room = match[1] + '호';
      }
      const tName = tenantInput.tenant_name || terms.tenant_name || '이름없음';
      
      const fileName = `${yy}-${inDate}-${outDate}-${room}-${tName}.jpg`.replace(/\s+/g, '');
      
      const link = document.createElement('a');
      link.href = imgData;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error(e);
      alert('이미지 저장 중 오류가 발생했습니다.');
    }
  };

  const handleSignSubmit = async () => {
    if (!tenantInput.tenant_address.trim()) return alert('임차인 주소를 기재해 주세요.');
    if (!tenantInput.tenant_birthday || tenantInput.tenant_birthday.length !== 13) {
      return alert('주민등록번호 13자리(생년월일 6자리 + 뒷자리 7자리)를 모두 정확히 입력해 주세요.\n(생년월일 8자리 입력 불가)');
    }
    if (!tenantInput.tenant_name.trim()) return alert('임차인 성명을 기재해 주세요.');
    if (!tenantInput.tenant_phone.trim()) return alert('임차인 연락처를 기재해 주세요.');
    if (!signatureImage) return alert('서명란을 클릭하여 친필 수기 전자서명을 완료해 주세요.');

    if (!window.confirm('입력하신 명세 정보와 서명날인 데이터로 법적 계약 체결을 완료하시겠습니까?')) return;

    setSubmitting(true);
    try {
      const safeBirthday = tenantInput.tenant_birthday;
      const newTerms = { ...contractData, tenant_birthday_full: safeBirthday };
      const updated = signSampleContract(token, {
        tenant_name: tenantInput.tenant_name,
        tenant_phone: tenantInput.tenant_phone,
        tenant_birthday: safeBirthday.substring(0, 6),
        tenant_address: tenantInput.tenant_address,
        status: 'SIGNED',
        signed_at: new Date().toISOString(),
        signature_image_url: signatureImage,
        special_terms: JSON.stringify(newTerms)
      });
      if (!updated) throw new Error('샘플 계약서를 찾을 수 없습니다.');

      setContract(updated);
      setContractData(newTerms);
      setIsSigned(true);
      alert('✍️ 샘플 전자서명 날인이 성공적으로 완료되었습니다! (내 브라우저에만 임시 저장됩니다)');
      
      // 서명 완료 직후 시스템에서 실물계약 이미지를 자동 저장(다운로드)
      setTimeout(() => {
        handleDownloadImage();
      }, 500);
    } catch (err: any) {
      console.error(err);
      alert(`서명 보관 처리 중 장애가 발생했습니다.\n오류 원인: ${err?.message || err}`);
    } finally {
      setSubmitting(false);
    }
  };

  const triggerPrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', backgroundColor: '#f8fafc' }}>
        <p style={{ fontSize: '14px', color: '#64748b', fontWeight: 'bold' }}>📄 전자계약서 로딩 중...</p>
      </div>
    );
  }

  if (!contract || !contractData) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', backgroundColor: '#f8fafc' }}>
        <p style={{ fontSize: '14px', color: '#ef4444', fontWeight: 'bold' }}>⚠️ 유효하지 않거나 접근 권한이 없는 계약 링크입니다.</p>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: '#f0f4f8', minHeight: '100vh', padding: '20px 15px', fontFamily: 'sans-serif' }}>
      
      {/* 상단 유틸 바 컨트롤 */}
      <div style={{ maxWidth: '800px', margin: '0 auto 15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: '12px 20px', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }} className="no-print">
        <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e293b' }}>📄 임차인 확인 및 전자서명 패널</span>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={triggerPrint} style={{ backgroundColor: '#475569', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }} className="hidden md:block">계약서 인쇄</button>
          {isSigned ? (
            <button onClick={handleDownloadImage} style={{ backgroundColor: '#15803d', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }} className="hidden md:block">완료된 계약서 이미지 다운로드</button>
          ) : (
            <button onClick={handleSignSubmit} disabled={isSigned || submitting} style={{ backgroundColor: '#0284c7', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }} className="hidden md:block">실물 계약 확정/저장</button>
          )}
        </div>
      </div>

      {/* 모바일 최적화 입력 폼 (모바일에서만 표시됨, 데스크탑 미리보기 시 숨김) */}
      <div className={`no-print ${showDesktopPreview ? 'hidden' : 'block md:hidden'}`} style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '12px', boxShadow: '0 4px 15px rgba(0,0,0,0.06)' }}>
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '15px', marginBottom: '20px', fontSize: '13px', color: '#166534' }}>
          <strong style={{ fontSize: '14px' }}>📱 모바일 간편 서명</strong><br/>
          계약에 필요한 아래 정보를 입력하시고 서명을 완료해주세요.
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ fontSize: '12px', fontWeight: 'bold' }}>성명</label>
          <input type="text" name="tenant_name" value={tenantInput.tenant_name} onChange={handleInputChange} style={{ width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px', marginTop: '5px', backgroundColor: isSigned ? '#f1f5f9' : 'yellow' }} placeholder="임차인 성명" disabled={isSigned} />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ fontSize: '12px', fontWeight: 'bold' }}>주민등록번호 13자리</label>
          <input type="text" value={getDisplayBirthday(tenantInput.tenant_birthday)} onChange={handleBirthdayChange} style={{ width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px', marginTop: '5px', backgroundColor: isSigned ? '#f1f5f9' : 'yellow' }} placeholder="앞 6자리 + 뒤 7자리 모두 입력" disabled={isSigned} />
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ fontSize: '12px', fontWeight: 'bold' }}>연락처</label>
          <input type="text" name="tenant_phone" value={tenantInput.tenant_phone} onChange={handleInputChange} style={{ width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px', marginTop: '5px', backgroundColor: isSigned ? '#f1f5f9' : 'yellow' }} placeholder="010-0000-0000" disabled={isSigned} />
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={{ fontSize: '12px', fontWeight: 'bold' }}>주민등록상 주소지</label>
          <input type="text" name="tenant_address" value={tenantInput.tenant_address} onChange={handleInputChange} style={{ width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '6px', marginTop: '5px', backgroundColor: isSigned ? '#f1f5f9' : 'yellow' }} placeholder="주민등록상 주소지를 입력하세요" disabled={isSigned} />
        </div>

        <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <label style={{ fontSize: '12px', fontWeight: 'bold', display: 'block', marginBottom: '10px' }}>전자 서명</label>
          {signatureImage ? (
            <img src={signatureImage} alt="임차인 수기서명" style={{ height: '50px', border: '1px solid #e2e8f0', backgroundColor: '#fff', cursor: isSigned ? 'default' : 'pointer' }} onClick={() => !isSigned && setShowSignPopup(true)} />
          ) : isSigned ? (
            <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#15803d' }}>서명 완료됨</span>
          ) : (
            <button type="button" onClick={() => setShowSignPopup(true)} style={{ width: '100%', padding: '12px', backgroundColor: 'yellow', border: '1px dashed #0284c7', color: '#0284c7', borderRadius: '6px', fontWeight: 'bold' }}>👉 서명 패드 열기</button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button onClick={() => setShowDesktopPreview(true)} style={{ padding: '14px', backgroundColor: '#f1f5f9', color: '#475569', borderRadius: '8px', fontWeight: 'bold', border: 'none' }}>📄 실물 계약서 원본 전체보기</button>
          {!isSigned && (
            <button onClick={handleSignSubmit} disabled={submitting} style={{ padding: '14px', backgroundColor: '#0284c7', color: '#fff', borderRadius: '8px', fontWeight: 'bold', border: 'none' }}>{submitting ? '처리 중...' : '📝 계약서 확정 및 제출하기'}</button>
          )}
        </div>
      </div>

      {/* 데스크탑 뷰 및 모바일 원본보기 (가로 스크롤 가능하도록 감싸기) */}
      <div className={`print-block ${showDesktopPreview ? 'block' : 'hidden md:block'}`} style={{ width: '100%', overflowX: 'auto', paddingBottom: '20px' }}>
        {showDesktopPreview && (
          <button onClick={() => setShowDesktopPreview(false)} className="no-print" style={{ marginBottom: '15px', padding: '10px 15px', backgroundColor: '#334155', color: '#fff', borderRadius: '6px', border: 'none', fontWeight: 'bold', display: 'block', width: '100%' }}>⬅ 모바일 입력 폼으로 돌아가기</button>
        )}
        {/* 실물 크기를 그대로 유지하도록 minWidth 설정 바인딩 */}
        <div className="print-container" style={{ maxWidth: '800px', minWidth: '800px', margin: '0 auto', backgroundColor: '#fff', color: '#000', padding: '30px 20px', borderRadius: '12px', boxShadow: '0 4px 15px rgba(0,0,0,0.06)', border: '1px solid #e2e8f0', boxSizing: 'border-box' }}>
        
        {/* 최상단 법적 고지 배너 */}
        <div className="no-print" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '18px', marginBottom: '25px', fontSize: '13px', color: '#166534', lineHeight: '1.65', textAlign: 'left' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
            <span style={{ fontSize: '15px' }}>⚖️</span>
            <strong style={{ color: '#15803d', fontSize: '14px' }}>주민등록번호 수집 법적 근거 및 개인정보 암호화 고지</strong>
          </div>
          <div style={{ color: '#166534', fontSize: '12.5px' }}>
            본 계약은 <strong>전자문서 및 전자거래기본법 제4조</strong> 및 <strong>전자서명법 제3조</strong>에 의거하여 종이 계약과 동일한 법적 효력을 가집니다. 임대차 계약서 작성 및 확정일자 신청, 국세청 신고 등 부동산 거래의 이행을 위해 <strong>부동산 거래신고 등에 관한 법률 및 공인중개사법</strong>에 의거하여 계약 당사자의 주민등록번호 전체 자리를 고지 및 필수 수집합니다. 
            <br /><br />
            입력하신 고유식별정보는 수집 즉시 최고 수준의 <strong>양방향 암호화 처리</strong>를 거쳐 데이터베이스에 안전하게 격리 보관되며, 계약 목적 외에 절대 열람되거나 활용되지 않습니다. 계약 기간 만료 및 법정 보존 의무 기간이 경과한 후에는 안전하게 영구 폐기되오니 임차인께서는 안심하고 작성하셔도 좋습니다.
          </div>
        </div>

        {isSigned && (
          <div className="no-print" style={{ backgroundColor: '#dcfce7', border: '1px solid #22c55e', color: '#15803d', padding: '15px', borderRadius: '8px', textAlign: 'center', fontWeight: 'bold', marginBottom: '25px', fontSize: '14px' }}>
            ✓ 전자 서명 합의 절차가 완료된 체결 문서입니다.
          </div>
        )}

        {/* 실물 종이 형태 서식 영역 */}
        <div style={{ border: '1px solid #000', padding: '25px 20px', position: 'relative' }}>
          {contractData.contract_serial && (
            <div style={{ position: 'absolute', top: '20px', right: '20px', fontSize: '11px', color: '#475569', fontFamily: 'monospace' }}>
              {contractData.contract_serial}
            </div>
          )}
          <h2 style={{ textAlign: 'center', fontSize: '22px', fontWeight: 'bold', margin: '0 0 5px 0', letterSpacing: '2px' }}>{contractData.main_title || '단기 임대차 계약서'}</h2>
          <p style={{ textAlign: 'center', fontSize: '11px', color: '#475569', margin: '0 0 25px 0' }}>{contractData.main_description}</p>

          <h4 style={{ fontSize: '12.5px', margin: '0 0 6px 0', fontWeight: 'bold' }}>{contractData.title_article_1 || '[제1조] 부동산의 표시'}</h4>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '15px', fontSize: '11.5px' }}>
            <tbody>
              <tr>
                <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', fontWeight: 'bold', width: '80px', textAlign: 'center' }}>{contractData.lbl_address || '주 소'}</td>
                <td colSpan={5} style={{ border: '1px solid #000', padding: '6px' }}>{contractData.address_main}</td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', fontWeight: 'bold', textAlign: 'center' }}>{contractData.lbl_rent_part || '임대부분'}</td>
                <td style={{ border: '1px solid #000', padding: '6px' }}>{contractData.rent_part}</td>
                <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', fontWeight: 'bold', width: '70px', textAlign: 'center' }}>{contractData.lbl_house_type || '주택유형'}</td>
                <td style={{ border: '1px solid #000', padding: '6px' }}>{contractData.house_type}</td>
                <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', fontWeight: 'bold', width: '50px', textAlign: 'center' }}>{contractData.lbl_area || '면 적'}</td>
                <td style={{ border: '1px solid #000', padding: '6px' }}>{contractData.area_size}</td>
              </tr>
            </tbody>
          </table>

          <h4 style={{ fontSize: '12.5px', margin: '15px 0 6px 0', fontWeight: 'bold' }}>{contractData.title_article_2 || '[제2조] 계약조건'}</h4>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '15px', fontSize: '11.5px' }}>
            <tbody>
              <tr>
                <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', fontWeight: 'bold', width: '80px', textAlign: 'center' }}>{contractData.lbl_period || '사용기간'}</td>
                <td colSpan={3} style={{ border: '1px solid #000', padding: '6px' }}>
                  {contractData.start_year}년 {contractData.start_month}월 {contractData.start_day}일 부터 ~ {contractData.end_year}년 {contractData.end_month}월 {contractData.end_day}일 까지
                </td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', fontWeight: 'bold', textAlign: 'center' }}>{contractData.lbl_deposit || '보증금'}</td>
                <td style={{ border: '1px solid #000', padding: '6px' }}>{contractData.deposit}</td>
                <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', fontWeight: 'bold', width: '80px', textAlign: 'center' }}>{contractData.lbl_premium || '관리비'}</td>
                <td style={{ border: '1px solid #000', padding: '6px' }}>{contractData.premium}</td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', fontWeight: 'bold', textAlign: 'center' }}>{contractData.lbl_price || '이용금액'}</td>
                <td style={{ border: '1px solid #000', padding: '6px', fontWeight: 'bold' }}>{contractData.total_amount}</td>
                <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', fontWeight: 'bold', textAlign: 'center' }}>{contractData.lbl_cleaning || '청소비'}</td>
                <td style={{ border: '1px solid #000', padding: '6px' }}>{contractData.cleaning_fee}</td>
              </tr>
            </tbody>
          </table>

          <h4 style={{ fontSize: '12.5px', margin: '15px 0 6px 0', fontWeight: 'bold' }}>{contractData.title_article_3 || '[제3조] 대금 지급방식'}</h4>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '15px', fontSize: '11.5px' }}>
            <tbody>
              <tr>
                <td style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#f8fafc', fontWeight: 'bold', width: '80px', textAlign: 'center' }}>{contractData.lbl_total || '총액'}</td>
                <td style={{ border: '1px solid #000', padding: '6px' }}>
                  {contractData.pay_amount} ({contractData.pay_year}년 {contractData.pay_month}월 {contractData.pay_day}일 {contractData.lbl_pay_status})
                </td>
              </tr>
            </tbody>
          </table>

          <h4 style={{ fontSize: '12.5px', margin: '15px 0 4px 0', fontWeight: 'bold' }}>{contractData.title_article_4}</h4>
          <div style={{ fontSize: '11px', whiteSpace: 'pre-wrap', lineHeight: '1.5', padding: '8px', border: '1px solid #e2e8f0', marginBottom: '10px' }}>{contractData.article_4}</div>

          <h4 style={{ fontSize: '12.5px', margin: '15px 0 4px 0', fontWeight: 'bold' }}>{contractData.title_article_5}</h4>
          <div style={{ fontSize: '11px', whiteSpace: 'pre-wrap', lineHeight: '1.5', padding: '8px', border: '1px solid #e2e8f0', marginBottom: '10px' }}>{contractData.article_5}</div>

          <h4 style={{ fontSize: '12.5px', margin: '15px 0 4px 0', fontWeight: 'bold' }}>{contractData.title_article_6 || '[제6조] 특약사항'}</h4>
          <div style={{ fontSize: '11px', whiteSpace: 'pre-wrap', lineHeight: '1.5', padding: '8px', border: '1px solid #e2e8f0', marginBottom: '20px' }}>{contractData.special_terms}</div>

          <div style={{ textAlign: 'center', fontSize: '12.5px', fontWeight: 'bold', margin: '20px 0 15px' }}>
            {contractData.contract_year}년 {contractData.contract_month}월 {contractData.contract_day}일
          </div>

          {/* 명세 연동 테이블 */}
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
            <tbody>
              <tr>
                <td rowSpan={2} style={{ border: '1px solid #000', backgroundColor: '#f8fafc', fontWeight: 'bold', width: '35px', textAlign: 'center' }}>{contractData.lbl_host_title || '임대인'}</td>
                <td style={{ border: '1px solid #000', padding: '5px', backgroundColor: '#f8fafc', width: '65px', textAlign: 'center' }}>{contractData.lbl_host_addr || '주 소'}</td>
                <td style={{ border: '1px solid #000', padding: '5px' }}>{contractData.host_address}</td>
                <td style={{ border: '1px solid #000', padding: '5px', backgroundColor: '#f8fafc', width: '60px', textAlign: 'center' }}>{contractData.lbl_host_name || '상호/이름'}</td>
                <td style={{ border: '1px solid #000', padding: '5px', fontWeight: 'bold' }}>{contractData.host_name} (인)</td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #000', padding: '5px', backgroundColor: '#f8fafc', textAlign: 'center' }}>{contractData.lbl_host_biz || '등록번호'}</td>
                <td style={{ border: '1px solid #000', padding: '5px' }}>{contractData.host_business_num}</td>
                <td style={{ border: '1px solid #000', padding: '5px', backgroundColor: '#f8fafc', textAlign: 'center' }}>{contractData.lbl_host_phone || '연락처'}</td>
                <td style={{ border: '1px solid #000', padding: '5px' }}>{contractData.host_phone}</td>
              </tr>

              {/* 임차인 입력 영역 */}
              <tr>
                <td rowSpan={2} style={{ border: '1px solid #000', backgroundColor: '#f8fafc', fontWeight: 'bold', textAlign: 'center' }}>{contractData.lbl_tenant_title || '임차인'}</td>
                <td style={{ border: '1px solid #000', padding: '4px', backgroundColor: '#f8fafc', textAlign: 'center' }}>{contractData.lbl_tenant_addr || '주 소'}</td>
                <td style={{ border: '1px solid #000', padding: '2px' }}>
                  {isSigned ? (
                    <span style={{ paddingLeft: '6px' }}>{tenantInput.tenant_address}</span>
                  ) : (
                    <input 
                      type="text" 
                      name="tenant_address" 
                      value={tenantInput.tenant_address} 
                      onChange={handleInputChange} 
                      placeholder="주민등록상 주소지를 입력하세요." 
                      style={{ width: '98%', border: 'none', padding: '5px', fontSize: '11px', outline: 'none', backgroundColor: 'yellow' }} 
                      required 
                    />
                  )}
                </td>
                <td style={{ border: '1px solid #000', padding: '4px', backgroundColor: '#f8fafc', textAlign: 'center' }}>{contractData.lbl_tenant_name || '성 명'}</td>
                <td style={{ border: '1px solid #000', padding: '2px' }}>
                  {isSigned ? (
                    <span style={{ paddingLeft: '6px', fontWeight: 'bold' }}>{tenantInput.tenant_name}</span>
                  ) : (
                    <input 
                      type="text" 
                      name="tenant_name" 
                      value={tenantInput.tenant_name} 
                      onChange={handleInputChange} 
                      placeholder="성명" 
                      style={{ width: '95%', border: 'none', padding: '5px', fontSize: '11px', fontWeight: 'bold', outline: 'none', backgroundColor: 'yellow' }} 
                      required 
                    />
                  )}
                </td>
              </tr>
              <tr>
                <td style={{ border: '1px solid #000', padding: '4px', backgroundColor: '#f8fafc', textAlign: 'center' }}>{contractData.lbl_tenant_birth || '주민번호'}</td>
                <td style={{ border: '1px solid #000', padding: '2px' }}>
                  {isSigned ? (
                    <span style={{ paddingLeft: '6px', fontFamily: 'monospace' }}>
                      {tenantInput.tenant_birthday.length === 13 ? tenantInput.tenant_birthday.substring(0, 6) + '-' + tenantInput.tenant_birthday.substring(6) : tenantInput.tenant_birthday}
                    </span>
                  ) : (
                    <input 
                      type="text" 
                      value={getDisplayBirthday(tenantInput.tenant_birthday)} 
                      onChange={handleBirthdayChange} 
                      placeholder="주민번호 13자리 (앞6+뒤7) 모두 입력" 
                      style={{ width: '95%', border: 'none', padding: '5px', fontSize: '11px', fontFamily: 'monospace', letterSpacing: '1px', outline: 'none', backgroundColor: 'yellow', fontWeight: 'bold' }} 
                      required 
                    />
                  )}
                </td>
                <td style={{ border: '1px solid #000', padding: '4px', backgroundColor: '#f8fafc', textAlign: 'center' }}>{contractData.lbl_tenant_phone || '연락처'}</td>
                <td style={{ border: '1px solid #000', padding: '2px' }}>
                  {isSigned ? (
                    <span style={{ paddingLeft: '6px' }}>{tenantInput.tenant_phone}</span>
                  ) : (
                    <input 
                      type="text" 
                      name="tenant_phone" 
                      value={tenantInput.tenant_phone} 
                      onChange={handleInputChange} 
                      placeholder="010-0000-0000" 
                      style={{ width: '95%', border: 'none', padding: '5px', fontSize: '11px', outline: 'none', backgroundColor: 'yellow' }} 
                      required 
                    />
                  )}
                </td>
              </tr>

              {/* ✍️ 친필 서명 패널 */}
              <tr>
                <td style={{ border: '1px solid #000', backgroundColor: '#f8fafc', fontWeight: 'bold', textAlign: 'center', padding: '12px 0' }}>서명</td>
                <td colSpan={4} style={{ border: '1px solid #000', padding: '6px', backgroundColor: '#fff' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                    <span style={{ fontSize: '11px', color: '#475569' }}>전자서명 날인:</span>
                    {signatureImage ? (
                      <img src={signatureImage} alt="임차인 수기서명" style={{ height: '45px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc', cursor: isSigned ? 'default' : 'pointer' }} onClick={() => !isSigned && setShowSignPopup(true)} />
                    ) : isSigned ? (
                      <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#15803d' }}>서명 완료됨</span>
                    ) : (
                      <button type="button" onClick={() => setShowSignPopup(true)} style={{ backgroundColor: 'yellow', border: '1px dashed #0284c7', color: '#0284c7', padding: '6px 14px', borderRadius: '4px', fontSize: '11.5px', fontWeight: 'bold', cursor: 'pointer' }}>
                        👉 여기를 클릭하여 팝업 서명패드 열기
                      </button>
                    )}
                    {!isSigned && signatureImage && (
                      <button type="button" onClick={() => setShowSignPopup(true)} style={{ fontSize: '10.5px', color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>서명 재작성</button>
                    )}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 최종 전송 완료 버튼 */}
        {!isSigned && (
          <div style={{ marginTop: '20px' }} className="no-print hidden md:block">
            <button type="button" onClick={handleSignSubmit} disabled={submitting} style={{ width: '100%', backgroundColor: '#0284c7', color: '#fff', padding: '16px', border: 'none', borderRadius: '8px', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 6px rgba(2, 132, 199, 0.2)' }}>
              {submitting ? '🔒 계약 정보 체결 처리 중...' : '📝 위 실물 계약서 내용대로 최종 서명 완료하기'}
            </button>
          </div>
        )}

      </div>
      </div>

      {/* ===================== ✍️ 레이어 팝업 전자서명 모달 창 ===================== */}
      {showSignPopup && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', zIndex: 5000 }} className="no-print">
          <div style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', backgroundColor: '#fff', padding: '20px', borderRadius: '12px', width: '90%', maxWidth: '420px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', zIndex: 5001 }}>
            <h3 style={{ margin: '0 0 5px 0', fontSize: '14px', fontWeight: 'bold', color: '#1e293b', textAlign: 'center' }}>✍️ 모도 친필 수기 서명 패드</h3>
            <p style={{ textAlign: 'center', fontSize: '11px', color: '#64748b', margin: '0 0 15px 0' }}>네모 박스 안에 직접 손가락이나 마우스로 사인을 그려주세요.</p>
            
            <div style={{ border: '2px solid #cbd5e1', borderRadius: '6px', overflow: 'hidden', backgroundColor: '#f8fafc' }}>
              <canvas 
                ref={canvasRef}
                width={380}
                height={200}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                style={{ display: 'block', cursor: 'crosshair', touchAction: 'none' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '15px' }}>
              <button type="button" onClick={clearCanvas} style={{ flex: 1, backgroundColor: '#f1f5f9', color: '#334155', border: 'none', padding: '10px', borderRadius: '6px', fontSize: '12.5px', fontWeight: 'bold', cursor: 'pointer' }}>다시 그리기</button>
              <button type="button" onClick={saveSignatureFromPopup} style={{ flex: 2, backgroundColor: '#0284c7', color: '#fff', border: 'none', padding: '10px', borderRadius: '6px', fontSize: '12.5px', fontWeight: 'bold', cursor: 'pointer' }}>서명 적용하기</button>
            </div>
            <button type="button" onClick={() => setShowSignPopup(false)} style={{ display: 'block', width: '100%', marginTop: '10px', background: 'none', border: 'none', color: '#94a3b8', fontSize: '11.5px', cursor: 'pointer', textDecoration: 'underline' }}>창 닫기</button>
          </div>
        </div>
      )}

      {/* 하단 버전 표시 */}
      <div className="no-print" style={{ textAlign: 'center', padding: '15px', color: '#94a3b8', fontSize: '11px', fontWeight: 'bold' }}>
        ver.260622_007
      </div>

      {/* 출력 인쇄 스타일 바인딩 및 Next.js N 개발 뱃지 강제 숨김 처리 */}
      <style jsx global>{`
        @media print {
          @page { margin: 8mm; }
          .no-print { display: none !important; }
          .print-block { display: block !important; }
          .print-container { border: none !important; padding: 0 !important; margin: 0 !important; box-shadow: none !important; min-width: 100% !important; }
          body { backgroundColor: #fff !important; padding: 0 !important; }
          div { box-shadow: none !important; }
          table { page-break-inside: avoid; break-inside: avoid; margin-bottom: 8px !important; }
          tr { page-break-inside: avoid; break-inside: avoid; }
          td { padding: 4px !important; }
          /* 여백을 줄여서 1페이지 안에 모두 들어가도록 강력 조정 */
          h2 { margin-bottom: 2px !important; }
          h4 { margin-top: 8px !important; margin-bottom: 2px !important; }
          p { margin-bottom: 10px !important; }
          .print-container > div { padding: 10px !important; }
        }
        /* 🚫 왼쪽 하단 Next.js 개발 표시기 배너 완벽 숨김 */
        next-route-announcer, 
        #nextjs-dev-indicator, 
        [id^="__next-deferred-"], 
        div[style*="position: fixed"][style*="bottom: 0px"][style*="left: 0px"],
        div[style*="position:fixed"][style*="bottom:0"][style*="left:0"] { 
          display: none !important; 
          visibility: hidden !important; 
          opacity: 0 !important;
          pointer-events: none !important;
        }
      `}</style>

    </div>
  );
}// trigger build 
