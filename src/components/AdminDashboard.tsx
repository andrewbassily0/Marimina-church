// @ts-nocheck
import React, { useMemo, useState } from 'react';
import { useAppContext } from '../store/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, 
  TrendingUp, 
  History, 
  ArrowUpRight, 
  ArrowDownLeft,
  Store,
  UserCheck,
  FileText,
  Activity,
  MinusCircle,
  PlusCircle,
  Search,
  CheckCircle2,
  Gift,
  MessageSquare
} from 'lucide-react';
import { useNotifications } from './NotificationProvider';
import { format, isToday } from 'date-fns';
import { ar } from 'date-fns/locale';
import { playSuccessBeep } from '../utils/sound';

export const AdminDashboard: React.FC = React.memo(() => {
  const { currentUser, transactions, users, t, adminWithdraw, distributeCoupons, getStudentBalance, performance, supportMessages, markMessageAsRead, sendMessageToStudent, language } = useAppContext();
  const { addNotification } = useNotifications();
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [amount, setAmount] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionType, setActionType] = useState<'add' | 'withdraw'>('add');
  const [listGradeFilter, setListGradeFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [gradeFilter, setGradeFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [txGradeFilter, setTxGradeFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'charge' | 'spend'>('all');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'admin' | 'servant' | 'student' | 'canteen'>('all');

  const [activeTab, setActiveTab] = useState<'control' | 'reports' | 'transactions' | 'system'>('control');

  if (!currentUser || currentUser.role !== 'admin') return null;

  const tabs = [
    { id: 'control', label: t('balanceControl'), icon: <Gift size={18} /> },
    { id: 'reports', label: t('reports'), icon: <FileText size={18} /> },
    { id: 'transactions', label: t('transactions'), icon: <History size={18} /> },
    { id: 'system', label: t('system'), icon: <Users size={18} /> }
  ];

  const stats = useMemo(() => {
    const totalStudents = users.filter((u) => u.role === 'student').length;
    const totalServants = users.filter((u) => u.role === 'servant').length;
    const totalAdmins = users.filter((u) => u.role === 'admin').length;
    const totalCanteens = users.filter((u) => u.role === 'canteen').length;
    
    const canteenSalesToday = transactions
      .filter((tx) => tx.type === 'spend' && tx.status === 'completed' && isToday(new Date(tx.timestamp)))
      .reduce((acc, tx) => acc + tx.amount, 0);

    const totalDistributed = transactions
      .filter((tx) => tx.type === 'distribute')
      .reduce((acc, tx) => acc + tx.amount, 0);

    return { totalStudents, totalServants, totalAdmins, totalCanteens, canteenSalesToday, totalDistributed };
  }, [transactions, users]);

  const canteenReports = useMemo(() => {
    const canteens = users.filter(u => u.role === 'canteen');
    return canteens.map(c => {
      const totalSales = transactions
        .filter(tx => tx.type === 'spend' && tx.canteenId === c.id && tx.status === 'completed')
        .reduce((acc, tx) => acc + tx.amount, 0);
      return { ...c, totalSales };
    }).sort((a, b) => b.totalSales - a.totalSales);
  }, [users, transactions]);

  const studentReports = useMemo(() => {
    const students = users.filter(u => {
      if (u.role !== 'student') return false;
      if (gradeFilter !== 'all' && u.grade?.toString() !== gradeFilter) return false;
      return true;
    });
    return students.map(s => {
      const totalSpent = transactions
        .filter(tx => tx.type === 'spend' && tx.studentId === s.id && tx.status === 'completed')
        .reduce((acc, tx) => acc + tx.amount, 0);
      return { ...s, totalSpent };
    }).sort((a, b) => b.totalSpent - a.totalSpent);
  }, [users, transactions, gradeFilter]);

  // Filter students for balance control - MEMOIZED
  const filteredStudents = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return users.filter(
      (u) => u.role === 'student' && (u.name.toLowerCase().includes(query) || u.id.toLowerCase().includes(query))
    );
  }, [users, searchQuery]);

  const filteredTransactions = useMemo(() => {
    let txs = transactions.slice().reverse();
    
    // Filter by Grade
    if (txGradeFilter !== 'all') {
      txs = txs.filter(tx => {
        const student = users.find(u => u.id === tx.studentId);
        return student && student.grade?.toString() === txGradeFilter;
      });
    }

    // Filter by Type
    if (txTypeFilter === 'charge') {
      txs = txs.filter(tx => tx.type === 'distribute');
    } else if (txTypeFilter === 'spend') {
      txs = txs.filter(tx => tx.type === 'spend');
    }

    return txs;
  }, [transactions, users, txGradeFilter, txTypeFilter]);

  const filteredDirectoryUsers = useMemo(() => {
    if (userRoleFilter === 'all') return users;
    return users.filter(u => u.role === userRoleFilter);
  }, [users, userRoleFilter]);

  const studentBalances = useMemo(() => {
    let students = users.filter(u => u.role === 'student');
    if (listGradeFilter !== 'all') {
      students = students.filter(s => s.grade?.toString() === listGradeFilter);
    }
    
    return students.map(s => ({
      ...s,
      balance: getStudentBalance(s.id)
    })).sort((a, b) => b.balance - a.balance);
  }, [users, getStudentBalance, listGradeFilter]);

  const [loading, setLoading] = useState(false);

  const handleAction = async (type: 'add' | 'withdraw') => {
    if (!selectedStudentId || amount <= 0 || loading) return;

    setLoading(true);
    try {
      setActionType(type);
      if (type === 'add') {
        console.log(`Admin attempting to add ${amount} coupons to ${selectedStudentId}`);
        await distributeCoupons(selectedStudentId, amount);
        addNotification({
          title: t('transactionSuccess'),
          message: t('couponSuccess'),
          type: 'success',
          role: 'admin'
        });
        playSuccessBeep();
      } else {
        console.log(`Admin attempting to withdraw ${amount} coupons from ${selectedStudentId}`);
        await adminWithdraw(selectedStudentId, amount);
        addNotification({
          title: t('transactionSuccess'),
          message: t('withdrawSuccess'),
          type: 'success',
          role: 'admin'
        });
      }
      
      setSelectedStudentId('');
      setAmount(1);
    } catch (error: any) {
      console.error('Admin action failed:', error);
      let errorMessage = t('errorOccurred');
      
      try {
        const parsedError = JSON.parse(error.message);
        errorMessage = parsedError.error || errorMessage;
      } catch (e) {
        errorMessage = error.message || errorMessage;
      }

      addNotification({
        title: t('errorOccurred'),
        message: errorMessage,
        type: 'error',
        role: 'admin'
      });
    } finally {
      setLoading(false);
    }
  };

  const unreadMessagesCount = supportMessages.filter(m => m.status === 'unread').length;

  return (
    <div className="space-y-6 md:space-y-8 pb-12 w-full">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 px-2 md:px-0">
        <StatCard
          title={t('totalStudents')}
          value={stats.totalStudents}
          icon={<Users className="text-blue-400 w-5 h-5 md:w-6 md:h-6" />}
          trend={`+2 ${t('new')}`}
          color="blue"
        />
        <StatCard
          title={t('admins')}
          value={stats.totalAdmins}
          icon={<UserCheck className="text-purple-400 w-5 h-5 md:w-6 md:h-6" />}
          trend={`${stats.totalAdmins} ${t('active')}`}
          color="purple"
        />
        <StatCard
          title={t('servants')}
          value={stats.totalServants}
          icon={<Users className="text-green-400 w-5 h-5 md:w-6 md:h-6" />}
          trend={`${stats.totalServants} ${t('active')}`}
          color="green"
        />
        <StatCard
          title={t('canteenSalesToday')}
          value={`${stats.canteenSalesToday} 🎫`}
          icon={<TrendingUp className="coupon-red w-5 h-5 md:w-6 md:h-6" />}
          trend={t('direct')}
          color="orange"
        />
        <StatCard
          title={t('totalDistributed')}
          value={`${stats.totalDistributed} 🎫`}
          icon={<ArrowUpRight className="coupon-green w-5 h-5 md:w-6 md:h-6" />}
          trend={t('cumulative')}
          color="green"
        />
        <StatCard
          title={t('supportMessages')}
          value={unreadMessagesCount}
          icon={<MessageSquare className="text-purple-400 w-5 h-5 md:w-6 md:h-6" />}
          trend={`${supportMessages.length} ${t('totalLabel')}`}
          color="purple"
        />
      </div>

      {/* Support Messages Section */}
      <div className="glass-card rounded-2xl md:rounded-3xl p-4 md:p-8 border border-purple-500/30 bg-black/40 backdrop-blur-lg shadow-2xl mx-2 md:mx-0">
        <div className="flex items-center gap-3 md:gap-4 mb-4 md:mb-6">
          <div className="p-2 md:p-3 bg-purple-500/20 rounded-xl md:rounded-2xl border border-purple-500/30">
            <MessageSquare className="text-purple-400 w-6 h-6 md:w-8 md:h-8" />
          </div>
          <h3 className="text-xl md:text-2xl font-black text-white">{t('supportMessagesTitle')}</h3>
        </div>

        <div className="space-y-4 max-h-96 overflow-y-auto custom-scrollbar pr-2">
          {supportMessages.length > 0 ? (
            supportMessages.slice().reverse().map((msg) => (
              <div 
                key={msg.id} 
                className={`p-4 rounded-xl border transition-all ${
                  msg.status === 'unread' 
                    ? 'bg-purple-900/20 border-purple-500/50 shadow-lg shadow-purple-900/10' 
                    : 'bg-white/5 border-white/5 opacity-70 hover:opacity-100'
                }`}
                onClick={async () => await markMessageAsRead(msg.id)}
              >
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h4 className="font-bold text-white text-sm md:text-base">{msg.subject}</h4>
                    <p className="text-[10px] md:text-xs text-slate-400 font-mono mt-1">
                      {msg.senderName} ({msg.senderId}) • {format(msg.timestamp, 'Pp', { locale: ar })}
                    </p>
                  </div>
                  {msg.status === 'unread' && (
                    <span className="bg-purple-500 text-white text-[9px] md:text-[10px] font-bold px-2 py-1 rounded-full animate-pulse">
                      {t('new')}
                    </span>
                  )}
                </div>
                <p className="text-xs md:text-sm text-slate-300 leading-relaxed bg-black/20 p-3 rounded-lg border border-white/5">
                  {msg.message}
                </p>
              </div>
            ))
          ) : (
            <div className="text-center py-12 text-slate-500 font-bold bg-white/5 rounded-xl border border-white/5">
              {t('noSupportMessages')}
            </div>
          )}
        </div>
      </div>

      {/* Global Balance Control Section */}
      <div className="glass-card rounded-2xl md:rounded-3xl border border-red-500/30 bg-black/40 backdrop-blur-xl shadow-2xl mx-2 md:mx-0 overflow-hidden">
        <div className="bg-gradient-to-r from-red-600/20 to-transparent p-4 md:p-6 border-b border-white/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Gift className="text-red-400 w-5 h-5 md:w-6 md:h-6" />
              <h3 className="text-lg md:text-xl font-black text-white uppercase tracking-tight">{t('balanceControl')} 🎫</h3>
            </div>
            <span className="text-[10px] md:text-sm text-red-400 font-black bg-red-500/10 px-3 py-1 rounded-full border border-red-500/20">
              {filteredStudents.length} {t('studentCount')}
            </span>
          </div>
        </div>

        <div className="p-4 md:p-8 space-y-6 md:space-y-8">
          <div>
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-4 gap-3">
              <label className="text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-widest">
                {t('selectStudent')}
              </label>
            </div>
            <div className="relative mb-6">
              <Search className="absolute ltr:left-4 rtl:right-4 top-1/2 -translate-y-1/2 text-red-500/50 w-5 h-5" />
              <input
                type="text"
                placeholder={t('searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-black/50 border border-red-500/30 rounded-xl md:rounded-2xl py-4 md:py-6 ltr:pl-12 ltr:pr-4 rtl:pr-12 rtl:pl-4 text-base md:text-2xl font-black text-white focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all placeholder:text-slate-600 min-h-[56px]"
              />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
              {filteredStudents.map((student) => (
                <motion.div
                  key={student.id}
                  id={`student-${student.id}`}
                  whileHover={performance.reduceAnimations ? {} : { scale: 1.01 }}
                  whileTap={performance.reduceAnimations ? {} : { scale: 0.99 }}
                  onClick={() => {
                    setSelectedStudentId(student.id);
                    document.getElementById(`student-${student.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }}
                  className={`p-4 md:p-5 rounded-xl md:rounded-2xl cursor-pointer border transition-all relative overflow-hidden ${
                    selectedStudentId === student.id
                      ? 'bg-red-600/20 border-red-500 shadow-lg shadow-red-600/20'
                      : 'bg-black/40 border-white/10 hover:border-red-500/50'
                  }`}
                >
                  {selectedStudentId === student.id && (
                    <div className="absolute top-0 ltr:right-0 rtl:left-0 p-1">
                      <CheckCircle2 size={14} className="text-red-500" />
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <p className={`font-black text-base md:text-2xl leading-tight flex-1 whitespace-normal break-words ${selectedStudentId === student.id ? 'text-white' : 'text-slate-200'}`}>
                        {student.name}
                      </p>
                      <div className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl border shrink-0 min-w-[80px] md:min-w-[110px] ${selectedStudentId === student.id ? 'bg-amber-600/30 border-amber-500/50' : 'bg-amber-900/20 border-amber-500/10'}`}>
                        <span className={`font-black text-base md:text-2xl ${selectedStudentId === student.id ? 'text-amber-300' : 'text-amber-400'}`}>{getStudentBalance(student.id)}</span>
                        <span className={`text-[10px] md:text-xs font-black ${selectedStudentId === student.id ? 'text-amber-200/80' : 'text-amber-500/70'}`}>{t('coupon')} 🎫</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="text-[11px] md:text-sm text-slate-400 font-mono bg-black/30 px-2 py-1 rounded-lg border border-white/5">{student.id}</p>
                      {student.grade && (
                        <p className="text-[11px] md:text-sm text-red-400 font-black bg-red-500/5 px-2 py-1 rounded-lg border border-red-500/10">
                          {t(`grade${student.grade}` as any)}
                        </p>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-4 p-4 md:p-6 bg-black/40 rounded-2xl md:rounded-3xl border border-white/5">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 md:gap-6">
              <div className="flex flex-col items-center sm:items-start shrink-0 w-full sm:w-auto">
                <label htmlFor="admin-amount" className="block text-xs md:text-sm font-black text-red-400 mb-3 uppercase tracking-widest">
                  {t('count')}
                </label>
                <div className="flex items-center justify-center gap-4 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setAmount(Math.max(1, amount - 1))}
                    className="w-14 h-14 md:w-20 md:h-20 rounded-2xl md:rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center text-2xl md:text-4xl hover:bg-white/10 transition-colors text-white shadow-lg shrink-0 touch-manipulation"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    id="admin-amount"
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(parseInt(e.target.value) || 1)}
                    className="w-20 h-14 md:w-32 md:h-20 bg-black/50 border border-red-500/30 rounded-2xl md:rounded-3xl px-2 md:px-4 py-2 md:py-4 text-center text-2xl md:text-5xl font-black text-red-400 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner shrink-0"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setAmount(amount + 1)}
                    className="w-14 h-14 md:w-20 md:h-20 rounded-2xl md:rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center text-2xl md:text-4xl hover:bg-white/10 transition-colors text-white shadow-lg shrink-0 touch-manipulation"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex gap-4 md:gap-6 w-full flex-1">
                <button
                  type="button"
                  onClick={() => handleAction('add')}
                  disabled={!selectedStudentId || amount <= 0 || loading}
                  className="flex-1 h-16 md:h-24 flex flex-row items-center justify-center gap-3 md:gap-4 bg-green-600 hover:bg-green-500 text-white font-black text-base md:text-3xl rounded-2xl md:rounded-3xl shadow-xl shadow-green-600/20 transition-all border border-green-400/30 disabled:opacity-50 disabled:cursor-not-allowed px-4 touch-manipulation"
                >
                  {loading && actionType === 'add' ? (
                    <div className="w-6 h-6 border-4 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <PlusCircle size={24} className="md:w-8 md:h-8 shrink-0" />
                  )}
                  <span className="whitespace-nowrap">{t('add')}</span>
                </button>
                
                <button
                  type="button"
                  onClick={() => handleAction('withdraw')}
                  disabled={!selectedStudentId || amount <= 0 || loading}
                  className="flex-1 h-16 md:h-24 flex flex-row items-center justify-center gap-3 md:gap-4 bg-red-600 hover:bg-red-500 text-white font-black text-base md:text-3xl rounded-2xl md:rounded-3xl shadow-xl shadow-red-600/20 transition-all border border-red-400/30 disabled:opacity-50 disabled:cursor-not-allowed px-4 touch-manipulation"
                >
                  {loading && actionType === 'withdraw' ? (
                    <div className="w-6 h-6 border-4 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <MinusCircle size={24} className="md:w-8 md:h-8 shrink-0" />
                  )}
                  <span className="whitespace-nowrap">{t('withdraw')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Students Balance List Section */}
      <div className="glass-card rounded-2xl md:rounded-3xl border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl mx-2 md:mx-0">
        <div className="p-4 md:p-6 border-b border-white/10 bg-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Users className="text-blue-400" size={24} />
            <div className="flex items-center gap-2">
              <h3 className="text-2xl font-black text-white">{t('studentsList')} 🎫</h3>
              <span className="bg-blue-500/20 text-blue-300 text-sm font-bold px-3 py-1.5 rounded-lg border border-blue-500/20">
                {studentBalances.length}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-black/40 p-1 rounded-xl border border-white/10">
            <select
              value={listGradeFilter}
              onChange={(e) => setListGradeFilter(e.target.value as any)}
              className="bg-transparent text-white text-base font-bold px-6 py-4 sm:py-3 rounded-lg focus:outline-none cursor-pointer hover:bg-white/5 transition-colors min-h-[50px]"
              dir={language === 'ar' ? 'rtl' : 'ltr'}
            >
              <option value="all" className="bg-slate-900 text-white">{t('filterAll')}</option>
              <option value="1" className="bg-slate-900 text-white">{t('filterGrade1')}</option>
              <option value="2" className="bg-slate-900 text-white">{t('filterGrade2')}</option>
              <option value="3" className="bg-slate-900 text-white">{t('filterGrade3')}</option>
            </select>
          </div>
        </div>
        <div className="w-full overflow-x-auto rounded-lg border border-slate-700">
          <table className="w-full min-w-full border-collapse text-start">
            <thead className="bg-slate-800/50">
              <tr className="text-slate-400 font-black uppercase tracking-widest text-xs md:text-sm">
                <th className="px-4 md:px-8 py-4 md:py-6 border-r border-b border-white/10 text-start whitespace-nowrap">{t('student')}</th>
                <th className="px-4 md:px-8 py-4 md:py-6 border-r border-b border-white/10 text-start hidden sm:table-cell whitespace-nowrap">{t('id')}</th>
                <th className="px-4 md:px-8 py-4 md:py-6 border-r border-b border-white/10 text-start whitespace-nowrap">{t('grade')}</th>
                <th className="px-4 md:px-8 py-4 md:py-6 border-b border-white/10 text-start whitespace-nowrap">{t('totalCouponsLabel')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {studentBalances.map((s) => (
                <tr key={s.id} className="hover:bg-white/5 even:bg-white/[0.02] transition-colors content-auto">
                  <td className="px-4 md:px-8 py-5 md:py-7 font-bold text-white text-start text-sm md:text-lg border-r border-white/10 wrap-cell">{s.name}</td>
                  <td className="px-4 md:px-8 py-5 md:py-7 font-mono text-slate-400 text-start text-xs md:text-base border-r border-white/10 hidden sm:table-cell">{s.id}</td>
                  <td className="px-4 md:px-8 py-5 md:py-7 text-slate-300 text-start text-xs md:text-base border-r border-white/10">{t(`grade${s.grade}` as any)}</td>
                  <td className="px-4 md:px-8 py-5 md:py-7 font-black text-orange-400 text-start text-sm md:text-lg whitespace-nowrap">{s.balance} {t('coupon')} 🎫</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8 mx-2 md:mx-0">
        {/* Canteen Sales Report */}
        <div className="glass-card rounded-2xl md:rounded-3xl border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl">
          <div className="p-4 md:p-6 border-b border-white/10 bg-white/5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Store className="coupon-red" size={24} />
              <h3 className="text-xl font-black text-white">{t('canteenSalesReport')} 🎫</h3>
            </div>
            <FileText size={20} className="text-slate-500" />
          </div>
          <div className="w-full overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full min-w-full text-xs border-collapse text-start">
              <thead className="bg-slate-800/50">
                <tr className="text-slate-400 font-black uppercase tracking-widest text-[10px] md:text-xs">
                  <th className="px-3 md:px-6 py-3 md:py-4 border-r border-b border-white/10 text-start whitespace-nowrap">{t('canteen')}</th>
                  <th className="px-3 md:px-6 py-3 md:py-4 border-r border-b border-white/10 text-start hidden sm:table-cell whitespace-nowrap">{t('id')}</th>
                  <th className="px-3 md:px-6 py-3 md:py-4 border-b border-white/10 text-start whitespace-nowrap">{t('totalSales')}</th>
                </tr>
              </thead>
            <tbody className="divide-y divide-white/10">
                {canteenReports.map((c) => (
                  <tr key={c.id} className="hover:bg-white/5 even:bg-white/[0.02] transition-colors">
                    <td className="px-3 md:px-6 py-3 md:py-5 font-bold text-white text-start text-[11px] md:text-base border-r border-white/10 wrap-cell" title={c.name}>{c.name}</td>
                    <td className="px-3 md:px-6 py-3 md:py-5 font-mono text-slate-400 text-start text-[10px] md:text-sm border-r border-white/10 hidden sm:table-cell">{c.id}</td>
                    <td className="px-3 md:px-6 py-3 md:py-5 font-black coupon-red text-start text-[11px] md:text-base whitespace-nowrap">{c.totalSales} 🎫</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Student Spending Report */}
        <div className="glass-card rounded-2xl md:rounded-3xl border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl">
          <div className="p-4 md:p-6 border-b border-white/10 bg-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <UserCheck className="coupon-blue" size={24} />
              <h3 className="text-xl font-black text-white">{t('studentSpendingReport')} 🎫</h3>
            </div>
            
            <div className="flex items-center gap-2 bg-black/40 p-1 rounded-xl border border-white/10">
              <select
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value as any)}
                className="bg-transparent text-white text-sm font-bold px-4 py-3 sm:py-2 rounded-lg focus:outline-none cursor-pointer hover:bg-white/5 transition-colors min-h-[44px]"
                dir={language === 'ar' ? 'rtl' : 'ltr'}
              >
                <option value="all" className="bg-slate-900 text-white">{t('filterAll')}</option>
                <option value="1" className="bg-slate-900 text-white">{t('filterGrade1')}</option>
                <option value="2" className="bg-slate-900 text-white">{t('filterGrade2')}</option>
                <option value="3" className="bg-slate-900 text-white">{t('filterGrade3')}</option>
              </select>
            </div>
          </div>
          <div className="w-full overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-start whitespace-nowrap min-w-full border-collapse">
              <thead className="bg-slate-800/50">
                <tr className="text-slate-400 text-[10px] md:text-xs font-black uppercase tracking-widest">
                  <th className="px-3 md:px-6 py-3 md:py-4 text-start border-r border-b border-white/10 wrap-cell">{t('student')}</th>
                  <th className="px-3 md:px-6 py-3 md:py-4 text-start border-b border-white/10">{t('totalSpent')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {studentReports.map((s) => (
                  <tr key={s.id} className="hover:bg-white/5 even:bg-white/[0.02] transition-colors content-auto">
                    <td className="px-3 md:px-6 py-3 md:py-5 text-start border-r border-white/10 wrap-cell">
                      <p className="font-black text-white text-[11px] md:text-lg">{s.name}</p>
                    </td>
                    <td className="px-3 md:px-6 py-3 md:py-5 font-black coupon-red text-start text-[11px] md:text-lg whitespace-nowrap">{s.totalSpent} 🎫</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="glass-card rounded-2xl md:rounded-3xl border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl mx-2 md:mx-0">
        <div className="p-4 md:p-6 border-b border-white/10 bg-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Activity className="text-orange-400" size={24} />
            <h3 className="text-xl font-black text-white">{t('recentTransactions')}</h3>
          </div>
          
          <div className="flex flex-col sm:flex-row items-center gap-2">
            <div className="flex items-center gap-2 bg-black/40 p-1 rounded-xl border border-white/10">
              <button 
                onClick={() => setTxTypeFilter('all')}
                className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all ${txTypeFilter === 'all' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                {t('allLabel')}
              </button>
              <button 
                onClick={() => setTxTypeFilter('charge')}
                className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all ${txTypeFilter === 'charge' ? 'bg-green-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                {t('chargeLabel')}
              </button>
              <button 
                onClick={() => setTxTypeFilter('spend')}
                className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all ${txTypeFilter === 'spend' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                {t('spendLabel')}
              </button>
            </div>

            <div className="flex items-center gap-2 bg-black/40 p-1 rounded-xl border border-white/10">
              <select
                value={txGradeFilter}
                onChange={(e) => setTxGradeFilter(e.target.value as any)}
                className="bg-transparent text-white text-sm font-bold px-4 py-3 sm:py-2 rounded-lg focus:outline-none cursor-pointer hover:bg-white/5 transition-colors min-h-[44px]"
                dir={language === 'ar' ? 'rtl' : 'ltr'}
              >
                <option value="all" className="bg-slate-900 text-white">{t('filterAll')}</option>
                <option value="1" className="bg-slate-900 text-white">{t('filterGrade1')}</option>
                <option value="2" className="bg-slate-900 text-white">{t('filterGrade2')}</option>
                <option value="3" className="bg-slate-900 text-white">{t('filterGrade3')}</option>
              </select>
            </div>
          </div>
        </div>
        <div className="w-full overflow-x-auto overflow-y-hidden pb-2">
          <div className="flex flex-col whitespace-nowrap min-w-max">
          {filteredTransactions.map((tx) => {
            const isCharge = tx.type === 'distribute';
            const colorClass = isCharge ? 'coupon-green' : 'coupon-red';
            const sign = isCharge ? '+' : '-';
            const student = users.find(u => u.id === tx.studentId);
            
            // Determine performer
            let performerName = '';
            let actionLabel = t('byLabel');
            
            if (isCharge) {
                const servant = users.find(u => u.id === tx.servantId);
                performerName = servant ? servant.name : t('servant');
            } else if (tx.type === 'spend') {
                const canteen = users.find(u => u.id === tx.canteenId);
                performerName = canteen ? canteen.name : t('canteen');
                actionLabel = t('toActionLabel');
            } else {
                 // Withdraw
                 if (tx.canteenId) {
                     const p = users.find(u => u.id === tx.canteenId);
                     if (p) {
                         performerName = p.name;
                     } else {
                         // Try to extract from note if user not found
                         const noteName = tx.note?.startsWith('سحب رصيد بواسطة ') ? tx.note.split('بواسطة ')[1] : null;
                         performerName = noteName || 'Admin';
                     }
                 } else {
                     const noteName = tx.note?.startsWith('سحب رصيد بواسطة ') ? tx.note.split('بواسطة ')[1] : null;
                     performerName = noteName || 'Admin';
                 }
            }
            
            return (
              <div key={tx.id} className="flex items-center justify-between p-3 md:p-5 border-b border-white/10 hover:bg-white/5 even:bg-white/[0.02] transition-colors gap-2 md:gap-4 content-auto">
                {/* Time/Date - Start Side */}
                <div className="text-start w-1/4 min-w-[60px] md:min-w-[100px] border-r border-white/10 pr-2 md:pr-4">
                  <p className="text-slate-400 text-[9px] md:text-xs font-mono font-bold">
                    {format(tx.timestamp, 'p', { locale: ar })}
                  </p>
                  <p className="text-slate-500 text-[8px] md:text-[10px] font-bold">
                    {format(tx.timestamp, 'P', { locale: ar })}
                  </p>
                </div>

                {/* User Name & Grade - Center */}
                <div className="text-center flex-1 px-2 md:px-4 min-w-0 border-r border-white/10">
                  <p className="text-white font-black text-[11px] md:text-lg leading-tight truncate">
                    {student ? student.name : t('unknownUser')}
                  </p>
                  <p className="text-[8px] md:text-[11px] text-slate-500 mt-0.5 md:mt-1 font-bold">
                    {isCharge ? t('distribute') : (tx.note?.includes('سحب رصيد') ? t('withdraw') : t('spend'))}
                  </p>
                </div>

                {/* Amount & Icon - End Side */}
                <div className="text-end w-1/4 min-w-[70px] md:min-w-[120px] flex flex-col items-end justify-center gap-0.5 md:gap-1 pl-2 md:pl-4">
                  <div className="flex items-center gap-1 md:gap-2" dir="ltr">
                    <span className={`font-black text-sm md:text-xl ${colorClass}`}>
                      {sign}{tx.amount}
                    </span>
                    <div className={`w-5 h-5 md:w-8 md:h-8 rounded-full flex items-center justify-center ${isCharge ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
                      <span className="text-[10px] md:text-sm">🎫</span>
                    </div>
                  </div>
                  {tx.discount ? (
                    <p className="text-green-400 text-[8px] md:text-[11px] font-bold">
                      {language === 'ar' ? 'خصم:' : 'Discount:'} {tx.discount}
                    </p>
                  ) : null}
                  <p className="text-[8px] md:text-[10px] text-slate-400 font-bold max-w-full truncate opacity-60" dir={language === 'ar' ? 'rtl' : 'ltr'}>
                    {actionLabel}: {performerName}
                  </p>
                </div>
              </div>
            );
          })}
          {filteredTransactions.length === 0 && (
            <div className="p-8 text-center text-slate-500 font-bold">
              {t('noTransactions')}
            </div>
          )}
        </div>
      </div>
    </div>

      {/* User Directory */}
      <div className="glass-card rounded-2xl md:rounded-3xl border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl mx-2 md:mx-0">
        <div className="p-4 md:p-6 border-b border-white/10 bg-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Users className="text-purple-400" size={24} />
            <div className="flex items-center gap-2">
              <h3 className="text-2xl font-black text-white">{t('userDirectory')}</h3>
              <span className="bg-purple-500/20 text-purple-300 text-sm font-bold px-3 py-1.5 rounded-lg border border-purple-500/20">
                {filteredDirectoryUsers.length}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-2 bg-black/40 p-1 rounded-xl border border-white/10">
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value as any)}
              className="bg-transparent text-white text-base font-bold px-6 py-4 sm:py-3 rounded-lg focus:outline-none cursor-pointer hover:bg-white/5 transition-colors min-h-[50px]"
              dir={language === 'ar' ? 'rtl' : 'ltr'}
            >
              <option value="all" className="bg-slate-900 text-white">{t('filterRoleAll')}</option>
              <option value="admin" className="bg-slate-900 text-white">{t('filterRoleAdmin')}</option>
              <option value="servant" className="bg-slate-900 text-white">{t('filterRoleServant')}</option>
              <option value="student" className="bg-slate-900 text-white">{t('filterRoleStudent')}</option>
              <option value="canteen" className="bg-slate-900 text-white">{t('filterRoleCanteen')}</option>
            </select>
          </div>
        </div>
        <div className="w-full overflow-x-auto rounded-lg border border-white/10">
          <table className="w-full text-start whitespace-nowrap min-w-[700px] border-collapse">
            <thead className="bg-slate-800/50">
              <tr className="text-slate-400 text-xs md:text-sm font-black uppercase tracking-widest">
                <th className="px-4 md:px-8 py-4 md:py-6 text-start border-r border-b border-white/10">{t('name')}</th>
                <th className="px-4 md:px-8 py-4 md:py-6 text-start border-r border-b border-white/10"><span className="ltr-inline">{t('id')}</span></th>
                <th className="px-4 md:px-8 py-4 md:py-6 text-start border-r border-b border-white/10">{t('role')}</th>
                <th className="px-4 md:px-8 py-4 md:py-6 text-start border-b border-white/10">{t('active')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredDirectoryUsers.map((u) => (
                <tr key={u.id} className="hover:bg-white/5 even:bg-white/[0.02] transition-colors">
                  <td className="px-4 md:px-8 py-5 md:py-7 font-bold text-white text-start text-sm md:text-lg border-r border-white/10 wrap-cell">
                    {u.name}
                  </td>
                  <td className="px-4 md:px-8 py-5 md:py-7 font-mono text-slate-400 text-start text-xs md:text-base border-r border-white/10"><span className="ltr-inline">{u.id}</span></td>
                  <td className="px-4 md:px-8 py-5 md:py-7 text-slate-300 text-start text-xs md:text-base border-r border-white/10">
                    {t(u.role)}
                  </td>
                  <td className="px-4 md:px-8 py-5 md:py-7 text-start">
                    <span className="px-3 py-1.5 rounded-lg bg-green-500/20 text-green-400 text-xs md:text-sm font-bold border border-green-500/30">
                      {t('active')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* System Audit Logs */}
      <div className="glass-card rounded-2xl md:rounded-3xl border border-white/20 bg-black/40 backdrop-blur-xl shadow-2xl mx-2 md:mx-0">
        <div className="p-4 md:p-6 border-b border-white/10 bg-white/5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <History className="text-blue-400" size={24} />
            <h3 className="text-xl font-black text-white">{t('auditLogs')} 🛡️</h3>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/10">
            <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400">
              <UserCheck size={20} />
            </div>
            <div>
              <p className="text-white font-bold text-sm">{t('newAdminLogin')}</p>
              <p className="text-slate-500 text-xs">{t('fiveMinutesAgo')} • IP: 192.168.1.1</p>
            </div>
          </div>
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/10">
            <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center text-orange-400">
              <Activity size={20} />
            </div>
            <div>
              <p className="text-white font-bold text-sm">{t('canteenPermissionsUpdated')}</p>
              <p className="text-slate-500 text-xs">{t('anHourAgo')} • {t('by')}: {t('admin')}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

const StatCard: React.FC<{ title: string; value: string | number; icon: React.ReactNode; trend: string; color: string }> = ({
  title, value, icon, trend, color
}) => {
  const { performance } = useAppContext();
  return (
    <motion.div
      whileHover={performance.reduceAnimations ? {} : { y: -5 }}
      className="glass-card p-4 md:p-6 rounded-2xl md:rounded-3xl border border-white/10 bg-black/20 backdrop-blur-xl shadow-xl"
    >
      <div className="flex justify-between items-start mb-3 md:mb-4">
        <div className={`p-2 md:p-3 rounded-xl md:rounded-2xl bg-black/40 border border-white/10 shadow-inner`}>
          {icon}
        </div>
        <span className={`text-[8px] md:text-[10px] font-black px-1.5 md:py-1 rounded-lg bg-white/5 text-slate-400 border border-white/10 uppercase tracking-widest`}>
          {trend}
        </span>
      </div>
      <h4 className="text-slate-400 text-[9px] md:text-xs font-black mb-0.5 md:mb-1 uppercase tracking-widest">{title}</h4>
      <p className="text-xl md:text-3xl font-black text-white">{value}</p>
    </motion.div>
  );
};
