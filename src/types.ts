export type Role = 'admin' | 'canteen' | 'servant' | 'student';
export type Grade = string | number | null;
export type Language = 'ar' | 'en';
export type Theme = 'light' | 'dark';

export interface User {
  id: string;
  name: string;
  role: Role;
  grade: Grade;
  balance?: number; // Current coupon balance
}

export interface Transaction {
  id: string;
  type: 'distribute' | 'spend' | 'transfer';
  amount: number;
  timestamp: number;
  studentId: string;
  servantId?: string; // For distribute
  canteenId?: string; // For spend
  fromId?: string; // For transfer
  toId?: string; // For transfer
  status: 'completed' | 'pending' | 'cancelled' | 'expired';
  expiresAt?: number; // Expiration timestamp
  spendCode?: string; // Random 4-digit code for pending spends
  note?: string; // Optional note for the transaction
  discount?: number; // Discount amount applied
}

export type NetworkStatus = 'online' | 'weak' | 'offline';
export type FPSLimit = 30 | 60;

export interface PerformanceSettings {
  fpsLimit: FPSLimit;
  reduceAnimations: boolean;
  lowPowerMode: boolean;
}

export interface SupportMessage {
  id: string;
  senderId: string;
  senderName: string;
  subject: string;
  message: string;
  timestamp: number;
  status: 'unread' | 'read';
}

export interface AppNotification {
  id: string;
  userId: string; // The user this notification is for ('all' for broadcast, or specific role like 'admin')
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  timestamp: number;
  read: boolean;
  link?: string;
}

export interface AppState {
  users: User[];
  transactions: Transaction[];
  supportMessages: SupportMessage[];
  notifications: AppNotification[];
  currentUser: User | null;
  language: Language;
  theme: Theme;
  networkStatus: NetworkStatus;
  performance: PerformanceSettings;
}
