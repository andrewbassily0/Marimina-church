// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { useAppContext } from '../store/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { CreditCard, QrCode, History, CheckCircle2 } from 'lucide-react';
import { useNotifications } from './NotificationProvider';
import { QRCodeSVG } from 'qrcode.react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

export const CanteenDashboard: React.FC = React.memo(() => {
  const { currentUser, transactions, t, users, language, generateTransaction } = useAppContext();
  const { addNotification } = useNotifications();
  const [amount, setAmount] = useState<number>(0);
  const [sessionData, setSessionData] = useState<{ qrData: string; manualCode: string } | null>(null);
  const [isWaiting, setIsWaiting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);

  if (!currentUser || currentUser.role !== 'canteen') return null;

  // Dynamic Code Generation Logic
  const startSession = async () => {
    if (amount <= 0) {
      addNotification({
        title: language === 'ar' ? 'خطأ في المبلغ' : 'Amount Error',
        message: language === 'ar' ? 'يرجى تحديد عدد الكوبونات' : 'Please specify number of coupons',
        type: 'error',
        role: 'canteen'
      });
      return;
    }

    const data = await generateTransaction(amount, 0);
    setSessionData(data);
    setIsWaiting(true);
    setIsSuccess(false);
    setTimeLeft(30);
  };

  // Timer for dynamic refresh
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isWaiting && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (isWaiting && timeLeft === 0) {
      // Refresh code automatically every 30 seconds
      startSession();
    }
    return () => clearInterval(timer);
  }, [isWaiting, timeLeft]);

  // Listen for transaction completion
  useEffect(() => {
    if (isWaiting && sessionData) {
      const completedTx = transactions.find(tx => 
        tx.type === 'spend' && 
        tx.canteenId === currentUser.id && 
        tx.status === 'completed' &&
        tx.note?.includes(sessionData.manualCode)
      );

      if (completedTx) {
        setIsWaiting(false);
        setIsSuccess(true);
        setSessionData(null);
        setAmount(0);
        
        // Reset success after 3 seconds
        setTimeout(() => setIsSuccess(false), 3000);
      }
    }
  }, [transactions, isWaiting, sessionData, currentUser.id]);

  // Memoized sales report
  const mySales = React.useMemo(() => {
    return transactions
      .filter(tx => tx.type === 'spend' && tx.canteenId === currentUser.id && tx.status === 'completed')
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [transactions, currentUser.id]);

  return (
    <div className="w-full space-y-4 md:space-y-8 antialiased px-2 md:px-0" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-8">
        
        {/* Left Side: Controls (4 columns) */}
        <div className="lg:col-span-5 space-y-4 md:space-y-6">
          <div className="glass-card rounded-2xl md:rounded-3xl p-5 md:p-10 border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl relative z-20 pointer-events-auto transform-gpu">
            <div className="flex items-center gap-3 md:gap-5 mb-6 md:mb-10">
              <div className="w-10 h-10 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shrink-0">
                <CreditCard className="text-white w-5 h-5 md:w-6 md:h-6" />
              </div>
              <div>
                <h2 className="text-lg md:text-3xl font-black text-white tracking-tight leading-tight">{t('canteenPOS')}</h2>
                <p className="text-white/40 text-[9px] md:text-sm font-bold">{t('directCharge')}</p>
              </div>
            </div>

            <div className="space-y-4 md:space-y-6">
              {/* Manual Amount Input */}
              <div className="space-y-2 md:space-y-3">
                <label className="block text-[8px] md:text-sm font-black uppercase tracking-[0.15em] md:tracking-[0.2em] text-white/40 mr-1 md:mr-2">
                  {language === 'ar' ? 'عدد الكوبونات المراد خصمها' : 'Number of coupons to deduct'}
                </label>
                <div className="relative group">
                  <input
                    type="number"
                    inputMode="numeric"
                    value={amount || ''}
                    onChange={(e) => setAmount(parseInt(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full h-14 md:h-20 bg-white/5 border border-white/10 rounded-xl md:rounded-2xl px-4 md:px-6 text-3xl md:text-5xl font-black text-white text-center focus:outline-none focus:border-white/40 transition-all placeholder:text-white/5 pointer-events-auto z-30 min-h-[44px]"
                    dir="ltr"
                  />
                  <div className="absolute inset-0 rounded-xl md:rounded-2xl bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                </div>
              </div>

              {/* Action Button */}
              <button
                onClick={startSession}
                disabled={isWaiting}
                className={`w-full h-14 md:h-20 rounded-xl md:rounded-2xl font-black text-base md:text-2xl transition-all shadow-2xl flex items-center justify-center gap-2 md:gap-4 pointer-events-auto z-50 relative touch-manipulation ${
                  isWaiting 
                    ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5' 
                    : 'bg-white text-black hover:scale-[1.02] active:scale-[0.98] shadow-white/10'
                }`}
              >
                <QrCode size={18} className="md:w-8 md:h-8" />
                {t('confirmProcess')}
              </button>

              {/* Status Indicator */}
              <AnimatePresence mode="wait">
                {isWaiting && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="flex flex-col items-center gap-2 md:gap-4 py-3 md:py-6 bg-white/5 rounded-xl md:rounded-[1.5rem] border border-white/10"
                  >
                    <div className="flex items-center gap-2 md:gap-4">
                      <div className="w-2 h-2 md:w-3 md:h-3 bg-white rounded-full animate-pulse shadow-[0_0_10px_rgba(255,255,255,0.5)]" />
                      <span className="text-white font-black text-[10px] md:text-base tracking-wide">
                        {t('waitingForStudent')}
                      </span>
                    </div>
                    <div className="text-[8px] md:text-xs text-white/40 font-mono font-bold tracking-widest">
                      {t('refreshingIn')} {timeLeft}s
                    </div>
                  </motion.div>
                )}
                {isSuccess && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-col items-center gap-1 md:gap-3 py-3 md:py-6 bg-green-500/10 rounded-xl md:rounded-[1.5rem] border border-green-500/20"
                  >
                    <CheckCircle2 className="text-green-400 w-6 h-6 md:w-10 md:h-10" />
                    <span className="text-green-400 font-black text-sm md:text-xl">
                      {t('processSuccess')}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Right Side: Dynamic QR & Manual Code (7 columns) */}
        <div className="lg:col-span-7 flex flex-col gap-4 md:gap-6">
          <div className="glass-card rounded-2xl md:rounded-3xl p-6 md:p-12 border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl flex flex-col items-center justify-center min-h-[280px] md:min-h-[500px] transform-gpu">
            {sessionData ? (
              <div className="space-y-6 md:space-y-12 text-center w-full">
                <div className="bg-white p-3 md:p-8 rounded-2xl md:rounded-[3rem] inline-block shadow-[0_0_50px_rgba(255,255,255,0.1)]">
                  <QRCodeSVG value={sessionData.qrData} size={160} className="md:w-[320px] md:h-[320px]" level="H" />
                </div>
                <div className="space-y-2 md:space-y-4">
                  <p className="text-white/30 font-black uppercase tracking-[0.2em] md:tracking-[0.4em] text-[8px] md:text-xs">
                    {t('manualProcessCode')}
                  </p>
                  <div className="bg-white/5 border border-white/10 rounded-xl md:rounded-[1.5rem] py-3 md:py-6 px-4 md:px-12 inline-block">
                    <p className="text-white font-black text-2xl md:text-7xl tracking-[0.15em] md:tracking-[0.4em] font-mono drop-shadow-[0_0_20px_rgba(255,255,255,0.3)]">
                      {sessionData.manualCode}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center space-y-3 md:space-y-6 opacity-10">
                <QrCode className="mx-auto text-white w-16 h-16 md:w-[180px] md:h-[180px]" />
                <p className="text-white font-black text-sm md:text-3xl tracking-widest">
                  {t('startNewProcess')}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sales Report Section */}
      <div className="glass-card rounded-2xl md:rounded-3xl border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl">
        <div className="p-4 md:p-8 border-b border-white/10 bg-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2 md:gap-4">
            <History className="text-white/40 w-5 h-5 md:w-6 md:h-6" />
            <h3 className="text-base md:text-2xl font-black text-white tracking-tight">{t('salesReport')}</h3>
          </div>
        </div>
        <div className="w-full overflow-x-auto rounded-lg border border-white/10">
          <div className="flex flex-col whitespace-nowrap min-w-max">
          {mySales.map((tx) => {
            const student = users.find(u => u.id === tx.studentId);
            return (
              <div key={tx.id} className="flex flex-row items-center justify-between p-3 md:p-6 border-b border-white/10 hover:bg-white/5 even:bg-white/[0.02] transition-colors gap-3 md:gap-6 content-auto">
                <div className="text-start w-24 md:w-1/4 border-r border-white/10 pr-2 md:pr-6">
                  <p className="text-slate-400 text-[9px] md:text-base font-mono font-bold">
                    {format(tx.timestamp, 'p', { locale: language === 'ar' ? ar : undefined })}
                  </p>
                  <p className="text-slate-500 text-[8px] md:text-sm font-bold">
                    {format(tx.timestamp, 'P', { locale: language === 'ar' ? ar : undefined })}
                  </p>
                </div>
                <div className="text-center flex-1 min-w-0 border-r border-white/10 px-2 md:px-6">
                  <p className="text-white font-black text-[11px] md:text-2xl leading-tight truncate">
                    {student?.name || t('unknownUser')}
                  </p>
                  <p className="text-[8px] md:text-xs text-slate-500 mt-1 font-bold">
                    {student?.grade && <span>{t(`grade${student.grade}` as any)} • </span>}
                    {t('spend')}
                  </p>
                </div>
                <div className="text-end w-20 md:w-1/4 flex flex-col items-end justify-center pl-2 md:pl-6">
                  <div className="flex items-center gap-1 md:gap-2" dir="ltr">
                    <span className="font-black text-sm md:text-3xl text-red-400">
                      -{tx.amount}
                    </span>
                    <span className="text-[10px] md:text-lg">🎫</span>
                  </div>
                  {tx.discount ? (
                    <p className="text-green-400 text-[8px] md:text-sm font-bold">
                      {language === 'ar' ? 'خصم:' : 'Discount:'} {tx.discount}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
          {mySales.length === 0 && (
            <div className="p-10 md:p-16 text-center text-white/10 font-black text-base md:text-3xl tracking-widest uppercase">
              {t('noSalesYet')}
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
});
