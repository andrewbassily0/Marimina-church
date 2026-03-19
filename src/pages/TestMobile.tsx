import React from 'react';

const TestMobile: React.FC = () => {
  return (
    <div style={{ padding: '8px', direction: 'rtl' }}>
      <h1 style={{ fontSize: '20px', marginBottom: '8px', textAlign: 'center' }}>
        اختبار الموبايل
      </h1>
      
      {/* جدول بسيط بحدود */}
      <div style={{ overflowX: 'auto', border: '1px solid #ccc', borderRadius: '8px' }}>
        <table style={{ minWidth: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr style={{ backgroundColor: '#e2e8f0' }}>
              <th style={{ border: '1px solid #aaa', padding: '4px' }}>ID</th>
              <th style={{ border: '1px solid #aaa', padding: '4px' }}>الاسم</th>
              <th style={{ border: '1px solid #aaa', padding: '4px' }}>الدور</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ border: '1px solid #aaa', padding: '4px' }}>1001</td>
              <td style={{ border: '1px solid #aaa', padding: '4px', whiteSpace: 'nowrap' }}>جورج اسحاق - طويل جداً للاختبار</td>
              <td style={{ border: '1px solid #aaa', padding: '4px' }}>أمين الخدمة</td>
            </tr>
            <tr>
              <td style={{ border: '1px solid #aaa', padding: '4px' }}>2001</td>
              <td style={{ border: '1px solid #aaa', padding: '4px', whiteSpace: 'nowrap' }}>بنا جورج</td>
              <td style={{ border: '1px solid #aaa', padding: '4px' }}>خادم</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p style={{ textAlign: 'center', marginTop: '16px', fontSize: '10px', color: '#666' }}>
        اسحب لليسار لمشاهدة الجدول كاملاً
      </p>
    </div>
  );
};

export default TestMobile;
