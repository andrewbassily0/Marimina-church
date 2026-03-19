// src/components/header/Header.tsx
// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import { useAppContext } from '../store/AppContext';
import { LogOut, User, Globe, Settings, HelpCircle, Bell, Wifi, RefreshCw, SignalHigh } from 'lucide-react';
import { motion, AnimatePresence, useAnimation } from 'framer-motion';

// ========== هوك مبسط وحساس لأقصى درجة ==========
const useScrollDirection = () => {
  const [direction, setDirection] = useState<'up' | 'down' | null>(null);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      
      // لو في أول الصفحة خالص، دايمًا اظهر الهيدر
      if (currentScrollY < 10) {
        setDirection('up');
        lastScrollY.current = currentScrollY;
        return;
      }

      // لو الفرق بسيط (أقل من 5 بكسل) متبدلش الاتجاه عشان ميبقاش في رعشة
      if (Math.abs(currentScrollY - lastScrollY.current) < 5) {
        return;
      }

      if (currentScrollY > lastScrollY.current) {
        setDirection('down');
      } else {
        setDirection('up');
      }
      
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return direction;
};

// ========== مؤشر حالة الشبكة ==========
export const NetworkStatusIndicator: React.FC = () => {
  const { networkStatus, pendingSyncCount } = useAppContext();
  
  const getStatusConfig = () => {
    switch (networkStatus) {
      case 'online':
        return {
          bgColor: 'bg-[#064e3b]',
          textColor: 'text-emerald-400'
        };
      case 'weak':
        return {
          bgColor: 'bg-yellow-900',
          textColor: 'text-yellow-400'
        };
      case 'offline':
        return {
          bgColor: 'bg-red-900',
          textColor: 'text-red-400'
        };
      default:
        return null;
    }
  };

  const config = getStatusConfig();
  if (!config) return null;

  return (
    <div className="flex flex-col items-center pointer-events-auto antialiased">
      <div className={`flex items-center justify-center px-1.5 sm:px-3 py-0.5 sm:py-1 rounded-full shadow-sm ${config.bgColor} ${config.textColor}`} title={networkStatus}>
        <div className="flex items-center gap-1 sm:gap-2 text-white">
          <SignalHigh className={`w-3 h-3 sm:w-4 sm:h-4 ${networkStatus === 'weak' ? 'animate-pulse' : ''}`} strokeWidth={2.5} />
          <Wifi className={`w-3 h-3 sm:w-4 sm:h-4 ${networkStatus === 'weak' ? 'animate-pulse' : ''}`} strokeWidth={2.5} />
        </div>
      </div>
      
      <AnimatePresence>
        {pendingSyncCount > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="mt-0.5 flex items-center gap-1 text-[8px] font-black text-orange-400 absolute -bottom-4"
          >
            <RefreshCw size={8} className="animate-spin" />
            {pendingSyncCount}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ========== واجهة الخصائص ==========
interface HeaderProps {
  headerRef?: React.RefObject<HTMLElement | null>;
  setShowProfile: (v: boolean) => void;
  setShowSupport: (v: boolean) => void;
}

// ========== مكون الهيدر الرئيسي ==========
export const Header: React.FC<HeaderProps> = ({
  headerRef,
  setShowProfile,
  setShowSupport
}) => {
  const { currentUser, logout, language, toggleLanguage, t, notifications, markNotificationAsRead, markAllNotificationsAsRead } = useAppContext();
  const [showSettings, setShowSettings] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // حركة الهيدر بناءً على اتجاه التمرير
  const scrollDirection = useScrollDirection();
  const controls = useAnimation();

  useEffect(() => {
    if (scrollDirection === 'down') {
      controls.start({ 
        y: '-100%',
        transition: { duration: 0.3, ease: 'easeInOut' }
      });
    } else if (scrollDirection === 'up') {
      controls.start({ 
        y: 0,
        transition: { duration: 0.3, ease: 'easeInOut' }
      });
    }
  }, [scrollDirection, controls]);

  // الإشعارات الخاصة بالمستخدم الحالي
  const userNotifications = currentUser 
    ? notifications.filter(n => n.userId === currentUser.id || n.userId === 'all' || n.userId === currentUser.role)
    : [];
  
  const unreadCount = userNotifications.filter(n => !n.read).length;

  const handleNotificationClick = (id: string, link?: string) => {
    markNotificationAsRead(id);
    if (link) {
      setShowNotifications(false);
    }
  };

  const formatTimeAgo = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return language === 'ar' ? 'الآن' : 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return language === 'ar' ? `منذ ${minutes} دقيقة` : `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return language === 'ar' ? `منذ ${hours} ساعة` : `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return language === 'ar' ? `منذ ${days} يوم` : `${days}d ago`;
  };

  return (
    <motion.header
      ref={headerRef as any}
      initial={{ y: 0 }}
      animate={controls}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="fixed top-0 left-0 right-0 z-[100] pt-0 px-2 sm:px-4 antialiased pointer-events-none"
      style={{ willChange: 'transform' }}
    >
      {/* المحتوى الرئيسي للهيدر */}
      <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between relative px-3 sm:px-4 py-2 sm:py-1 mx-auto max-w-6xl gap-2 sm:gap-2 bg-slate-900/95 backdrop-blur-sm rounded-2xl border border-white/10 shadow-sm pointer-events-auto sm:h-14">

        {/* الصف الأول على الموبايل: الشعار + اسم الكنيسة */}
        <div className="flex flex-row items-center justify-center gap-2 sm:hidden w-full">
          <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-orange-500 shadow-lg shrink-0">
            <img
              src="https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/StMina.jpg/120px-StMina.jpg"
              alt="St. Mina Logo"
              className="w-full h-full object-cover object-[50%_15%]"
              loading="eager"
              decoding="sync"
              onError={(e: any) => {
                e.currentTarget.src = 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/StMina.jpg/500px-StMina.jpg';
              }}
            />
          </div>
          <div className="flex flex-col items-center min-w-0">
            <h1 className="text-white text-[13px] leading-snug font-bold text-center">
              كنيسة الشهيد العظيم مارمينا العجايبي بطنطا
            </h1>
            <h2 className="text-white/60 text-[9px] font-medium uppercase tracking-tight text-center">
              ST. MINA CHURCH - TANTA
            </h2>
          </div>
        </div>

        {/* الصف الثاني على الموبايل / الأزرار */}
        <div className="flex flex-row items-center justify-center gap-2.5 sm:gap-1.5 shrink-0 z-10 w-full sm:w-auto">
          <NetworkStatusIndicator />
          
          {currentUser && ['admin', 'servant', 'student', 'canteen'].includes(currentUser.role) && (
            <div className="relative shrink-0">
              <button
                onClick={(e) => { e.stopPropagation(); setShowNotifications(!showNotifications); setShowSettings(false); }}
                className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center transition-colors relative touch-manipulation shadow-sm shrink-0 pointer-events-auto"
              >
                <Bell size={18} className="text-white sm:w-[22px] sm:h-[22px]" />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 bg-orange-500 rounded-full"></span>
                )}
              </button>
              
              {/* قائمة الإشعارات */}
              <AnimatePresence>
                {showNotifications && (
                  <>
                    <div className="fixed inset-0 z-[998]" onClick={() => setShowNotifications(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className={`fixed left-[4vw] right-[4vw] sm:absolute sm:left-auto sm:right-auto sm:w-[400px] max-w-[400px] rounded-2xl border border-white/20 overflow-hidden z-[999] sm:top-full sm:mt-2 ${language === 'ar' ? 'sm:left-0 sm:right-auto' : 'sm:right-0 sm:left-auto'}`}
                      style={{
                        top: window.innerWidth < 640 ? '120px' : undefined,
                        backgroundColor: 'rgba(30, 41, 59, 0.98)',
                        backdropFilter: 'blur(8px)',
                        WebkitBackdropFilter: 'blur(8px)',
                        boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
                        maxHeight: 'min(450px, 80vh)',
                        transformOrigin: 'top center'
                      }}
                    >
                      <div className="p-3 sm:p-4 flex flex-col gap-2 sm:gap-3 h-full">
                        <div className="flex items-center justify-between">
                          <h3 className="text-base sm:text-lg font-black text-white">
                            {language === 'ar' ? 'الإشعارات' : 'Notifications'}
                          </h3>
                          {unreadCount > 0 && (
                            <button 
                              onClick={() => markAllNotificationsAsRead(currentUser.id)}
                              className="text-[10px] sm:text-xs text-slate-400 hover:text-white transition-colors underline"
                            >
                              {language === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all as read'}
                            </button>
                          )}
                        </div>
                        
                        <div className="flex flex-col gap-2 sm:gap-3 overflow-y-auto ltr:pr-1 rtl:pl-1 custom-scrollbar" style={{ maxHeight: '350px' }}>
                          {userNotifications.length > 0 ? (
                            userNotifications.map(notification => {
                              const colors = {
                                success: 'bg-green-500/10 border-green-500/30 text-green-400',
                                info: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
                                warning: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400',
                                error: 'bg-red-500/10 border-red-500/30 text-red-400'
                              };
                              return (
                                <div 
                                  key={notification.id} 
                                  onClick={() => handleNotificationClick(notification.id, notification.link)}
                                  className={`p-3 sm:p-4 rounded-xl border cursor-pointer touch-manipulation ${!notification.read ? 'ring-1 ring-white/20' : ''} ${colors[notification.type] || colors.info} transition-colors flex gap-2 sm:gap-3`}
                                >
                                  <div className="shrink-0 mt-0.5">
                                    <Bell size={18} className="opacity-80 sm:w-[22px] sm:h-[22px]" />
                                  </div>
                                  <div className="flex-grow min-w-0">
                                    <div className="flex justify-between items-start mb-0.5 sm:mb-1 gap-2">
                                      <h4 className="text-sm sm:text-base font-bold whitespace-nowrap">{notification.title}</h4>
                                      <span className="text-[9px] sm:text-[10px] opacity-70 font-mono shrink-0">{formatTimeAgo(notification.timestamp)}</span>
                                    </div>
                                    <p className="text-xs sm:text-sm opacity-90 leading-relaxed">{notification.message}</p>
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            <div className="text-center py-6 text-slate-500 text-sm font-bold">
                              {language === 'ar' ? 'لا توجد إشعارات' : 'No notifications'}
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          )}

          {currentUser && (
            <div className="relative shrink-0">
              <button
                onClick={(e) => { e.stopPropagation(); setShowSettings(!showSettings); setShowNotifications(false); }}
                className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center transition-colors touch-manipulation shadow-sm shrink-0 pointer-events-auto"
                title={t('settings')}
              >
                <Settings size={16} className="text-white sm:w-[18px] sm:h-[18px]" />
              </button>
              
              {/* قائمة الإعدادات */}
              <AnimatePresence>
                {showSettings && (
                  <>
                    <div className="fixed inset-0 z-[998]" onClick={() => setShowSettings(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className={`fixed left-[10vw] right-[10vw] sm:absolute sm:left-auto sm:right-auto sm:w-[280px] rounded-2xl border border-white/20 overflow-hidden z-[999] sm:top-full sm:mt-2 ${language === 'ar' ? 'sm:left-0 sm:right-auto' : 'sm:right-0 sm:left-auto'}`}
                      style={{
                        top: window.innerWidth < 640 ? '120px' : undefined,
                        backgroundColor: 'rgba(30, 41, 59, 0.98)',
                        backdropFilter: 'blur(8px)',
                        WebkitBackdropFilter: 'blur(8px)',
                        boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
                        maxHeight: '80vh',
                        overflowY: 'auto',
                        transformOrigin: 'top center'
                      }}
                    >
                      <div className="p-4 sm:p-6 flex flex-col gap-3 sm:gap-4">
                        {/* ملف المستخدم */}
                        <div className="flex items-center gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-white/10">
                          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/20 flex items-center justify-center text-white shrink-0">
                            <User size={24} className="text-white sm:w-[28px] sm:h-[28px]" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-white text-base sm:text-xl font-bold leading-tight whitespace-nowrap">{(currentUser?.name || '').split(' - ')[0]}</span>
                          </div>
                        </div>

                        {/* عناصر القائمة */}
                        <div className="flex flex-col gap-1 sm:gap-2">
                          <button onClick={() => { setShowProfile(true); setShowSettings(false); }} className="text-white text-base sm:text-lg font-bold p-2 sm:p-3 hover:bg-white/10 rounded-lg flex items-center gap-3 transition-colors whitespace-nowrap">
                            <User size={18} className="text-gray-200 sm:w-[22px] sm:h-[22px]" /> {language === 'ar' ? 'الملف الشخصي' : 'Profile'}
                          </button>
                          <button onClick={toggleLanguage} className="text-white text-base sm:text-lg font-bold p-2 sm:p-3 hover:bg-white/10 rounded-lg flex items-center gap-3 transition-colors whitespace-nowrap">
                            <Globe size={18} className="text-gray-200 sm:w-[22px] sm:h-[22px]" /> {language === 'ar' ? 'English' : 'العربية'}
                          </button>
                          <button onClick={() => { setShowSupport(true); setShowSettings(false); }} className="text-white text-base sm:text-lg font-bold p-2 sm:p-3 hover:bg-white/10 rounded-lg flex items-center gap-3 transition-colors whitespace-nowrap">
                            <HelpCircle size={18} className="text-gray-200 sm:w-[22px] sm:h-[22px]" /> {language === 'ar' ? 'المساعدة' : 'Support'}
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          )}

          {currentUser && (
            <button
              onClick={() => { logout(); setShowSettings(false); }}
              className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 flex items-center justify-center pointer-events-auto transition-colors touch-manipulation shadow-sm shrink-0"
              title={t('logout')}
            >
              <LogOut size={16} className="text-red-500 sm:w-[18px] sm:h-[18px]" />
            </button>
          )}
        </div>

        {/* الجزء الأوسط: اسم الكنيسة (desktop only) */}
        <div className="hidden sm:flex flex-col justify-center items-center flex-1 min-w-0 h-full px-2 gap-0 overflow-hidden">
          <h1 className="text-white text-xl leading-snug font-bold text-center w-full whitespace-nowrap text-ellipsis overflow-hidden">
            كنيسة الشهيد العظيم مارمينا العجايبي بطنطا
          </h1>
          <h2 className="text-white/80 text-xs font-medium uppercase tracking-tight leading-tight text-center whitespace-nowrap w-full text-ellipsis overflow-hidden">
            ST. MINA CHURCH - TANTA
          </h2>
        </div>

        {/* الجزء الأيمن: الشعار (desktop only) */}
        <div className="hidden sm:block w-14 h-14 rounded-full overflow-hidden border-2 border-orange-500 shadow-lg shrink-0">
          <img
            src="https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/StMina.jpg/120px-StMina.jpg"
            alt="St. Mina Logo"
            className="w-full h-full object-cover object-[50%_15%]"
            style={{
              imageRendering: 'crisp-edges',
              transform: 'scale(1.02)'
            }}
            loading="eager"
            decoding="sync"
            onError={(e: any) => {
              e.currentTarget.src = 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/StMina.jpg/500px-StMina.jpg';
            }}
          />
        </div>
      </div>
    </motion.header>
  );
};