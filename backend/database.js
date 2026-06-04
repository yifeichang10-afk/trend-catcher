const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'seer.db');

let db;
let dbReady;

// sql.js 兼容层：模拟 better-sqlite3 的同步 API
class PreparedStatement {
  constructor(db, sql, wrapper) {
    this.db = db;
    this.sql = sql;
    this.wrapper = wrapper;
  }

  run(...params) {
    this.db.run(this.sql, params.length === 1 && Array.isArray(params[0]) ? params[0] : params);
    const changes = this.db.getRowsModified();
    const result = this.db.exec('SELECT last_insert_rowid() as id');
    const lastInsertRowid = result.length > 0 ? result[0].values[0][0] : 0;
    if (this.wrapper) this.wrapper.notifyWrite();
    return { changes, lastInsertRowid };
  }

  get(...params) {
    try {
      const stmt = this.db.prepare(this.sql);
      stmt.bind(params.length === 1 && Array.isArray(params[0]) ? params[0] : params);
      if (stmt.step()) {
        const cols = stmt.getColumnNames();
        const vals = stmt.get();
        stmt.free();
        const row = {};
        cols.forEach((c, i) => row[c] = vals[i]);
        return row;
      }
      stmt.free();
      return undefined;
    } catch (e) {
      return undefined;
    }
  }

  all(...params) {
    try {
      const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
      const results = [];
      const stmt = this.db.prepare(this.sql);
      if (flatParams.length > 0) stmt.bind(flatParams);
      while (stmt.step()) {
        const cols = stmt.getColumnNames();
        const vals = stmt.get();
        const row = {};
        cols.forEach((c, i) => row[c] = vals[i]);
        results.push(row);
      }
      stmt.free();
      return results;
    } catch (e) {
      return [];
    }
  }
}

class DbWrapper {
  constructor(sqlDb) {
    this.sqlDb = sqlDb;
    this._saveTimer = null;
    this._inTransaction = false;
  }

  prepare(sql) {
    return new PreparedStatement(this.sqlDb, sql, this);
  }

  exec(sql) {
    this.sqlDb.run(sql);
    if (!this._inTransaction) this._scheduleSave();
  }

  pragma(pragmaStr) {
    try {
      this.sqlDb.run(`PRAGMA ${pragmaStr}`);
    } catch (e) { /* ignore pragma errors */ }
  }

  transaction(fn) {
    const self = this;
    return function (...args) {
      self._inTransaction = true;
      self.sqlDb.run('BEGIN TRANSACTION');
      try {
        const result = fn(...args);
        self.sqlDb.run('COMMIT');
        self._inTransaction = false;
        self.save();
        return result;
      } catch (e) {
        self.sqlDb.run('ROLLBACK');
        self._inTransaction = false;
        throw e;
      }
    };
  }

  // 延迟保存，合并高频写操作
  _scheduleSave() {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this.save(), 500);
  }

  // 通知有写操作发生
  notifyWrite() {
    if (!this._inTransaction) this._scheduleSave();
  }

  save() {
    try {
      const data = this.sqlDb.export();
      fs.writeFileSync(DB_PATH, Buffer.from(data));
    } catch (e) {
      console.error('数据库保存失败:', e.message);
    }
  }
}

async function initDatabase() {
  const SQL = await initSqlJs();
  let sqlDb;

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    sqlDb = new SQL.Database(buffer);
  } else {
    sqlDb = new SQL.Database();
  }

  db = new DbWrapper(sqlDb);
  db.pragma('foreign_keys = ON');
  initTables();
  db.save();
  return db;
}

function initTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      pref_food INTEGER DEFAULT 1,
      pref_ticket INTEGER DEFAULT 1,
      pref_hotel INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      category TEXT NOT NULL CHECK(category IN ('food','ticket','hotel')),
      price REAL NOT NULL,
      original_price REAL NOT NULL,
      discount TEXT,
      score INTEGER DEFAULT 0,
      launch_time DATETIME,
      expiry_hours INTEGER DEFAULT 48,
      stock INTEGER DEFAULT 0,
      sold INTEGER DEFAULT 0,
      views INTEGER DEFAULT 0,
      type TEXT,
      reason TEXT,
      coupon TEXT,
      merchant TEXT,
      address TEXT,
      hours TEXT,
      rating TEXT,
      detail_desc TEXT,
      is_seckill INTEGER DEFAULT 0,
      seckill_start DATETIME,
      seckill_end DATETIME,
      seckill_session TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT,
      price REAL NOT NULL,
      saved REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id INTEGER NOT NULL,
      product_id TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS reminders (
      user_id INTEGER NOT NULL,
      product_id TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS browse_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id TEXT NOT NULL,
      viewed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS price_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id TEXT NOT NULL,
      price REAL NOT NULL,
      recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE INDEX IF NOT EXISTS idx_price_history_product ON price_history(product_id);
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
    CREATE INDEX IF NOT EXISTS idx_products_score ON products(score DESC);
    CREATE INDEX IF NOT EXISTS idx_products_price ON products(price);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
    CREATE INDEX IF NOT EXISTS idx_browse_history_user ON browse_history(user_id);
  `);
}

function getDb() {
  if (!db) throw new Error('数据库未初始化，请先调用 initDatabase()');
  return db;
}

module.exports = { getDb, initDatabase };
