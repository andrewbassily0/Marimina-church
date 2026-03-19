// @ts-nocheck
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, CheckCircle2, AlertCircle, X, AlertTriangle } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { playSuccessBeep } from '../utils/sound';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  category?: string;
  role?: 'admin' | 'servant' | 'student' | 'canteen' | 'all';
  visible: boolean;
  timerId?: NodeJS.Timeout;
  version: number;
}

interface NotificationContextType {
  addNotification: (notification: Omit<Notification, 'id' | 'visible' | 'timerId' | 'version'>) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within a NotificationProvider');
  return context;
};

const MAX_NOTIFICATIONS = 5;

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Initialize a fixed pool of notifications
  const [pool, setPool] = useState<Notification[]>(
    Array.from({ length: MAX_NOTIFICATIONS }).map((_, i) => ({
      id: `notif-${i}`,
      title: '',
      message: '',
      type: 'info',
      visible: false,
      version: 0,
    }))
  );
  
  const { currentUser, pendingSyncCount, t, performance, notifications, language } = useAppContext();
  const [prevPendingCount, setPrevPendingCount] = useState(0);
  const [lastSeenNotificationId, setLastSeenNotificationId] = useState<string | null>(null);

  const addNotification = useCallback((notification: Omit<Notification, 'id' | 'visible' | 'timerId' | 'version'>) => {
    setPool((prevPool) => {
      // Find an invisible slot or the oldest visible one
      const availableIndex = prevPool.findIndex((n) => !n.visible);
      const indexToUse = availableIndex !== -1 ? availableIndex : 0; // If full, overwrite the oldest (first)

      const newPool = [...prevPool];
      const slot = newPool[indexToUse];

      // Clear existing timer if overwriting
      if (slot.timerId) clearTimeout(slot.timerId);

      // Create new timer
      const timerId = setTimeout(() => {
        setPool((currentPool) => {
          const updatedPool = [...currentPool];
          const targetIndex = updatedPool.findIndex((n) => n.id === slot.id);
          if (targetIndex !== -1) {
            updatedPool[targetIndex] = { ...updatedPool[targetIndex], visible: false };
          }
          return updatedPool;
        });
      }, 5000);

      // Update the slot
      newPool[indexToUse] = {
        ...slot,
        ...notification,
        role: notification.role || 'all',
        visible: true,
        timerId,
        version: slot.version + 1,
      };

      // If we overwrote the oldest, move it to the end to maintain chronological order
      if (availableIndex === -1) {
        const overwritten = newPool.shift();
        if (overwritten) newPool.push(overwritten);
      }

      return newPool;
    });
    
    if (notification.type === 'success') {
      playSuccessBeep();
    }
  }, []);

  // Listen for new Firestore notifications and show toasts
  useEffect(() => {
    if (!currentUser || !notifications || notifications.length === 0) return;

    // Filter notifications for the current user
    const userNotifications = notifications.filter(n => 
      n.userId === currentUser.id || n.userId === 'all' || n.userId === currentUser.role
    );

    if (userNotifications.length === 0) return;

    // Sort by timestamp to get the absolute latest
    const sorted = [...userNotifications].sort((a, b) => b.timestamp - a.timestamp);
    const latest = sorted[0];

    // Initialize lastSeen on first load
    if (lastSeenNotificationId === null) {
      setLastSeenNotificationId(latest.id);
      return;
    }

    // If we have a new notification that is unread and recent
    if (latest.id !== lastSeenNotificationId && !latest.read) {
      const isRecent = Date.now() - latest.timestamp < 15000; // Within 15 seconds
      
      // Skip transaction-related notifications as they are handled by TransactionFeedback
      const isTransaction = latest.title.includes('تمت إضافة كوبونات') || latest.title.includes('تم خصم كوبونات');
      
      if (isRecent && !isTransaction) {
        addNotification({
          title: latest.title,
          message: latest.message,
          type: latest.type as 'success' | 'error' | 'info' | 'warning'
        });
      }
      setLastSeenNotificationId(latest.id);
    }
  }, [notifications, currentUser, lastSeenNotificationId, addNotification]);

  // Sync Notifications
  useEffect(() => {
    if (prevPendingCount > 0 && pendingSyncCount === 0) {
      addNotification({
        title: t('syncSuccess'),
        message: t('transactionSuccess'),
        type: 'success'
      });
    }
    
    if (pendingSyncCount > prevPendingCount) {
      addNotification({
        title: t('offline'),
        message: t('pendingConfirmation'),
        type: 'info'
      });
    }
    
    setPrevPendingCount(pendingSyncCount);
  }, [pendingSyncCount, addNotification, t, prevPendingCount]);

  const removeNotification = (id: string) => {
    setPool((prevPool) => {
      const newPool = [...prevPool];
      const index = newPool.findIndex((n) => n.id === id);
      if (index !== -1) {
        if (newPool[index].timerId) clearTimeout(newPool[index].timerId);
        newPool[index] = { ...newPool[index], visible: false };
      }
      return newPool;
    });
  };

  useEffect(() => {
    if (!currentUser) return;

    let socket: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout | null = null;
    let isComponentMounted = true;

    const connect = () => {
      if (!isComponentMounted) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}`;
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        console.log('Connected to notification server');
        if (socket && socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'auth', userId: currentUser.id }));
        }
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'notification') {
            addNotification({
              title: data.title,
              message: data.message,
              type: data.notificationType || 'success',
              category: data.category,
              role: data.role || 'all'
            });
          }
        } catch (e) {
          console.error('Error parsing notification:', e);
        }
      };

      socket.onclose = () => {
        console.log('Disconnected from notification server, attempting reconnect...');
        if (isComponentMounted) {
          reconnectTimeout = setTimeout(connect, 3000);
        }
      };

      socket.onerror = (err) => {
        console.error('WebSocket error:', err);
        if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
          socket.close();
        }
      };
    };

    connect();

    return () => {
      isComponentMounted = false;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close();
      }
    };
  }, [currentUser, addNotification]);

  // Filter notifications based on current user role
  // We don't filter by visibility here to keep the DOM elements mounted for reuse
  const roleFilteredPool = React.useMemo(() => {
    if (!currentUser) return pool.filter(n => n.role === 'all');
    return pool.filter(n => n.role === 'all' || n.role === currentUser.role);
  }, [pool, currentUser]);

  return (
    <NotificationContext.Provider value={{ addNotification }}>
      {children}
      
      {/* Notification UI */}
      <div 
        className="fixed top-4 left-4 right-4 z-[9999] flex flex-col gap-3 pointer-events-none sm:left-auto sm:w-full sm:max-w-[350px] sm:top-6 sm:ltr:right-6 sm:rtl:left-6"
        dir={language === 'ar' ? 'rtl' : 'ltr'}
      >
        {roleFilteredPool.map((n) => (
          <motion.div
            key={n.id}
            initial={false}
            animate={
              n.visible
                ? { opacity: 1, x: 0, scale: 1, height: 'auto', marginBottom: 12, display: 'block' }
                : { opacity: 0, x: 50, scale: 0.9, height: 0, marginBottom: 0, transitionEnd: { display: 'none' } }
            }
            transition={{ duration: performance?.reduceAnimations ? 0 : 0.3 }}
            className="pointer-events-auto"
            style={{ overflow: 'hidden' }}
          >
                <div className={`
                  relative overflow-hidden glass-card p-4 rounded-2xl border shadow-2xl flex items-start gap-3
                  ${n.type === 'success' ? 'border-green-500/30 bg-green-500/10' : 
                    n.type === 'error' ? 'border-red-500/30 bg-red-500/10' : 
                    n.type === 'warning' ? 'border-orange-500/30 bg-orange-500/10' :
                    'border-blue-500/30 bg-blue-500/10'}
                `}>
                  <div className={`
                    p-2 rounded-xl shrink-0
                    ${n.type === 'success' ? 'bg-green-500/20 text-green-400' : 
                      n.type === 'error' ? 'bg-red-500/20 text-red-400' : 
                      n.type === 'warning' ? 'bg-orange-500/20 text-orange-400' :
                      'bg-blue-500/20 text-blue-400'}
                  `}>
                    {n.type === 'success' ? <CheckCircle2 size={20} /> : 
                     n.type === 'error' ? <AlertCircle size={20} /> : 
                     n.type === 'warning' ? <AlertTriangle size={20} /> :
                     <Bell size={20} />}
                  </div>
                
                <div className="flex-1 min-w-0">
                  <h4 className="text-white font-black text-sm leading-tight mb-1">{n.title}</h4>
                  <p className="text-slate-300 text-xs font-bold leading-relaxed">{n.message}</p>
                </div>

                <button 
                  onClick={() => removeNotification(n.id)}
                  className="text-slate-500 hover:text-white transition-colors p-1"
                >
                  <X size={16} />
                </button>

                {/* Progress bar */}
                {n.visible && (
                  <motion.div 
                    key={`progress-${n.id}-${n.version}`}
                    initial={{ width: '100%' }}
                    animate={{ width: '0%' }}
                    transition={{ duration: 5, ease: 'linear' }}
                    className={`absolute bottom-0 left-0 h-1 ${
                      n.type === 'success' ? 'bg-green-500/50' : 
                      n.type === 'error' ? 'bg-red-500/50' : 
                      n.type === 'warning' ? 'bg-orange-500/50' :
                      'bg-blue-500/50'
                    }`}
                  />
                )}
              </div>
            </motion.div>
          ))}
      </div>
    </NotificationContext.Provider>
  );
};
