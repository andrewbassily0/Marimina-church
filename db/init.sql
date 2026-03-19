-- Schema for Marmina Church Coupon System

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'canteen', 'servant', 'student')),
  grade VARCHAR(50),
  balance INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  type VARCHAR(20) NOT NULL CHECK (type IN ('distribute', 'spend', 'transfer')),
  amount INTEGER NOT NULL,
  timestamp BIGINT NOT NULL,
  student_id VARCHAR(50) NOT NULL REFERENCES users(id),
  servant_id VARCHAR(50) REFERENCES users(id),
  canteen_id VARCHAR(50) REFERENCES users(id),
  from_id VARCHAR(50) REFERENCES users(id),
  to_id VARCHAR(50) REFERENCES users(id),
  status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'cancelled', 'expired')),
  expires_at BIGINT,
  spend_code VARCHAR(10),
  note TEXT,
  discount INTEGER
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(50) NOT NULL REFERENCES users(id),
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error')),
  timestamp BIGINT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  link TEXT
);

CREATE TABLE IF NOT EXISTS support_messages (
  id SERIAL PRIMARY KEY,
  sender_id VARCHAR(50) NOT NULL REFERENCES users(id),
  sender_name VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  timestamp BIGINT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read'))
);

CREATE TABLE IF NOT EXISTS payment_requests (
  code VARCHAR(10) PRIMARY KEY,
  canteen_id VARCHAR(50) NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL,
  timestamp BIGINT NOT NULL
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_transactions_student ON transactions(student_id);
CREATE INDEX IF NOT EXISTS idx_transactions_timestamp ON transactions(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_timestamp ON notifications(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_support_messages_sender ON support_messages(sender_id);

-- Seed data
INSERT INTO users (id, name, role, grade, balance) VALUES
  ('1001', 'جورج اسحاق', 'admin', NULL, 0),
  ('2001', 'مينا جورج', 'servant', '1', 0),
  ('2002', 'شريف شاكر', 'servant', '1', 0),
  ('2003', 'رامي كمال', 'servant', '2', 0),
  ('2004', 'مارينا عادل', 'servant', '3', 0),
  ('3001', 'فادى - الصف الأول الثانوي', 'student', '1', 0),
  ('3002', 'مارك مجدي - الصف الأول الثانوي', 'student', '1', 0),
  ('4002', 'ستيفن اشرف - الصف الثاني الثانوي', 'student', '2', 0),
  ('4003', 'ديفيد عماد - الصف الثاني الثانوي', 'student', '2', 0),
  ('5003', 'يوسف ريمون - الصف الثالث الثانوي', 'student', '3', 0),
  ('5004', 'بيتر سامي - الصف الثالث الثانوي', 'student', '3', 0),
  ('6001', 'الكانتين', 'canteen', NULL, 0)
ON CONFLICT (id) DO NOTHING;
