import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUSINESS_DEFAULTS, defaultOwnerPin } from '../config/defaults.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(__dirname, '../../data/db.json');

function createInitialDb() {
  return {
    settings: {
      store: { ...BUSINESS_DEFAULTS.store },
      capacityKg: BUSINESS_DEFAULTS.capacityKg,
      coinValue: BUSINESS_DEFAULTS.coinValue,
      addons: { ...BUSINESS_DEFAULTS.addons },
      hours: { ...BUSINESS_DEFAULTS.hours },
      machines: { ...BUSINESS_DEFAULTS.machines },
      storageLimitDays: BUSINESS_DEFAULTS.storageLimitDays,
      services: BUSINESS_DEFAULTS.services.map((s) => ({ ...s })),
      staff: BUSINESS_DEFAULTS.staff.map((st) => ({ ...st })),
      owner_pin: defaultOwnerPin()
    },
    customers: [],
    orders: [],
    ai_inferences: []
  };
}

export function createJsonStore(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  function ensureFile() {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(dbPath)) {
      const initial = createInitialDb();
      fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2), 'utf8');
    }
  }

  function read() {
    ensureFile();
    const raw = fs.readFileSync(dbPath, 'utf8');
    const db = JSON.parse(raw);
    if (!db.settings.owner_pin) {
      db.settings.owner_pin = defaultOwnerPin();
      write(db);
    }
    return db;
  }

  function write(data) {
    ensureFile();
    const tmpPath = `${dbPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, dbPath);
    return data;
  }

  function update(mutator) {
    const db = read();
    const next = mutator(db) || db;
    write(next);
    return next;
  }

  function addStaff(staff) {
    update((db) => {
      db.settings.staff.push({ ...staff });
      return db;
    });
    return staff;
  }

  function deleteStaff(id) {
    update((db) => {
      db.settings.staff = db.settings.staff.filter((s) => s.id !== id);
      return db;
    });
  }

  function recordInference(entry) {
    update((db) => {
      (db.ai_inferences ??= []).push(entry);
      return db;
    });
  }

  return { dbPath, read, write, update, addStaff, deleteStaff, recordInference };
}
