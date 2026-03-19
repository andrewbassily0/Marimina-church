import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PlusCircle, MinusCircle, XCircle } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { playSuccessBeep, playErrorBeep } from '../utils/sound';

export const TransactionFeedback: React.FC = () => {
  const { notifications, currentUser, language } = useAppContext();
  const [activeFeedback, setActiveFeedback] = useState<{
    id: string;
    title: string;
    message: string;
    type: 'success' | 'error';
  } | null>(null);
  const processedIdsRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!currentUser || !notifications || notifications.length === 0) return;

    // Filter for transaction-related notifications for the current user
    const userNotifications = notifications.filter(n =>
      n.userId === currentUser.id &&
      (n.title === 'تمت إضافة كوبونات' || n.title === 'تم خصم كوبونات')
    );

    if (userNotifications.length === 0) return;

    // Get the latest one
    const latest = userNotifications[0];

    // Skip if already processed
    if (processedIdsRef.current.has(latest.id)) return;

    const isRecent = Date.now() - latest.timestamp < 10000;
    processedIdsRef.current.add(latest.id);

    if (isRecent) {
      const type = latest.type === 'success' ? 'success' : 'error';
      setActiveFeedback({
        id: latest.id,
        title: latest.title,
        message: latest.message,
        type
      });

      if (type === 'success') {
        playSuccessBeep();
      } else {
        playErrorBeep();
      }

      // Auto-hide after 7 seconds
      const timer = setTimeout(() => {
        setActiveFeedback(null);
      }, 7000);

      return () => clearTimeout(timer);
    }
  }, [notifications, currentUser]);

  return (
    <AnimatePresence>
      {activeFeedback && (
        <div className="fixed inset-0 z-[10001] flex items-center justify-center pointer-events-none p-6">
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ 
              type: "spring", 
              stiffness: 300, 
              damping: 20 
            }}
            className={`
              relative overflow-hidden glass-card p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] border-2 shadow-[0_20px_50px_rgba(0,0,0,0.5)]
              flex flex-col items-center gap-3 sm:gap-4 w-[90%] max-w-sm mx-auto text-center
              ${activeFeedback.type === 'success' 
                ? 'border-green-500/50 bg-green-500/10' 
                : 'border-red-500/50 bg-red-500/10'}
            `}
            dir={language === 'ar' ? 'rtl' : 'ltr'}
          >
            {/* Background Glow */}
            <div className={`
              absolute inset-0 opacity-20 blur-3xl
              ${activeFeedback.type === 'success' ? 'bg-green-500' : 'bg-red-500'}
            `} />

            <div className={`
              p-4 rounded-full
              ${activeFeedback.type === 'success' 
                ? 'bg-green-500/20 text-green-400' 
                : 'bg-red-500/20 text-red-400'}
            `}>
              {activeFeedback.type === 'success' 
                ? <PlusCircle size={64} strokeWidth={2.5} /> 
                : <MinusCircle size={64} strokeWidth={2.5} />}
            </div>

            <div className="relative z-10">
              <h2 className={`
                text-2xl font-black mb-2 ultra-sharp
                ${activeFeedback.type === 'success' ? 'text-green-400' : 'text-red-400'}
              `}>
                {activeFeedback.title}
              </h2>
              <p className="text-white text-lg font-bold leading-tight ultra-sharp">
                {activeFeedback.message}
              </p>
            </div>

            {/* Decorative elements */}
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: '100%' }}
              transition={{ duration: 7, ease: "linear" }}
              className={`
                absolute bottom-0 left-0 h-1.5
                ${activeFeedback.type === 'success' ? 'bg-green-500' : 'bg-red-500'}
              `}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
