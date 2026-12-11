// Cutso Social — pickleball court booking (shared by the website and the owner page).
// Data lives in Firebase Firestore. Without a Firebase config it runs in DEMO mode
// (bookings stored only in this browser) so the page can be previewed safely.
//
// Firestore layout (one document per slot, id = "YYYY-MM-DD_HHMM"):
//   slots/{id}    public: { date, start, status: "booked" | "blocked", createdAt }
//   bookings/{id} owner-only: { date, start, name, phone, players, note, code, createdAt }
// A slot and its booking are written together in one batch; the security rules
// (firestore.rules) refuse the write if the slot is already taken, so two people
// can never book the same slot.

export const BOOKING_CONFIG = {
  firebase: {
    apiKey: "",            // ← paste from Firebase console (Project settings → Your apps → Web)
    authDomain: "",
    projectId: "",
    appId: "",
  },
  courtName: "Pickleball Court",
  openHour: 6,             // first slot starts 6:00 AM   (confirm with Cutso)
  closeHour: 23,           // last slot ends 11:00 PM      (confirm with Cutso)
  slotMinutes: 60,
  pricePerSlot: 0,         // ₹ per slot; 0 hides the price (confirm with Cutso)
  daysAhead: 14,
  maxSlotsPerBooking: 2,
  maxPlayers: 8,
  whatsapp: "",            // Cutso's WhatsApp number, e.g. "919XXXXXXXXX"
};

// Values from site-config.js (loaded before this module) override the defaults above.
(function applySiteConfig() {
  const C = (typeof window !== "undefined" && window.CUTSO_CONFIG) || {};
  Object.assign(BOOKING_CONFIG, C.court || {});
  if (C.firebase && C.firebase.apiKey) BOOKING_CONFIG.firebase = { ...C.firebase };
  const wa = String(C.whatsapp || "").replace(/\D/g, "").slice(-10);
  if (wa.length === 10) BOOKING_CONFIG.whatsapp = "91" + wa;
})();

const FB_VERSION = "11.10.0";
const pad = (n) => String(n).padStart(2, "0");

export function isDemo() {
  return !BOOKING_CONFIG.firebase.apiKey || !BOOKING_CONFIG.firebase.projectId;
}

export function dateKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function slotId(date, start) {
  return `${date}_${start.replace(":", "")}`;
}

/** All slot start times for a day, e.g. ["06:00", "07:00", …]. */
export function slotTimes() {
  const out = [];
  const step = BOOKING_CONFIG.slotMinutes;
  for (let m = BOOKING_CONFIG.openHour * 60; m + step <= BOOKING_CONFIG.closeHour * 60; m += step) {
    out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  }
  return out;
}

export function endTime(start) {
  const [h, m] = start.split(":").map(Number);
  const t = h * 60 + m + BOOKING_CONFIG.slotMinutes;
  return `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`;
}

export function label12(t) {
  const [h, m] = t.split(":").map(Number);
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}${m ? ":" + pad(m) : ""} ${h < 12 ? "AM" : "PM"}`;
}

export function isPast(date, start) {
  return Date.parse(date + 'T' + start + ':00+05:30') <= Date.now();
}

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

/* ------------------------------------------------------------------ */
/* Backends                                                            */
/* ------------------------------------------------------------------ */
let fb = null;

export async function firebase() {
  if (fb) return fb;
  const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}`;
  const [appMod, fsMod, authMod] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-firestore.js`),
    import(`${base}/firebase-auth.js`),
  ]);
  if (fb) return fb;
  const app = appMod.initializeApp(BOOKING_CONFIG.firebase);
  fb = { fs: fsMod, auth: authMod, db: fsMod.getFirestore(app), authInst: authMod.getAuth(app) };
  return fb;
}

const DEMO_KEY = "cutso_court_demo_v1";
const demoListeners = new Set();
function demoLoad() {
  try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || { slots: {}, bookings: {} }; }
  catch (_) { return { slots: {}, bookings: {} }; }
}
function demoSave(s) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(s));
  demoListeners.forEach((fn) => fn());
}

/** Live list of taken slots for a date: calls onChange({ [start]: status }). Returns unsubscribe. */
export async function watchDay(date, onChange) {
  if (isDemo()) {
    const emit = () => {
      const s = demoLoad();
      const taken = {};
      Object.values(s.slots).filter((x) => x.date === date).forEach((x) => (taken[x.start] = x.status));
      onChange(taken);
    };
    demoListeners.add(emit);
    emit();
    return () => demoListeners.delete(emit);
  }
  const { fs, db } = await firebase();
  const q = fs.query(fs.collection(db, "slots"), fs.where("date", "==", date));
  return fs.onSnapshot(q, (snap) => {
    const taken = {};
    snap.forEach((d) => (taken[d.data().start] = d.data().status));
    onChange(taken);
  }, (err) => console.error("slots listener", err));
}

/** Book one or more slots. Resolves { code } or throws Error with a user-facing message. */
export async function book({ date, starts, name, phone, players, note }) {
  const code = makeCode();
  if (isDemo()) {
    const s = demoLoad();
    for (const st of starts) if (s.slots[slotId(date, st)]) throw new Error(`${label12(st)} was just taken. Pick another slot.`);
    for (const st of starts) {
      const id = slotId(date, st);
      const now = new Date().toISOString();
      s.slots[id] = { date, start: st, status: "booked", createdAt: now };
      s.bookings[id] = { date, start: st, name, phone, players, note, code, createdAt: now };
    }
    demoSave(s);
    return { code };
  }
  const { fs, db, auth, authInst } = await firebase();
  await authInst.authStateReady();
  if (!authInst.currentUser) await auth.signInAnonymously(authInst);
  const batch = fs.writeBatch(db);
  for (const st of starts) {
    const id = slotId(date, st);
    batch.set(fs.doc(db, "slots", id), { date, start: st, status: "booked", createdAt: fs.serverTimestamp() });
    batch.set(fs.doc(db, "bookings", id), { date, start: st, name, phone, players, note, code, createdAt: fs.serverTimestamp() });
  }
  try {
    await batch.commit();
  } catch (err) {
    if (err && err.code === "permission-denied") throw new Error("One of those slots was just taken. Please pick another time.");
    throw new Error("Could not reach the booking system. Check your internet and try again.");
  }
  return { code };
}

/* ------------------------------ Owner ------------------------------ */
export async function ownerSignIn() {
  if (isDemo()) return { email: "demo-owner" };
  const { auth, authInst } = await firebase();
  const res = await auth.signInWithPopup(authInst, new auth.GoogleAuthProvider());
  return res.user;
}

export async function ownerSignOut() {
  if (isDemo()) return;
  const { auth, authInst } = await firebase();
  await auth.signOut(authInst);
}

export async function onOwner(cb) {
  if (isDemo()) { cb({ email: "demo-owner" }); return () => {}; }
  const { auth, authInst } = await firebase();
  return auth.onAuthStateChanged(authInst, cb);
}

/** Owner view of a day: calls onChange({ slots: {start: status}, bookings: {start: booking} }). */
export async function watchDayOwner(date, onChange) {
  if (isDemo()) {
    const emit = () => {
      const s = demoLoad();
      const slots = {}, bookings = {};
      Object.values(s.slots).filter((x) => x.date === date).forEach((x) => (slots[x.start] = x.status));
      Object.values(s.bookings).filter((x) => x.date === date).forEach((x) => (bookings[x.start] = x));
      onChange({ slots, bookings });
    };
    demoListeners.add(emit);
    emit();
    return () => demoListeners.delete(emit);
  }
  const { fs, db } = await firebase();
  const state = { slots: {}, bookings: {} };
  const un1 = fs.onSnapshot(fs.query(fs.collection(db, "slots"), fs.where("date", "==", date)), (snap) => {
    state.slots = {};
    snap.forEach((d) => (state.slots[d.data().start] = d.data().status));
    onChange({ ...state });
  });
  const un2 = fs.onSnapshot(fs.query(fs.collection(db, "bookings"), fs.where("date", "==", date)), (snap) => {
    state.bookings = {};
    snap.forEach((d) => (state.bookings[d.data().start] = d.data()));
    onChange({ ...state });
  }, (err) => onChange({ ...state, error: err.code === "permission-denied" ? "This Google account is not allowed to manage bookings." : err.message }));
  return () => { un1(); un2(); };
}

/** Free a slot: cancels its booking or removes a block. */
export async function freeSlot(date, start) {
  const id = slotId(date, start);
  if (isDemo()) {
    const s = demoLoad();
    delete s.slots[id];
    delete s.bookings[id];
    demoSave(s);
    return;
  }
  const { fs, db } = await firebase();
  const batch = fs.writeBatch(db);
  batch.delete(fs.doc(db, "slots", id));
  batch.delete(fs.doc(db, "bookings", id));
  await batch.commit();
}

/** Block a free slot (maintenance, private event, walk-in). */
export async function blockSlot(date, start) {
  const id = slotId(date, start);
  if (isDemo()) {
    const s = demoLoad();
    if (s.slots[id]) throw new Error("Slot is already taken");
    s.slots[id] = { date, start, status: "blocked", createdAt: new Date().toISOString() };
    demoSave(s);
    return;
  }
  const { fs, db } = await firebase();
  await fs.setDoc(fs.doc(db, "slots", id), { date, start, status: "blocked", createdAt: fs.serverTimestamp() });
}
