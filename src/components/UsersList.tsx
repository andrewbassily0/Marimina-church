import React from 'react';
import { useAppContext } from '../store/AppContext';

export const UsersList: React.FC = React.memo(() => {
  const { language, users } = useAppContext();
  
  return (
    <div className="p-2" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <h1 className="text-lg font-bold mb-2 text-center">
        {language === 'ar' ? 'قائمة المستخدمين' : 'Users List'}
      </h1>
      
      {/* الجدول مع تمرير أفقي */}
      <div className="w-full overflow-x-auto scrollbar-thin pb-4 cursor-grab active:cursor-grabbing border border-slate-300 rounded-lg shadow-sm">
        <table className="min-w-[600px] text-sm border-collapse">
          <thead>
            <tr className="bg-slate-200">
              <th className="border border-slate-300 p-3 text-right whitespace-nowrap">ID</th>
              <th className="border border-slate-300 p-3 text-right whitespace-nowrap">الاسم</th>
              <th className="border border-slate-300 p-3 text-right whitespace-nowrap">الدور</th>
              <th className="border border-slate-300 p-3 text-right whitespace-nowrap">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="hover:bg-slate-50">
                <td className="border border-slate-300 p-3 text-center font-mono whitespace-nowrap">{user.id}</td>
                <td className="border border-slate-300 p-3 whitespace-nowrap font-medium">{user.name}</td>
                <td className="border border-slate-300 p-3 whitespace-nowrap">{user.role}</td>
                <td className="border border-slate-300 p-3 text-center whitespace-nowrap">
                  <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-800">
                    نشط
                  </span>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={4} className="p-4 text-center text-slate-500 italic">
                  {language === 'ar' ? 'لا يوجد مستخدمين حالياً' : 'No users found'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      
      <p className="text-center text-xs mt-4 text-slate-500">
        {language === 'ar' ? 'اسحب لليسار لمشاهدة باقي الجدول' : 'Swipe left to see more'}
      </p>
    </div>
  );
});
