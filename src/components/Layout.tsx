// @ts-nocheck
import React, { useState, useRef, useLayoutEffect, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAppContext } from '../store/AppContext';
import { useNotifications } from './NotificationProvider';
import { User, HelpCircle, X, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Header } from './Header';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, language, t, performance, updatePerformance, sendSupportMessage, getStudentBalance } = useAppContext();
  const { addNotification } = useNotifications();
  const [showProfile, setShowProfile] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [showPerformance, setShowPerformance] = useState(false);
  
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const location = useLocation();

  // Header Scroll Logic
  const [headerHeight, setHeaderHeight] = useState(0);
  const mainRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const lastScrollY = useRef(0);

  useLayoutEffect(() => {
    const updateHeaderHeight = () => {
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight);
      }
    };

    // Initial measure
    updateHeaderHeight();

    // Observe resize (for responsive changes)
    const observer = new ResizeObserver(updateHeaderHeight);
    if (headerRef.current) {
      observer.observe(headerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  // Scroll to top on route change and initial load
  useLayoutEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
    if (mainRef.current) {
      mainRef.current.scrollTo(0, 0);
    }
  }, [location.pathname]);

  const handleSendSupport = async () => {
    if (!supportSubject.trim() || !supportMessage.trim()) {
      addNotification({
        title: language === 'ar' ? 'خطأ' : 'Error',
        message: language === 'ar' ? 'يرجى ملء جميع الحقول' : 'Please fill all fields',
        type: 'error',
        role: currentUser?.role || 'student'
      });
      return;
    }

    await sendSupportMessage(supportSubject, supportMessage);
    
    addNotification({
      title: language === 'ar' ? 'تم الإرسال' : 'Sent',
      message: language === 'ar' ? 'تم إرسال رسالتك بنجاح' : 'Your message has been sent successfully',
      type: 'success',
      role: currentUser?.role || 'student'
    });
    
    setSupportSubject('');
    setSupportMessage('');
    setShowSupport(false);
  };

  return (
    <div 
      className={`min-h-[100dvh] w-full bg-[#0b0f1a] font-sans flex flex-col overflow-x-hidden ${performance.reduceAnimations ? 'reduce-animations' : ''} ${performance.lowPowerMode ? 'low-power-mode' : ''}`} 
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      <Header 
        headerRef={headerRef}
        setShowProfile={setShowProfile}
        setShowSupport={setShowSupport}
      />
      
      <main 
        ref={mainRef as any}
        className="w-full max-w-[1400px] mx-auto px-2 sm:px-6 py-0 flex-grow min-h-[100dvh] flex flex-col items-center relative pb-[calc(env(safe-area-inset-bottom)+1rem)]"
      >
        {/* Spacer to prevent header from covering content at the top */}
        <div 
          style={{ 
            height: headerHeight > 0 ? headerHeight : 80, 
            minHeight: headerHeight > 0 ? headerHeight : 80,
            flexShrink: 0 
          }} 
          aria-hidden="true"
        />
        <div className="flex-grow pt-2 sm:pt-4 w-full">
            {children}
        </div>
        
        <footer className="footer-verse-container">
            <div className="max-w-2xl mx-auto">
                <p className="sharp-verse">
                    «أَلْقِ عَلَى الرَّبِّ هَمَّكَ فَهُوَ يَعُولُكَ. لاَ يَدَعُ الصِّدِّيقَ يَتَزَعْزَعُ إِلَى الأَبَدِ»
                </p>
                <p className="sharp-verse-ref">
                    — مزمور 55:22
                </p>
            </div>
        </footer>
      </main>


      {/* Profile Modal */}
      <AnimatePresence>
        {showProfile && currentUser && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="w-[90%] max-w-[420px] mx-auto p-6 sm:p-10 rounded-[2rem] border border-white/10 bg-white/[0.03] backdrop-blur-xl shadow-2xl relative max-h-[90vh] overflow-y-auto custom-scrollbar"
            >
              <button 
                onClick={() => setShowProfile(false)} 
                className="absolute top-4 sm:top-6 ltr:right-4 sm:ltr:right-6 rtl:left-4 sm:rtl:left-6 text-white/50 hover:text-white transition-colors z-10"
              >
                <X size={20} />
              </button>
              
              <div className="text-center mb-6 sm:mb-8">
                <div className="w-12 h-12 sm:w-16 sm:h-16 mx-auto bg-white/5 rounded-full flex items-center justify-center mb-3 sm:mb-4 border border-white/10">
                  <User size={24} className="text-white sm:w-[32px] sm:h-[32px]" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  {language === 'ar' ? 'الملف الشخصي' : 'Profile'}
                </h3>
              </div>

              <div className="space-y-3 sm:space-y-4">
                <div className="space-y-1">
                  <p className="text-[9px] sm:text-[10px] uppercase tracking-widest text-white/40 font-bold">{t('name')}</p>
                  <p className="text-base sm:text-lg font-medium text-white whitespace-nowrap">{(currentUser?.name || '').split(' - ')[0]}</p>
                </div>
                
                {currentUser.grade && currentUser.role === 'student' && (
                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    <div className="space-y-1">
                      <p className="text-[9px] sm:text-[10px] uppercase tracking-widest text-white/40 font-bold">المرحلة</p>
                      <p className="text-base sm:text-lg font-medium text-white whitespace-nowrap">ثانوي</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[9px] sm:text-[10px] uppercase tracking-widest text-white/40 font-bold">السنة</p>
                      <p className="text-base sm:text-lg font-medium text-white">
                        {currentUser.grade == 1 ? 'الأول الثانوي' : 
                         currentUser.grade == 2 ? 'الثاني الثانوي' : 
                         currentUser.grade == 3 ? 'الثالث الثانوي' : ''}
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <p className="text-[9px] sm:text-[10px] uppercase tracking-widest text-white/40 font-bold">{t('id')}</p>
                  <p className="text-base sm:text-lg font-medium text-white font-mono">{currentUser.id}</p>
                </div>
                
                <div className="space-y-1">
                  <p className="text-[9px] sm:text-[10px] uppercase tracking-widest text-white/40 font-bold">{t('role')}</p>
                  <p className="text-base sm:text-lg font-medium text-white">{t(currentUser.role as any)}</p>
                </div>
                
                {currentUser.role === 'student' && (
                  <div className="p-3 sm:p-4 bg-white/5 rounded-2xl border border-white/10 mt-1 sm:mt-2">
                    <p className="text-[9px] sm:text-[10px] uppercase tracking-widest text-white/40 font-bold mb-1">الرصيد الحالي</p>
                    <p className="text-xl sm:text-2xl font-black text-white">{getStudentBalance(currentUser.id)} 🎫</p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Support Modal */}
      <AnimatePresence>
        {showSupport && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-[90%] max-w-[420px] mx-auto p-6 sm:p-10 rounded-[2rem] border border-white/10 bg-white/[0.03] backdrop-blur-xl shadow-2xl relative max-h-[90vh] overflow-y-auto custom-scrollbar"
            >
              <button onClick={() => setShowSupport(false)} className="absolute top-4 sm:top-6 ltr:right-4 sm:ltr:right-6 rtl:left-4 sm:rtl:left-6 text-white/50 hover:text-white transition-colors z-10">
                <X size={20} />
              </button>
              
              <div className="text-center mb-6 sm:mb-8">
                <div className="w-12 h-12 sm:w-16 sm:h-16 mx-auto bg-white/5 rounded-full flex items-center justify-center mb-3 sm:mb-4 border border-white/10">
                  <HelpCircle size={24} className="text-white sm:w-[32px] sm:h-[32px]" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">{t('supportTitle')}</h3>
                <p className="text-xs sm:text-sm text-white/50 font-medium mt-1">{t('supportDesc')}</p>
              </div>

              <div className="space-y-3 sm:space-y-4">
                <div>
                  <label className="block text-[10px] sm:text-xs font-medium text-white mb-1.5 sm:mb-2">{language === 'ar' ? 'الموضوع' : 'Subject'}</label>
                  <input 
                    type="text" 
                    value={supportSubject}
                    onChange={(e) => setSupportSubject(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 sm:py-3 text-white placeholder:text-white/30 focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all text-sm font-medium min-h-[44px]"
                    placeholder={language === 'ar' ? 'اكتب عنوان الرسالة' : 'Enter subject'}
                  />
                </div>
                <div>
                  <label className="block text-[10px] sm:text-xs font-medium text-white mb-1.5 sm:mb-2">{language === 'ar' ? 'الرسالة' : 'Message'}</label>
                  <textarea 
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 sm:py-3 text-white placeholder:text-white/30 focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all h-24 sm:h-32 resize-none text-sm font-medium"
                    placeholder={language === 'ar' ? 'اكتب تفاصيل المشكلة أو الاقتراح...' : 'Describe your issue or suggestion...'}
                  />
                </div>
                <button
                  onClick={handleSendSupport}
                  className="w-full bg-white hover:bg-white/90 text-[#0b0f1a] font-bold py-3 sm:py-4 rounded-xl transition-all shadow-lg text-base sm:text-lg mt-1 sm:mt-2 touch-manipulation"
                >
                  {language === 'ar' ? 'إرسال' : 'Send'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Performance Settings Modal */}
      <AnimatePresence>
        {showPerformance && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl p-5 sm:p-6 w-[90%] max-w-sm mx-auto shadow-2xl relative border border-orange-200/50 dark:border-white/10 max-h-[90vh] overflow-y-auto custom-scrollbar"
            >
              <button onClick={() => setShowPerformance(false)} className="absolute top-4 ltr:right-4 rtl:left-4 text-orange-400 hover:text-orange-600 dark:text-slate-400 dark:hover:text-white z-10">
                <X size={20} />
              </button>
              <div className="text-center mb-5 sm:mb-6">
                <div className="w-12 h-12 sm:w-16 sm:h-16 mx-auto bg-orange-100/50 dark:bg-[#242526]/50 rounded-full flex items-center justify-center mb-3 sm:mb-4 border border-orange-200/50 dark:border-white/10">
                  <Zap size={24} className="text-orange-600 dark:text-white sm:w-[32px] sm:h-[32px]" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-orange-800 dark:text-white mb-1.5 sm:mb-2">{t('performanceSettings')}</h3>
                <p className="text-xs sm:text-sm text-orange-600 dark:text-slate-400 font-medium">{t('performanceDesc')}</p>
              </div>
              
              <div className="space-y-3 sm:space-y-4">
                <div className="flex items-center justify-between p-2.5 sm:p-3 bg-white/5 rounded-xl border border-white/10">
                  <span className="text-xs sm:text-sm font-bold text-white">{t('fpsLimit')}</span>
                  <div className="flex gap-1.5 sm:gap-2">
                    {[30, 60].map(fps => (
                      <button
                        key={fps}
                        onClick={() => updatePerformance({ fpsLimit: fps as any })}
                        className={`px-2.5 sm:px-3 py-1 rounded-lg text-[10px] sm:text-xs font-black transition-all ${
                          performance.fpsLimit === fps 
                            ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/30' 
                            : 'bg-white/5 text-slate-400 hover:bg-white/10'
                        }`}
                      >
                        {fps}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => updatePerformance({ reduceAnimations: !performance.reduceAnimations })}
                  className="w-full flex items-center justify-between p-2.5 sm:p-3 bg-white/5 rounded-xl border border-white/10 hover:bg-white/10 transition-all"
                >
                  <span className="text-xs sm:text-sm font-bold text-white">{t('reduceAnimations')}</span>
                  <div className={`w-8 h-4 sm:w-10 sm:h-5 rounded-full relative transition-all ${performance.reduceAnimations ? 'bg-orange-500' : 'bg-slate-700'}`}>
                    <div className={`absolute top-0.5 sm:top-1 w-3 h-3 bg-white rounded-full transition-all ${performance.reduceAnimations ? 'right-0.5 sm:right-1' : 'left-0.5 sm:left-1'}`} />
                  </div>
                </button>

                <button
                  onClick={() => updatePerformance({ lowPowerMode: !performance.lowPowerMode })}
                  className="w-full flex items-center justify-between p-2.5 sm:p-3 bg-white/5 rounded-xl border border-white/10 hover:bg-white/10 transition-all"
                >
                  <span className="text-xs sm:text-sm font-bold text-white">{t('lowPowerMode')}</span>
                  <div className={`w-8 h-4 sm:w-10 sm:h-5 rounded-full relative transition-all ${performance.lowPowerMode ? 'bg-orange-500' : 'bg-slate-700'}`}>
                    <div className={`absolute top-0.5 sm:top-1 w-3 h-3 bg-white rounded-full transition-all ${performance.lowPowerMode ? 'right-0.5 sm:right-1' : 'left-0.5 sm:left-1'}`} />
                  </div>
                </button>
              </div>

              <button
                onClick={() => setShowPerformance(false)}
                className="w-full mt-5 sm:mt-6 glass-button py-2.5 sm:py-3 text-base sm:text-lg touch-manipulation"
              >
                {t('close')}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
