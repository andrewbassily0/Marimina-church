import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
import { createServer as createHttpsServer } from "https";
import fs from "fs";
import pool from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('Environment:', process.env.NODE_ENV || 'development');
console.log('Working directory:', process.cwd());

// WebSocket connections mapping: userId -> WebSocket
const clients: Map<string, WebSocket> = new Map();

async function startServer() {
  // Test DB connection
  try {
    const result = await pool.query('SELECT NOW()');
    console.log('Database connected:', result.rows[0].now);
  } catch (err) {
    console.error('Database connection failed:', err);
    process.exit(1);
  }

  const app = express();

  // Use HTTPS if certs exist (required for camera access on mobile)
  const certPath = path.join(__dirname, 'cert.pem');
  const keyPath = path.join(__dirname, 'key.pem');
  const useHttps = fs.existsSync(certPath) && fs.existsSync(keyPath);
  const server = useHttps
    ? createHttpsServer({ cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath) }, app)
    : createServer(app);
  const wss = new WebSocketServer({ server });
  const PORT = 3000;

  app.use(express.json());

  app.get("/ping-me", (req, res) => {
    res.send("pong-me");
  });

  // Explicit root handler
  app.get("/", (req, res, next) => {
    const isProd = process.env.NODE_ENV === "production";
    if (isProd) {
      const distIndex = path.resolve(__dirname, 'dist', 'index.html');
      if (fs.existsSync(distIndex)) {
        return res.sendFile(distIndex);
      }
    }
    next();
  });

  // WebSocket handling
  wss.on('connection', (ws) => {
    let currentUserId: string | null = null;

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'auth') {
          currentUserId = data.userId;
          if (currentUserId) {
            clients.set(currentUserId, ws);
            console.log(`User ${currentUserId} connected via WebSocket`);
          }
        }
      } catch (e) {
        console.error('WebSocket message error:', e);
      }
    });

    ws.on('close', () => {
      if (currentUserId) {
        clients.delete(currentUserId);
      }
    });
  });

  // Helper to send WS notification to a specific user
  const wsNotify = (userId: string, payload: any) => {
    const client = clients.get(userId);
    if (client && client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(payload));
    }
  };

  // Request logging
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
  });

  // ─── Health ───
  app.get("/api/health", async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: "ok", db: "connected", env: process.env.NODE_ENV || 'development' });
    } catch {
      res.status(500).json({ status: "error", db: "disconnected" });
    }
  });

  app.get("/api/ping", (req, res) => {
    res.send("pong");
  });

  // ─── Users ───
  app.get("/api/users", async (req, res) => {
    try {
      const { rows } = await pool.query('SELECT id, name, role, grade, balance FROM users ORDER BY id');
      res.json(rows);
    } catch (e) {
      console.error('DB Error (GET /api/users):', e);
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  });

  app.get("/api/users/:id", async (req, res) => {
    try {
      const { rows } = await pool.query('SELECT id, name, role, grade, balance FROM users WHERE id = $1', [req.params.id]);
      if (rows.length === 0) {
        // Try uppercase
        const upper = await pool.query('SELECT id, name, role, grade, balance FROM users WHERE id = $1', [req.params.id.toUpperCase()]);
        if (upper.rows.length === 0) return res.status(404).json({ error: 'User not found' });
        return res.json(upper.rows[0]);
      }
      res.json(rows[0]);
    } catch (e) {
      console.error('DB Error (GET /api/users/:id):', e);
      res.status(500).json({ error: 'Failed to fetch user' });
    }
  });

  // ─── Transactions ───
  app.get("/api/transactions", async (req, res) => {
    try {
      const { userId, role } = req.query;
      let q: string;
      let params: string[];

      if (role === 'admin' || role === 'servant') {
        q = 'SELECT * FROM transactions ORDER BY timestamp DESC';
        params = [];
      } else {
        q = 'SELECT * FROM transactions WHERE student_id = $1 ORDER BY timestamp DESC';
        params = [userId as string];
      }

      const { rows } = await pool.query(q, params);
      // Map snake_case to camelCase for frontend
      res.json(rows.map(mapTransaction));
    } catch (e) {
      console.error('DB Error (GET /api/transactions):', e);
      res.status(500).json({ error: 'Failed to fetch transactions' });
    }
  });

  // ─── Distribute Coupons ───
  app.post("/api/distribute", async (req, res) => {
    const { studentId, servantId, amount } = req.body;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Update student balance
      const userResult = await client.query(
        'UPDATE users SET balance = balance + $1 WHERE id = $2 RETURNING balance',
        [amount, studentId]
      );
      if (userResult.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Student not found' });
      }

      // Record transaction
      const now = Date.now();
      await client.query(
        `INSERT INTO transactions (type, amount, timestamp, student_id, servant_id, status)
         VALUES ('distribute', $1, $2, $3, $4, 'completed')`,
        [amount, now, studentId, servantId]
      );

      // Add notification
      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, timestamp, read)
         VALUES ($1, $2, $3, 'success', $4, false)`,
        [studentId, 'تمت إضافة كوبونات', `تم إضافة ${amount} كوبون إلى رصيدك.`, now]
      );

      await client.query('COMMIT');

      // WS notification
      wsNotify(studentId, {
        type: 'notification',
        title: 'تم إضافة كوبونات جديدة 🎁',
        message: `تم إضافة ${amount} كوبونات إلى حسابك`,
        category: 'charge',
        amount
      });

      res.json({ success: true, newBalance: userResult.rows[0].balance });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error('DB Error (POST /api/distribute):', e);
      res.status(500).json({ error: 'Failed to distribute coupons' });
    } finally {
      client.release();
    }
  });

  // ─── Purchase / Spend ───
  app.post("/api/purchase", async (req, res) => {
    const { studentId, canteenId, amount, note, paymentCode, privileged } = req.body;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Check balance
      const userResult = await client.query('SELECT balance FROM users WHERE id = $1 FOR UPDATE', [studentId]);
      if (userResult.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Student not found' });
      }

      const currentBalance = userResult.rows[0].balance;
      if (currentBalance < amount && !privileged) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Insufficient balance' });
      }

      // Deduct balance
      await client.query('UPDATE users SET balance = balance - $1 WHERE id = $2', [amount, studentId]);

      // Record transaction
      const now = Date.now();
      await client.query(
        `INSERT INTO transactions (type, amount, timestamp, student_id, canteen_id, status, note)
         VALUES ('spend', $1, $2, $3, $4, 'completed', $5)`,
        [amount, now, studentId, canteenId || '6001', note]
      );

      // Delete payment request if code provided
      if (paymentCode) {
        await client.query('DELETE FROM payment_requests WHERE code = $1', [paymentCode]);
      }

      // Add notification
      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, timestamp, read)
         VALUES ($1, $2, $3, 'info', $4, false)`,
        [studentId, 'تم خصم كوبونات', `تم خصم ${amount} كوبون من رصيدك لـ ${note}.`, now]
      );

      await client.query('COMMIT');

      // WS notifications
      wsNotify(studentId, {
        type: 'notification',
        title: 'تم الخصم كوبونات',
        message: `تم خصم ${amount} كوبونات من حسابك`,
        category: 'payment',
        notificationType: 'error',
        amount
      });
      if (canteenId) {
        wsNotify(canteenId, {
          type: 'notification',
          title: 'تم استلام المبلغ ✅',
          message: `تم استلام ${amount} كوبونات من مخدوم`,
          category: 'payment_received',
          amount
        });
      }

      res.json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error('DB Error (POST /api/purchase):', e);
      res.status(500).json({ error: 'Failed to process purchase' });
    } finally {
      client.release();
    }
  });

  // ─── Transfer Coupons ───
  app.post("/api/transfer", async (req, res) => {
    const { fromId, toId, amount, fromName } = req.body;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Lock both rows
      const fromResult = await client.query('SELECT balance FROM users WHERE id = $1 FOR UPDATE', [fromId]);
      const toResult = await client.query('SELECT balance FROM users WHERE id = $1 FOR UPDATE', [toId]);

      if (fromResult.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Sender not found' });
      }
      if (toResult.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Recipient not found' });
      }

      if (fromResult.rows[0].balance < amount) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Insufficient balance' });
      }

      // Update balances
      await client.query('UPDATE users SET balance = balance - $1 WHERE id = $2', [amount, fromId]);
      await client.query('UPDATE users SET balance = balance + $1 WHERE id = $2', [amount, toId]);

      // Record transaction
      const now = Date.now();
      await client.query(
        `INSERT INTO transactions (type, amount, timestamp, student_id, from_id, to_id, status)
         VALUES ('transfer', $1, $2, $3, $4, $5, 'completed')`,
        [amount, now, fromId, fromId, toId]
      );

      // Add notification for recipient
      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, timestamp, read)
         VALUES ($1, $2, $3, 'success', $4, false)`,
        [toId, 'تمت إضافة كوبونات', `تم تحويل ${amount} كوبون إليك من ${fromName}.`, now]
      );

      await client.query('COMMIT');

      wsNotify(toId, {
        type: 'notification',
        title: 'استلام رصيد (سلفني شكراً) 🎁',
        message: `تم تحويل ${amount} كوبونات إليك`,
        category: 'transfer_received',
        amount
      });

      res.json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error('DB Error (POST /api/transfer):', e);
      res.status(500).json({ error: 'Failed to transfer coupons' });
    } finally {
      client.release();
    }
  });

  // ─── Notifications ───
  app.get("/api/notifications", async (req, res) => {
    try {
      const { userId } = req.query;
      const { rows } = await pool.query(
        'SELECT * FROM notifications WHERE user_id = $1 ORDER BY timestamp DESC',
        [userId]
      );
      res.json(rows.map(mapNotification));
    } catch (e) {
      console.error('DB Error (GET /api/notifications):', e);
      res.status(500).json({ error: 'Failed to fetch notifications' });
    }
  });

  app.post("/api/notifications", async (req, res) => {
    try {
      const { userId, title, message, type } = req.body;
      const now = Date.now();
      await pool.query(
        `INSERT INTO notifications (user_id, title, message, type, timestamp, read)
         VALUES ($1, $2, $3, $4, $5, false)`,
        [userId, title, message, type || 'info', now]
      );
      res.json({ success: true });
    } catch (e) {
      console.error('DB Error (POST /api/notifications):', e);
      res.status(500).json({ error: 'Failed to create notification' });
    }
  });

  app.patch("/api/notifications/:id/read", async (req, res) => {
    try {
      await pool.query('UPDATE notifications SET read = true WHERE id = $1', [req.params.id]);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: 'Failed to mark as read' });
    }
  });

  app.delete("/api/notifications/:id", async (req, res) => {
    try {
      await pool.query('DELETE FROM notifications WHERE id = $1', [req.params.id]);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: 'Failed to delete notification' });
    }
  });

  app.delete("/api/notifications", async (req, res) => {
    try {
      const { userId } = req.query;
      await pool.query('DELETE FROM notifications WHERE user_id = $1', [userId]);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: 'Failed to clear notifications' });
    }
  });

  // ─── Support Messages ───
  app.get("/api/support-messages", async (req, res) => {
    try {
      const { userId, role } = req.query;
      let q: string;
      let params: string[];

      if (role === 'admin' || role === 'servant') {
        q = 'SELECT * FROM support_messages ORDER BY timestamp DESC';
        params = [];
      } else {
        q = 'SELECT * FROM support_messages WHERE sender_id = $1 ORDER BY timestamp DESC';
        params = [userId as string];
      }

      const { rows } = await pool.query(q, params);
      res.json(rows.map(mapSupportMessage));
    } catch (e) {
      console.error('DB Error (GET /api/support-messages):', e);
      res.status(500).json({ error: 'Failed to fetch support messages' });
    }
  });

  app.post("/api/support-messages", async (req, res) => {
    try {
      const { senderId, senderName, subject, message } = req.body;
      const now = Date.now();
      await pool.query(
        `INSERT INTO support_messages (sender_id, sender_name, subject, message, timestamp, status)
         VALUES ($1, $2, $3, $4, $5, 'unread')`,
        [senderId, senderName, subject, message, now]
      );
      res.json({ success: true });
    } catch (e) {
      console.error('DB Error (POST /api/support-messages):', e);
      res.status(500).json({ error: 'Failed to send support message' });
    }
  });

  // ─── Payment Requests ───
  app.get('/api/payment-requests/:code', async (req, res) => {
    try {
      const { rows } = await pool.query(
        'SELECT code, canteen_id, amount, timestamp FROM payment_requests WHERE code = $1',
        [req.params.code]
      );
      if (rows.length > 0) {
        const r = rows[0];
        res.json({ success: true, request: { canteenId: r.canteen_id, amount: r.amount, timestamp: r.timestamp } });
      } else {
        res.json({ success: false });
      }
    } catch (e) {
      res.status(500).json({ success: false, error: 'DB error' });
    }
  });

  app.post('/api/payment-requests', async (req, res) => {
    try {
      const { code, canteenId, amount, timestamp } = req.body;
      await pool.query(
        `INSERT INTO payment_requests (code, canteen_id, amount, timestamp)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (code) DO UPDATE SET canteen_id = $2, amount = $3, timestamp = $4`,
        [code, canteenId, amount, timestamp]
      );
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ success: false, error: 'DB error' });
    }
  });

  app.delete('/api/payment-requests/:code', async (req, res) => {
    try {
      await pool.query('DELETE FROM payment_requests WHERE code = $1', [req.params.code]);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ success: false, error: 'DB error' });
    }
  });

  // ─── Vite / Static ───
  let vite: any;
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    console.log('Starting Vite in middleware mode...');
    vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { overlay: false }
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log('Serving static files from dist...');
    app.use('/assets', express.static(path.join(__dirname, 'dist/assets')));
    app.use(express.static(path.join(__dirname, 'dist'), { index: false }));
  }

  // SPA Fallback
  app.get('*', async (req, res, next) => {
    if (req.path.startsWith('/assets') || req.path.startsWith('/api')) {
      return res.status(404).send('Not Found');
    }

    if (isProd) {
      res.sendFile(path.join(__dirname, 'dist/index.html'), (err) => {
        if (err) {
          console.error('Error sending index.html:', err);
          res.status(500).send('Server Error');
        }
      });
      return;
    }

    try {
      const rootIndex = path.resolve(__dirname, 'index.html');
      if (fs.existsSync(rootIndex)) {
        let template = fs.readFileSync(rootIndex, 'utf-8');
        if (vite) {
          template = await vite.transformIndexHtml(req.originalUrl, template);
        }
        return res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      }
      next();
    } catch (e) {
      console.error('SPA Fallback error:', e);
      next(e);
    }
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on ${useHttps ? 'https' : 'http'}://0.0.0.0:${PORT}`);
  });
}

// ─── Row mappers (snake_case → camelCase) ───
function mapTransaction(row: any) {
  return {
    id: String(row.id),
    type: row.type,
    amount: row.amount,
    timestamp: Number(row.timestamp),
    studentId: row.student_id,
    servantId: row.servant_id,
    canteenId: row.canteen_id,
    fromId: row.from_id,
    toId: row.to_id,
    status: row.status,
    expiresAt: row.expires_at ? Number(row.expires_at) : undefined,
    spendCode: row.spend_code,
    note: row.note,
    discount: row.discount,
  };
}

function mapNotification(row: any) {
  return {
    id: String(row.id),
    userId: row.user_id,
    title: row.title,
    message: row.message,
    type: row.type,
    timestamp: Number(row.timestamp),
    read: row.read,
    link: row.link,
  };
}

function mapSupportMessage(row: any) {
  return {
    id: String(row.id),
    senderId: row.sender_id,
    senderName: row.sender_name,
    subject: row.subject,
    message: row.message,
    timestamp: Number(row.timestamp),
    status: row.status,
  };
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
