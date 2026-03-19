import React, { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react';
import { User, Transaction, AppState, Language, Theme, NetworkStatus, PerformanceSettings, SupportMessage, AppNotification } from '../types';
import { translations } from '../i18n/translations';

const API = '/api';

async function apiFetch(path: string, options?: RequestInit) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || res.statusText);
  }
  return res.json();
}

interface AppContextType extends AppState {
  [key: string]: any;
  login: (id: string) => Promise<boolean>;
  logout: () => void;
  distributeCoupons: (studentId: string, amount: number) => Promise<void>;
  createCanteenRequest: (amount: number, discount?: number) => Promise<{ qrData: string; manualCode: string }>;
  generateTransaction: (amount: number, discount?: number) => Promise<{ qrData: string; manualCode: string }>;
  requestSpend: (amount: number) => Promise<string>;
  confirmSpend: (spendCode: string) => Promise<boolean>;
  getStudentBalance: (studentId: string) => number;
  getPendingSpend: (studentId: string) => Transaction | undefined;
  toggleLanguage: () => void;
  t: (key: string) => string;
  purchaseItem: (amount: number, itemName: string) => Promise<boolean>;
  canteenSell: (studentId: string, amount: number, discount?: number) => Promise<boolean>;
  adminWithdraw: (studentId: string, amount: number) => Promise<void>;
  transferCoupons: (toStudentId: string, amount: number) => Promise<{ success: boolean; error?: string }>;
  processQRTransaction: (qrData: string) => Promise<{ success: boolean; amount?: number; canteenName?: string; error?: string }>;
  processManualCode: (code: string) => Promise<{ success: boolean; amount?: number; canteenName?: string; error?: string }>;
  getPaymentRequest: (code: string) => Promise<{ success: boolean; amount?: number; canteenName?: string; error?: string }>;
  pendingSyncCount: number;
  updatePerformance: (settings: Partial<PerformanceSettings>) => void;
  sendSupportMessage: (subject: string, message: string) => Promise<void>;
  sendMessageToStudent: (studentId: string, message: string) => Promise<void>;
  markMessageAsRead: (id: string) => Promise<void>;
  deleteMessage: (id: string) => Promise<void>;
  clearAllMessages: () => Promise<void>;
  networkStatus: NetworkStatus;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>({
    currentUser: null,
    users: [],
    transactions: [],
    notifications: [],
    language: 'ar',
    theme: 'dark',
    performance: {
      fpsLimit: 60,
      reduceAnimations: false,
      lowPowerMode: false,
    },
    supportMessages: [],
    networkStatus: 'online',
  });

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Polling for data when logged in
  const refreshData = useCallback(async () => {
    const user = state.currentUser;
    if (!user) return;

    try {
      const [users, transactions, notifications, supportMessages] = await Promise.all([
        (user.role === 'admin' || user.role === 'servant' || user.role === 'student')
          ? apiFetch('/users')
          : apiFetch(`/users/${user.id}`).then((u: User) => [u]),
        apiFetch(`/transactions?userId=${user.id}&role=${user.role}`),
        apiFetch(`/notifications?userId=${user.id}`),
        apiFetch(`/support-messages?userId=${user.id}&role=${user.role}`),
      ]);

      setState(prev => {
        const updatedCurrentUser = Array.isArray(users)
          ? users.find((u: User) => u.id === prev.currentUser?.id) || prev.currentUser
          : prev.currentUser;
        return {
          ...prev,
          users: Array.isArray(users) ? users : [users],
          transactions,
          notifications,
          supportMessages,
          currentUser: updatedCurrentUser,
          networkStatus: 'online',
        };
      });
    } catch (e) {
      console.warn('Polling error:', e);
      setState(prev => ({ ...prev, networkStatus: 'offline' }));
    }
  }, [state.currentUser?.id, state.currentUser?.role]);

  useEffect(() => {
    if (!state.currentUser) {
      if (pollRef.current) clearInterval(pollRef.current);
      setState(prev => ({ ...prev, transactions: [], notifications: [], supportMessages: [] }));
      return;
    }

    // Fetch immediately on login
    refreshData();

    // Poll every 3 seconds
    pollRef.current = setInterval(refreshData, 3000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [state.currentUser?.id, state.currentUser?.role, refreshData]);

  const login = useCallback(async (id: string) => {
    const cleanId = id.trim();
    try {
      const user = await apiFetch(`/users/${cleanId}`);
      setState(prev => ({ ...prev, currentUser: user }));
      return true;
    } catch {
      return false;
    }
  }, []);

  const logout = useCallback(() => {
    setState(prev => ({ ...prev, currentUser: null }));
  }, []);

  const distributeCoupons = useCallback(async (studentId: string, amount: number) => {
    if (!state.currentUser || (state.currentUser.role !== 'admin' && state.currentUser.role !== 'servant')) {
      throw new Error('Unauthorized');
    }

    await apiFetch('/distribute', {
      method: 'POST',
      body: JSON.stringify({ studentId, servantId: state.currentUser.id, amount }),
    });

    await refreshData();
  }, [state.currentUser, refreshData]);

  const createCanteenRequest = useCallback(async (amount: number, _discount?: number) => {
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    const qrData = JSON.stringify({
      type: 'payment_request',
      amount,
      canteenId: state.currentUser?.id,
      code,
      timestamp: Date.now()
    });

    await apiFetch('/payment-requests', {
      method: 'POST',
      body: JSON.stringify({ code, canteenId: state.currentUser?.id, amount, timestamp: Date.now() }),
    });

    return { qrData, manualCode: code };
  }, [state.currentUser?.id]);

  const generateTransaction = useCallback(async (amount: number, discount?: number) => {
    return createCanteenRequest(amount, discount);
  }, [createCanteenRequest]);

  const requestSpend = useCallback(async (_amount: number) => {
    return Math.floor(1000 + Math.random() * 9000).toString();
  }, []);

  const confirmSpend = useCallback(async (_spendCode: string) => {
    return true;
  }, []);

  const getStudentBalance = useCallback((studentId: string) => {
    const user = state.users.find(u => u.id === studentId);
    if (user && typeof user.balance === 'number') return user.balance;

    return state.transactions
      .filter(t => t.status === 'completed')
      .reduce((acc, t) => {
        if (t.toId === studentId || t.studentId === studentId) {
          if (t.type === 'distribute' || t.type === 'transfer') return acc + t.amount;
          if (t.type === 'spend') return acc - t.amount;
        }
        if (t.fromId === studentId) return acc - t.amount;
        return acc;
      }, 0);
  }, [state.users, state.transactions]);

  const getPendingSpend = useCallback((studentId: string) => {
    return state.transactions.find(
      t => t.fromId === studentId && t.type === 'spend' && t.status === 'pending'
    );
  }, [state.transactions]);

  const toggleLanguage = useCallback(() => {
    setState(prev => ({ ...prev, language: prev.language === 'en' ? 'ar' : 'en' }));
  }, []);

  const t = useCallback((key: string) => {
    return translations[state.language][key as keyof typeof translations['en']] || key;
  }, [state.language]);

  const purchaseItem = useCallback(async (amount: number, itemName: string, studentId?: string, canteenId?: string, paymentCode?: string) => {
    const targetStudentId = studentId || state.currentUser?.id;
    if (!targetStudentId) return false;

    const isPrivileged = state.currentUser?.role === 'admin' || state.currentUser?.role === 'servant';

    try {
      await apiFetch('/purchase', {
        method: 'POST',
        body: JSON.stringify({
          studentId: targetStudentId,
          canteenId: canteenId || '6001',
          amount,
          note: itemName,
          paymentCode,
          privileged: isPrivileged,
        }),
      });
      await refreshData();
      return true;
    } catch (e) {
      console.error('Purchase error:', e);
      return false;
    }
  }, [state.currentUser, refreshData]);

  const canteenSell = useCallback(async (studentId: string, amount: number, _discount?: number) => {
    if (!state.currentUser || state.currentUser.role !== 'canteen') return false;
    return purchaseItem(amount, 'شراء مباشر من الكانتين', studentId, state.currentUser.id);
  }, [state.currentUser, purchaseItem]);

  const adminWithdraw = useCallback(async (studentId: string, amount: number) => {
    if (!state.currentUser || (state.currentUser.role !== 'admin' && state.currentUser.role !== 'servant')) {
      throw new Error('Unauthorized');
    }
    await purchaseItem(amount, 'سحب إداري', studentId, state.currentUser.id);
  }, [state.currentUser, purchaseItem]);

  const transferCoupons = useCallback(async (toStudentId: string, amount: number) => {
    if (!state.currentUser || state.currentUser.role !== 'student') {
      return { success: false, error: 'غير مصرح' };
    }

    try {
      await apiFetch('/transfer', {
        method: 'POST',
        body: JSON.stringify({
          fromId: state.currentUser.id,
          toId: toStudentId,
          amount,
          fromName: state.currentUser.name,
        }),
      });
      await refreshData();
      return { success: true };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : 'فشل التحويل' };
    }
  }, [state.currentUser, refreshData]);

  const processQRTransaction = useCallback(async (qrData: string) => {
    try {
      const data = JSON.parse(qrData);
      if (data.type === 'payment_request' && data.amount && data.canteenId && data.code) {
        const success = await purchaseItem(data.amount, 'شراء من الكانتين', undefined, data.canteenId, data.code);
        if (success) return { success: true, amount: data.amount, canteenName: 'الكانتين' };
        return { success: false, error: 'رصيد غير كافٍ أو رمز مستخدم' };
      }
      return { success: false, error: 'رمز غير صالح' };
    } catch {
      return { success: false, error: 'رمز غير صالح' };
    }
  }, [purchaseItem]);

  const processManualCode = useCallback(async (code: string) => {
    try {
      const result = await apiFetch(`/payment-requests/${code}`);
      if (result.success && result.request) {
        const { amount, canteenId } = result.request;
        const success = await purchaseItem(amount, 'شراء من الكانتين', undefined, canteenId, code);
        if (success) return { success: true, amount, canteenName: 'الكانتين' };
        return { success: false, error: 'رصيد غير كافٍ أو رمز مستخدم' };
      }
      return { success: false, error: 'كود غير صالح' };
    } catch {
      return { success: false, error: 'فشل معالجة الكود' };
    }
  }, [purchaseItem]);

  const getPaymentRequest = useCallback(async (code: string) => {
    try {
      const result = await apiFetch(`/payment-requests/${code}`);
      if (result.success && result.request) {
        return { success: true, amount: result.request.amount, canteenName: 'الكانتين' };
      }
      return { success: false, error: 'كود غير صالح' };
    } catch {
      return { success: false, error: 'فشل جلب الطلب' };
    }
  }, []);

  const updatePerformance = useCallback((settings: Partial<PerformanceSettings>) => {
    setState(prev => ({
      ...prev,
      performance: { ...prev.performance, ...settings }
    }));
  }, []);

  const sendSupportMessage = useCallback(async (subject: string, message: string) => {
    if (!state.currentUser) return;
    await apiFetch('/support-messages', {
      method: 'POST',
      body: JSON.stringify({
        senderId: state.currentUser.id,
        senderName: state.currentUser.name,
        subject,
        message,
      }),
    });
    await refreshData();
  }, [state.currentUser, refreshData]);

  const sendMessageToStudent = useCallback(async (studentId: string, message: string) => {
    await apiFetch('/notifications', {
      method: 'POST',
      body: JSON.stringify({
        userId: studentId,
        title: 'رسالة جديدة',
        message,
        type: 'info',
      }),
    });
  }, []);

  const markMessageAsRead = useCallback(async (id: string) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    setState(prev => ({
      ...prev,
      notifications: prev.notifications.map(n => n.id === id ? { ...n, read: true } : n),
    }));
  }, []);

  const deleteMessage = useCallback(async (id: string) => {
    await apiFetch(`/notifications/${id}`, { method: 'DELETE' });
    setState(prev => ({
      ...prev,
      notifications: prev.notifications.filter(n => n.id !== id),
    }));
  }, []);

  const clearAllMessages = useCallback(async () => {
    if (!state.currentUser) return;
    await apiFetch(`/notifications?userId=${state.currentUser.id}`, { method: 'DELETE' });
    setState(prev => ({ ...prev, notifications: [] }));
  }, [state.currentUser]);

  const contextValue = React.useMemo(() => ({
    ...state,
    login,
    logout,
    distributeCoupons,
    createCanteenRequest,
    generateTransaction,
    requestSpend,
    confirmSpend,
    getStudentBalance,
    getPendingSpend,
    toggleLanguage,
    t,
    purchaseItem,
    canteenSell,
    adminWithdraw,
    transferCoupons,
    processQRTransaction,
    processManualCode,
    getPaymentRequest,
    pendingSyncCount: 0,
    updatePerformance,
    sendSupportMessage,
    sendMessageToStudent,
    markMessageAsRead,
    deleteMessage,
    clearAllMessages,
    networkStatus: state.networkStatus,
  }), [state, login, logout, distributeCoupons, createCanteenRequest, generateTransaction, requestSpend, confirmSpend, getStudentBalance, getPendingSpend, toggleLanguage, t, purchaseItem, canteenSell, adminWithdraw, transferCoupons, processQRTransaction, processManualCode, getPaymentRequest, updatePerformance, sendSupportMessage, sendMessageToStudent, markMessageAsRead, deleteMessage, clearAllMessages]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};
