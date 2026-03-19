// @ts-nocheck
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAppContext } from '../store/AppContext';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wallet, QrCode, Camera, X, CheckCircle2, AlertCircle, CreditCard, History, Users, TrendingUp, Clock, Ticket, Activity, Send, BarChart3, Loader2, Heart } from 'lucide-react';
import { useNotifications } from './NotificationProvider';
import { COUPON_VALUES } from '../data/mockData';
import { Html5Qrcode } from 'html5-qrcode';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

export const StudentDashboard: React.FC = React.memo(() => {
  const { 
    currentUser, 
    getStudentBalance, 
    transferCoupons, 
    t, 
    transactions, 
    users, 
    performance, 
    language,
    processQRTransaction,
    processManualCode,
    networkStatus
  } = useAppContext();
  const { addNotification } = useNotifications();
  const [manualCode, setManualCode] = useState('');
  const [paymentMode, setPaymentMode] = useState<'scan' | 'manual' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState<{ amount: number; canteenName: string } | null>(null);
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const handleScannedCode = async (code: string) => {
    setIsProcessing(true);
    // Simulate a bit of delay for the "Processing..." feel and to let network status update if slow
    await new Promise(resolve => setTimeout(resolve, 1500));

    const result = await processQRTransaction(code);
    setIsProcessing(false);

    if (result.success) {
      setPaymentSuccess({ 
        amount: result.amount || 0, 
        canteenName: result.canteenName || t('canteen') 
      });
      // Reset success after 5 seconds
      setTimeout(() => setPaymentSuccess(null), 5000);
      setPaymentMode(null);
    } else {
      addNotification({
        title: t('error'),
        message: result.error || t('invalidQR'),
        type: 'error',
        role: 'student'
      });
    }
  };

  const handleManualCodeSubmit = async () => {
    if (manualCode.length < 4) {
      addNotification({
        title: t('error'),
        message: t('invalidCode'),
        type: 'error',
        role: 'student'
      });
      return;
    }

    setIsProcessing(true);
    const result = await processManualCode(manualCode);
    setIsProcessing(false);

    if (result.success) {
      setPaymentSuccess({ 
        amount: result.amount || 0, 
        canteenName: result.canteenName || t('canteen') 
      });
      setTimeout(() => setPaymentSuccess(null), 5000);
      setPaymentMode(null);
      setManualCode('');
    } else {
      addNotification({
        title: t('error'),
        message: result.error || t('error'),
        type: 'error',
        role: 'student'
      });
    }
  };

  // Transfer state
  const [recipientId, setRecipientId] = useState('');
  const [transferAmount, setTransferAmount] = useState<number | ''>('');
  const [transferConfirmation, setTransferConfirmation] = useState<{ amount: number; recipientId: string; recipientName: string } | null>(null);

  const foundRecipient = useMemo(() => {
    if (!recipientId) return null;
    const trimmedId = recipientId.trim();
    if (trimmedId === currentUser?.id) return null;
    return users.find(u => u.id === trimmedId && u.role === 'student');
  }, [recipientId, users, currentUser?.id]);

  const [showPayOptions, setShowPayOptions] = useState(false);

  if (!currentUser || currentUser.role !== 'student') return null;

  const balance = getStudentBalance(currentUser.id);

  // Filter transactions for this student - MEMOIZED
  const myTransactions = useMemo(() => {
    return transactions
      .filter(tx => (tx.studentId === currentUser.id || tx.toId === currentUser.id) && tx.status === 'completed')
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [transactions, currentUser.id]);

  const filteredDirectoryUsers = useMemo(() => {
    const relevantUsers = users.filter(u => u.role === 'admin' || u.role === 'servant');
    if (userRoleFilter === 'all') return relevantUsers;
    return relevantUsers.filter(u => u.role === userRoleFilter);
  }, [users, userRoleFilter]);

  // Statistics calculations - MEMOIZED
  const stats = useMemo(() => {
    const now = new Date();
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const usedThisWeek = myTransactions
      .filter(tx => tx.type === 'spend' && tx.timestamp >= oneWeekAgo.getTime())
      .reduce((acc, curr) => acc + curr.amount, 0);

    const totalUsed = myTransactions
      .filter(tx => tx.type === 'spend')
      .reduce((acc, curr) => acc + curr.amount, 0);

    const lastUseTx = myTransactions.find(tx => tx.type === 'spend');
    const lastUse = lastUseTx ? format(lastUseTx.timestamp, 'p - P', { locale: ar }) : t('none');

    return {
      usedThisWeek,
      remaining: balance,
      lastUse,
      totalUsed
    };
  }, [myTransactions, balance]);

  useEffect(() => {
    if (paymentMode === 'scan') {
      const startScanner = async () => {
        try {
          const html5QrCode = new Html5Qrcode("reader");
          scannerRef.current = html5QrCode;
          
          const config = { 
            fps: 15, 
            qrbox: { width: 280, height: 280 },
            aspectRatio: 1.0
          };

          await html5QrCode.start(
            { facingMode: "environment" }, 
            config, 
            (decodedText) => {
              html5QrCode.stop().then(() => {
                setPaymentMode(null);
                handleScannedCode(decodedText);
              });
            },
            (errorMessage) => {
              // Ignore errors
            }
          );
        } catch (err) {
          console.error("Unable to start scanner", err);
          addNotification({
            title: t('error'),
            message: language === 'ar' ? 'فشل تشغيل الكاميرا' : 'Failed to start camera',
            type: 'error',
            role: 'student'
          });
          setPaymentMode('manual');
        }
      };
      startScanner();
    }

    return () => {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(err => console.error("Error stopping scanner", err));
      }
    };
  }, [paymentMode]);

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedRecipientId = recipientId.trim();
    
    if (!trimmedRecipientId || !transferAmount || transferAmount <= 0) {
      addNotification({
        title: t('error'),
        message: t('enterAmountToGen'),
        type: 'error',
        role: 'student'
      });
      return;
    }

    if (trimmedRecipientId === currentUser.id) {
      addNotification({
        title: t('error'),
        message: t('errorInvalidId'),
        type: 'error',
        role: 'student'
      });
      return;
    }

    const recipient = users.find(u => u.id === trimmedRecipientId && u.role === 'student');
    if (!recipient) {
      addNotification({
        title: t('error'),
        message: t('errorInvalidId'),
        type: 'error',
        role: 'student'
      });
      return;
    }

    if (balance < transferAmount) {
      addNotification({
        title: t('error'),
        message: t('insufficientBalance'),
        type: 'error',
        role: 'student'
      });
      return;
    }

    setTransferConfirmation({
      amount: transferAmount,
      recipientId: trimmedRecipientId,
      recipientName: recipient.name
    });
  };

  const handleConfirmTransfer = async () => {
    if (transferConfirmation) {
      const result = await transferCoupons(transferConfirmation.recipientId, transferConfirmation.amount);
      if (result.success) {
        addNotification({
          title: t('transactionSuccess'),
          message: t('transactionSuccess'),
          type: 'success',
          role: 'student'
        });
        setTransferConfirmation(null);
        setRecipientId('');
        setTransferAmount('');
      } else {
        addNotification({
          title: t('error'),
          message: result.error || t('error'),
          type: 'error',
          role: 'student'
        });
        setTransferConfirmation(null);
      }
    }
  };

  return (
    <div className="w-full space-y-8 pb-12 antialiased">
      {/* Balance Display Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card relative overflow-hidden rounded-3xl p-6 md:p-10 border border-white/30 bg-gradient-to-br from-indigo-600/20 via-purple-600/20 to-pink-600/20 backdrop-blur-2xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.5)] mx-2 sm:mx-0 group"
      >
        {/* Decorative Background Elements */}
        <div className="absolute -right-10 -top-10 w-40 h-40 bg-indigo-500/20 rounded-full blur-3xl group-hover:bg-indigo-500/30 transition-colors duration-700" />
        <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-pink-500/20 rounded-full blur-3xl group-hover:bg-pink-500/30 transition-colors duration-700" />
        
        <div className="absolute ltr:-right-6 rtl:-left-6 -top-6 opacity-20 pointer-events-none transform group-hover:scale-110 group-hover:rotate-12 transition-transform duration-1000">
          <Wallet className="w-32 h-32 sm:w-36 sm:h-36 md:w-[200px] md:h-[200px] text-indigo-400 drop-shadow-[0_0_20px_rgba(129,140,248,0.4)]" />
        </div>

        <div className="relative z-10 text-center">
          <motion.h2 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-sm md:text-lg font-bold text-indigo-200/80 mb-4 uppercase tracking-[0.2em]"
          >
            {t('currentBalanceTitle')}
          </motion.h2>
          
          <div className="flex flex-col items-center justify-center gap-1">
            <div className="flex items-center justify-center gap-3">
              <motion.span 
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 100, delay: 0.3 }}
                className="text-5xl sm:text-6xl md:text-8xl font-black text-white drop-shadow-[0_0_30px_rgba(255,255,255,0.4)] tracking-tighter"
              >
                {balance}
              </motion.span>
              <motion.span 
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="text-2xl md:text-4xl font-bold text-white/40"
              >
                🎫
              </motion.span>
            </div>
            
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="px-4 py-2 rounded-full bg-white/10 border border-white/10 backdrop-blur-md mt-2"
            >
              <span className="text-sm md:text-base font-black text-indigo-100 uppercase tracking-widest">
                {language === 'ar' ? 'خدمة أسرة آباء البرية' : 'Desert Fathers Family Service'}
              </span>
            </motion.div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 flex flex-col items-center gap-2">
            <p className="text-base md:text-xl font-black text-white drop-shadow-md uppercase tracking-wider">
              {t('couponVal')} 1 {language === 'ar' ? 'جنيه' : 'LE'} ❤️✝️
            </p>
            <div className="flex gap-1 mt-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="w-1.5 h-1.5 rounded-full bg-indigo-400/50" />
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Use Coupons Section */}
      <div className="glass-card rounded-2xl md:rounded-3xl p-4 md:p-6 border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl mx-2 sm:mx-0">
        {!showPayOptions ? (
          <button
            onClick={() => setShowPayOptions(true)}
            className="w-full py-4 md:py-6 rounded-2xl bg-white text-black hover:scale-[1.02] active:scale-[0.98] font-black text-base md:text-xl shadow-2xl transition-all flex items-center justify-center gap-3 touch-manipulation"
          >
            <QrCode size={20} className="md:w-7 md:h-7" />
            {t('useCoupons')}
          </button>
        ) : (
          <div className="space-y-4 md:space-y-6">
            <div className="flex items-center justify-between mb-2 md:mb-4">
              <div className="flex items-center gap-2 md:gap-3">
                <div className="p-1.5 md:p-2 bg-white/10 rounded-xl">
                  <QrCode size={18} className="text-white md:w-6 md:h-6" />
                </div>
                <h3 className="text-base md:text-xl font-black text-white">{t('useCoupons')}</h3>
              </div>
              <button 
                onClick={() => setShowPayOptions(false)}
                className="text-white/40 hover:text-white transition-colors p-1.5 md:p-2"
              >
                <X size={18} className="md:w-6 md:h-6" />
              </button>
            </div>
            
            <div className="grid grid-cols-1 gap-3 md:gap-4">
              <button
                onClick={() => setPaymentMode('scan')}
                className="w-full py-3.5 md:py-5 rounded-2xl bg-white text-black font-black text-sm md:text-lg shadow-xl transition-all flex items-center justify-center gap-2 md:gap-3 touch-manipulation"
              >
                <Camera size={18} className="md:w-6 md:h-6" />
                {t('scanQR')}
              </button>
              <div className="relative">
                <button
                  onClick={() => setPaymentMode('manual')}
                  className="w-full py-3.5 md:py-5 rounded-2xl bg-white/5 border border-white/10 text-white font-black text-sm md:text-lg hover:bg-white/10 transition-all flex items-center justify-center gap-2 md:gap-3 touch-manipulation"
                >
                  {t('enterManualCode')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Processing & Success Overlays */}
      <AnimatePresence>
        {isProcessing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center p-8"
          >
            <div className="relative">
              <Loader2 size={80} className="text-white animate-spin opacity-20" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-4 h-4 bg-white rounded-full animate-ping" />
              </div>
            </div>
            <h2 className="mt-8 text-3xl font-black text-white tracking-widest uppercase animate-pulse">
              {t('processing')}
            </h2>
            <div className={`mt-4 px-4 py-2 rounded-full text-xs font-black uppercase tracking-widest ${networkStatus === 'weak' ? 'bg-yellow-500/20 text-yellow-500' : 'bg-white/10 text-white/40'}`}>
              {t(networkStatus)}
            </div>
          </motion.div>
        )}

        {paymentSuccess && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-lg flex flex-col items-center justify-center p-6 md:p-8 text-center transform-gpu"
          >
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="space-y-6 md:space-y-8 w-full max-w-sm mx-auto"
            >
              <div className="relative inline-block">
                <motion.div
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                >
                  <Heart size={80} className="text-white fill-white md:w-[120px] md:h-[120px] drop-shadow-[0_0_30px_rgba(255,255,255,0.5)]" />
                </motion.div>
                <div className="absolute -top-2 -right-2 md:-top-4 md:-right-4 bg-green-500 p-1.5 md:p-2 rounded-full border-2 md:border-4 border-black">
                  <CheckCircle2 size={24} className="text-white md:w-8 md:h-8" />
                </div>
              </div>
              
              <div className="space-y-2">
                <h2 className="text-2xl md:text-4xl font-black text-white tracking-tight">
                  {t('paymentSuccessful')}
                </h2>
                <p className="text-white/40 text-base md:text-xl font-bold">
                  {t('received')} {paymentSuccess.amount} {t('total')} {t('to')} {paymentSuccess.canteenName}
                </p>
              </div>

              <div className="pt-4 md:pt-8">
                <button
                  onClick={() => setPaymentSuccess(null)}
                  className="w-full md:w-auto md:px-12 py-3.5 md:py-4 rounded-2xl bg-white text-black font-black text-base md:text-lg shadow-2xl hover:scale-105 transition-all touch-manipulation"
                >
                  {t('back')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Statistics Section */}
      <div className="space-y-3 md:space-y-4 mx-2 sm:mx-0">
        <h3 className="text-base md:text-xl font-black text-white flex items-center gap-2 px-1 md:px-2">
          <Activity size={18} className="text-white/40 md:w-6 md:h-6" />
          {t('yourStats')}
        </h3>
        <div className="grid grid-cols-2 gap-3 md:gap-4">
          <div className="glass-card rounded-2xl p-4 md:p-6 border border-white/10 bg-white/[0.02] flex flex-col items-center justify-center text-center">
            <Ticket size={20} className="text-white/20 mb-1.5 md:mb-3 md:w-8 md:h-8" />
            <p className="text-[9px] md:text-sm text-white/40 font-black uppercase tracking-widest mb-1">{t('remainingCoupons')}</p>
            <p className="text-2xl md:text-5xl font-black text-white">{stats.remaining}</p>
          </div>
          <div className="glass-card rounded-2xl p-4 md:p-6 border border-white/10 bg-white/[0.02] flex flex-col items-center justify-center text-center">
            <TrendingUp size={20} className="text-white/20 mb-1.5 md:mb-3 md:w-8 md:h-8" />
            <p className="text-[9px] md:text-sm text-white/40 font-black uppercase tracking-widest mb-1">{t('weeklyUsage')}</p>
            <p className="text-2xl md:text-5xl font-black text-white">{stats.usedThisWeek}</p>
          </div>
        </div>
      </div>

      {/* سلفني شكراً Section */}
      <div className="glass-card rounded-2xl md:rounded-3xl p-5 md:p-8 border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl mx-2 sm:mx-0">
        <div className="flex items-center gap-3 md:gap-4 mb-5 md:mb-8">
          <div className="p-2 md:p-3 bg-white/10 rounded-2xl">
            <Send size={18} className="text-white md:w-6 md:h-6" />
          </div>
          <h3 className="text-lg md:text-2xl font-black text-white tracking-tight">{t('transferCouponsTitle')}</h3>
        </div>
        
        <form onSubmit={handleTransferSubmit} className="space-y-4 md:space-y-6">
          <div className="space-y-4 md:space-y-6">
            <div className="space-y-2 md:space-y-3">
              <label className="text-[9px] md:text-sm font-black text-white/40 uppercase tracking-[0.2em] px-1">{t('recipientId')}</label>
              <input
                type="text"
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                placeholder={t('enterFriendId')}
                className={`w-full bg-white/5 border ${foundRecipient ? 'border-green-500/50' : 'border-white/10'} rounded-2xl px-4 md:px-6 py-3 md:py-4 text-base md:text-xl font-black focus:outline-none focus:border-white/40 transition-all min-h-[44px]`}
              />
              {foundRecipient && (
                <p className="text-[10px] md:text-sm text-green-400 font-bold px-1 flex items-center gap-2">
                  <CheckCircle2 size={10} className="md:w-3.5 md:h-3.5" />
                  {foundRecipient.name}
                  <span className="text-white/60">•</span>
                  <span className="text-white/70">{getStudentBalance(foundRecipient.id)} 🎫</span>
                </p>
              )}
            </div>
            <div className="space-y-2 md:space-y-3">
              <label className="text-[9px] md:text-sm font-black text-white/40 uppercase tracking-[0.2em] px-1">{t('numCoupons')}</label>
              <input
                type="number"
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value === '' ? '' : parseInt(e.target.value))}
                placeholder="0"
                min="1"
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 md:px-6 py-3 md:py-4 text-base md:text-xl font-black focus:outline-none focus:border-white/40 transition-all min-h-[44px]"
              />
            </div>
          </div>
          
          <button
            type="submit"
            className="w-full py-3.5 md:py-5 rounded-2xl bg-white text-black font-black text-sm md:text-lg shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 md:gap-3 touch-manipulation"
          >
            <Send size={16} className="md:w-5 md:h-5" />
            {t('sendToFriend')}
          </button>
        </form>
      </div>

      {/* Transaction History */}
      <div className="glass-card rounded-2xl md:rounded-3xl border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl mx-2 sm:mx-0">
        <div className="p-5 md:p-8 border-b border-white/10 bg-white/5 flex items-center justify-between">
          <h3 className="text-lg md:text-2xl font-black text-white flex items-center gap-2 md:gap-3 tracking-tight">
            <History className="text-white/40 w-5 h-5 md:w-7 md:h-7" size={24} />
            {t('transactionHistory')}
          </h3>
        </div>
        <div className="w-full overflow-x-auto overflow-y-hidden pb-2">
          <table className="w-full text-start border-collapse whitespace-nowrap min-w-max border-separate border-spacing-0">
            <thead>
              <tr className="text-white/20 text-[8px] md:text-sm font-black uppercase tracking-[0.15em] bg-white/5">
                <th className="px-4 md:px-6 py-3 md:py-4 text-start hidden sm:table-cell border-b border-white/10 border-r border-white/5">{t('date')}</th>
                <th className="px-4 md:px-6 py-3 md:py-4 text-start wrap-cell border-b border-white/10 border-r border-white/5">{t('transactionType')}</th>
                <th className="px-4 md:px-6 py-3 md:py-4 text-center border-b border-white/10 border-r border-white/5">{t('count')}</th>
                <th className="px-4 md:px-6 py-3 md:py-4 text-start wrap-cell border-b border-white/10">{t('locationDetails')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {myTransactions.map((tx) => {
                const isCharge = tx.type === 'distribute';
                const isTransfer = tx.type === 'transfer';
                const isReceivedTransfer = isTransfer && tx.toId === currentUser.id;
                const isSentTransfer = isTransfer && tx.fromId === currentUser.id;
                
                let typeLabel = '';
                if (isCharge) typeLabel = t('addBalance');
                else if (isSentTransfer) typeLabel = t('transferSent');
                else if (isReceivedTransfer) typeLabel = t('transferReceived');
                else typeLabel = t('useBalance');

                let detailsText = '';
                if (isTransfer) {
                  const otherUserId = isSentTransfer ? tx.toId : tx.fromId;
                  const otherUser = users.find(u => u.id === otherUserId);
                  const otherName = otherUser ? otherUser.name : otherUserId;
                  detailsText = isSentTransfer ? `${t('toLabel')} ${otherName}` : `${t('fromLabel')} ${otherName}`;
                } else {
                  detailsText = tx.canteenId ? t('canteen') : t('adminLabel');
                }

                const isPositive = isCharge || isReceivedTransfer;

                return (
                  <tr key={tx.id} className="hover:bg-white/5 transition-colors group">
                    <td className="px-4 md:px-6 py-3.5 md:py-5 text-[10px] md:text-base text-white/40 font-bold whitespace-nowrap hidden sm:table-cell border-r border-white/5">
                      {format(tx.timestamp, 'P', { locale: language === 'ar' ? ar : undefined })}
                    </td>
                    <td className="px-4 md:px-6 py-3.5 md:py-5 text-xs md:text-lg text-white font-bold whitespace-nowrap wrap-cell border-r border-white/5">
                      {typeLabel}
                      <div className="block sm:hidden text-[9px] text-white/40 mt-0.5">
                        <p>{format(tx.timestamp, 'p', { locale: language === 'ar' ? ar : undefined })}</p>
                        <p>{format(tx.timestamp, 'P', { locale: language === 'ar' ? ar : undefined })}</p>
                      </div>
                    </td>
                    <td className={`px-4 md:px-6 py-3.5 md:py-5 text-base md:text-2xl font-black text-center whitespace-nowrap border-r border-white/5 ${isPositive ? 'text-green-400' : 'text-white'}`}>
                      {isPositive ? `+${tx.amount}` : `-${tx.amount}`}
                      {tx.discount ? (
                        <p className="text-green-400 text-[9px] font-bold">
                          {language === 'ar' ? 'خصم:' : 'Discount:'} {tx.discount}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 md:px-6 py-3.5 md:py-5 text-[10px] md:text-base text-white/60 font-bold whitespace-nowrap wrap-cell">
                      {detailsText}
                    </td>
                  </tr>
                );
              })}
              {myTransactions.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-10 md:p-16 text-center text-white/10 font-black text-lg md:text-2xl tracking-widest uppercase">
                    {t('noPreviousTransactions')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Mode Modal (Scanner / Manual Input) */}
      <AnimatePresence>
        {paymentMode && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] bg-black/95 backdrop-blur-lg flex flex-col items-center justify-center p-4 md:p-6 transform-gpu"
          >
            <button 
              onClick={() => setPaymentMode(null)}
              className="absolute top-6 md:top-8 ltr:right-6 md:ltr:right-8 rtl:left-6 md:rtl:left-8 p-3 md:p-4 bg-white/10 rounded-full text-white hover:bg-white/20 transition-colors z-[160]"
            >
              <X size={24} className="md:w-8 md:h-8" />
            </button>
            
            <div className="w-full max-w-sm space-y-6 md:space-y-8">
              {paymentMode === 'scan' ? (
                <div className="space-y-6 md:space-y-8">
                  <div className="text-center space-y-2">
                    <h2 className="text-xl md:text-3xl font-black text-white tracking-tight">{t('scanCanteenQR')}</h2>
                    <p className="text-white/40 text-xs md:text-base font-bold">{t('pointCamera')}</p>
                  </div>
                  
                  <div className="relative aspect-square w-full max-w-[240px] md:max-w-[320px] mx-auto">
                    <div id="reader" className="w-full h-full overflow-hidden rounded-[1.5rem] md:rounded-[2.5rem] border-4 border-white/20 shadow-[0_0_50px_rgba(255,255,255,0.1)] bg-black"></div>
                    {/* Scanner Overlay */}
                    <div className="absolute inset-0 pointer-events-none border-[20px] md:border-[40px] border-black/40 rounded-[1.5rem] md:rounded-[2.5rem]"></div>
                    <motion.div 
                      animate={{ y: [0, 180, 0] }}
                      transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                      className="absolute top-6 left-6 right-6 h-0.5 bg-white/40 blur-[1px] shadow-[0_0_15px_rgba(255,255,255,0.5)]"
                    />
                  </div>

                  <div className="flex flex-col gap-3 md:gap-4">
                    <button 
                      onClick={() => setPaymentMode('manual')} 
                      className="w-full py-3.5 md:py-5 rounded-2xl bg-white/10 border border-white/10 text-white font-black text-sm md:text-lg hover:bg-white/20 transition-all touch-manipulation"
                    >
                      {t('enterManualCode')}
                    </button>
                    <button 
                      onClick={() => setPaymentMode(null)} 
                      className="w-full py-2.5 md:py-4 text-white/40 font-bold hover:text-white transition-colors touch-manipulation text-sm md:text-base"
                    >
                      {t('cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-6 md:space-y-8">
                  <div className="text-center space-y-2">
                    <h2 className="text-xl md:text-3xl font-black text-white tracking-tight">{t('enterManualCode')}</h2>
                    <p className="text-white/40 text-xs md:text-base font-bold">{t('enterTransactionId')}</p>
                  </div>

                  <div className="space-y-6 md:space-y-8">
                    <input 
                      type="text" 
                      value={manualCode} 
                      onChange={(e) => setManualCode(e.target.value.replace(/\D/g, '').substring(0, 4))}
                      className="w-full bg-white/5 border border-white/10 rounded-[1.2rem] md:rounded-[2rem] py-5 md:py-8 px-4 md:px-6 text-4xl md:text-7xl font-black text-white text-center tracking-[0.2em] md:tracking-[0.3em] font-mono focus:border-white/40 outline-none transition-all"
                      placeholder="0000"
                      autoFocus
                    />
                    
                    <div className="flex flex-col gap-3 md:gap-4">
                      <button 
                        onClick={handleManualCodeSubmit} 
                        disabled={manualCode.length < 4 || isProcessing}
                        className="w-full py-4 md:py-6 rounded-[1rem] md:rounded-[1.5rem] bg-white text-black font-black text-lg md:text-2xl shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-20 disabled:scale-100 touch-manipulation"
                      >
                        {t('confirm')}
                      </button>
                      <button 
                        onClick={() => setPaymentMode('scan')} 
                        className="w-full py-3.5 md:py-5 rounded-[1rem] md:rounded-[1.5rem] bg-white/5 border border-white/10 text-white font-black text-sm md:text-lg hover:bg-white/10 transition-all touch-manipulation"
                      >
                        {t('scanQR')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Transfer Confirmation Modal */}
      <AnimatePresence>
        {transferConfirmation && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={performance.reduceAnimations ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 20 }}
              animate={performance.reduceAnimations ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={performance.reduceAnimations ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 20 }}
              className="glass-card rounded-3xl p-6 md:p-8 w-[90%] max-w-sm shadow-2xl border border-white/10 text-center bg-black/60 backdrop-blur-lg transform-gpu mx-auto"
            >
              <div className="w-16 h-16 md:w-20 md:h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4 md:mb-6 border border-white/20">
                <Send size={32} className="text-white md:w-10 md:h-10" />
              </div>
              <h3 className="text-xl md:text-2xl font-black text-white mb-3 md:mb-4">{t('confirmTransfer')}</h3>
              <p className="text-white/60 mb-6 md:mb-8 text-sm md:text-lg leading-relaxed font-bold">
                {t('confirmTransferMsg')} <span className="text-white font-black">{transferConfirmation.amount} {t('total')} 🎫</span> <br /> 
                {t('to')} <span className="text-white font-black">{transferConfirmation.recipientName}</span> (ID: {transferConfirmation.recipientId})؟
              </p>
              
              <div className="flex flex-col gap-3">
                <button
                  onClick={handleConfirmTransfer}
                  className="w-full py-4 md:py-5 rounded-2xl bg-white text-black font-black text-base md:text-xl shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all touch-manipulation"
                >
                  {t('confirmSend')}
                </button>
                <button
                  onClick={() => setTransferConfirmation(null)}
                  className="w-full py-3 md:py-4 rounded-2xl bg-white/5 hover:bg-white/10 text-white/40 font-bold text-base md:text-lg transition-all border border-white/10 touch-manipulation"
                >
                  {t('cancel')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
});
