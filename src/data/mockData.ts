import { User } from '../types';

// COUPON VALUES (Configurable)
export const COUPON_VALUES: { [key: string]: number } = {
  '1': 10,
  '2': 15,
  '3': 20,
  '4': 25,
  '5': 30,
  '6': 35,
};

// PRE-DEFINED USERS LIST
// This list will be populated with the specific Names and IDs provided by the user.
export const mockUsers: User[] = [
  // Admin
  { id: '1001', name: 'جورج اسحاق', role: 'admin', grade: null },

  // Servants
  { id: '2001', name: 'مينا جورج', role: 'servant', grade: 1 },
  { id: '2002', name: 'شريف شاكر', role: 'servant', grade: 1 },
  { id: '2003', name: 'رامي كمال', role: 'servant', grade: 2 },
  { id: '2004', name: 'مارينا عادل', role: 'servant', grade: 3 },

  // Users (Students)
  { id: '3001', name: 'فادى - الصف الأول الثانوي', role: 'student', grade: 1 },
  { id: '3002', name: 'مارك مجدي - الصف الأول الثانوي', role: 'student', grade: 1 },
  { id: '4002', name: 'ستيفن اشرف - الصف الثاني الثانوي', role: 'student', grade: 2 },
  { id: '4003', name: 'ديفيد عماد - الصف الثاني الثانوي', role: 'student', grade: 2 },
  { id: '5003', name: 'يوسف ريمون - الصف الثالث الثانوي', role: 'student', grade: 3 },
  { id: '5004', name: 'بيتر سامي - الصف الثالث الثانوي', role: 'student', grade: 3 },

  // Canteen
  { id: '6001', name: 'الكانتين', role: 'canteen', grade: null },
];
