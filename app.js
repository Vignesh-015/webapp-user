// app.js
// IMPORTANT: Replace firebaseConfig below with your own Firebase project config
const firebaseConfig = {
  apiKey: "AIzaSyBBbwsqyTbT8wPEbjkIFlrNQG5uzh3ycWw",
  authDomain: "smart-parking-system-idp.firebaseapp.com",
  databaseURL: "https://smart-parking-system-idp-default-rtdb.firebaseio.com",
  projectId: "smart-parking-system-idp",
  storageBucket: "smart-parking-system-idp.firebasestorage.app",
  messagingSenderId: "133571808590",
  appId: "1:133571808590:web:7d35f4dc9c694df25aa21f"
};

// Initialize Firebase (compat)
if (!window.firebase || !firebase.apps) {
  console.error('Firebase SDK not found. Make sure you included firebase-app-compat.js and firebase-database-compat.js in your HTML.');
}
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// ---------------------- Utilities ----------------------
function safeGet(obj, path, fallback = undefined) {
  return path.split('/').reduce((o, k) => (o && o[k] !== undefined) ? o[k] : fallback, obj);
}

// normalize slot value to 0/1/null
function normVal(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v === 1 ? 1 : 0;
  if (typeof v === 'string') {
    if (v === '1' || v.toLowerCase() === 'true') return 1;
    if (v === '0' || v.toLowerCase() === 'false') return 0;
  }
  return null;
}

// set slot UI: el is element for status text
function setSlotUI(el, val) {
  if (!el) return;
  if (val === 1) {
    el.textContent = 'Filled';
    el.className = 'state filled';
  } else if (val === 0) {
    el.textContent = 'Available';
    el.className = 'state available';
  } else {
    el.textContent = 'Unknown';
    el.className = 'state';
  }
}

// ---------------------- Live slot listener ----------------------
// Primary path where bridge.js writes: /slot_status/<lotId>
// Fallback path (legacy): /slots/<lotId>/sensors

let currentLiveLot = (document.getElementById && document.getElementById('lot-id')) ? document.getElementById('lot-id').textContent.trim() : null;
// remove prefix "Lot: " if present
if (currentLiveLot && currentLiveLot.toLowerCase().startsWith('lot:')) {
  currentLiveLot = currentLiveLot.split(':').slice(1).join(':').trim();
}
if (!currentLiveLot) currentLiveLot = 'sairam_college_parking'; // default

let dbRefLive = null;

function attachLiveListener(lotId) {
  // detach previous
  if (dbRefLive) dbRefLive.off();

  currentLiveLot = lotId;
  // Try primary path first
  const primaryPath = `/slot_status/${lotId}`;
  const fallbackPath = `/slots/${lotId}/sensors`;

  // Listen primary
  dbRefLive = db.ref(primaryPath);
  dbRefLive.on('value', snap => {
    const data = snap.val();
    if (data) {
      // Expected shape from bridge.js:
      // { lot: 'sairam...', timestamp: '...', slot1: 0/1/null, slot2:..., slot3, slot4 }
      const ts = data.timestamp || data.time || new Date().toISOString();
      const slot1 = normVal(data.slot1);
      const slot2 = normVal(data.slot2);
      const slot3 = normVal(data.slot3);
      const slot4 = normVal(data.slot4);

      // update UI if exists (index/booking pages)
      const stampEl = document.getElementById('timestamp');
      const filledEl = document.getElementById('filled');
      const capacityEl = document.getElementById('capacity');

      if (stampEl) stampEl.textContent = 'Last update: ' + ts;
      const slotsArr = [slot1, slot2, slot3, slot4];
      const filledCount = slotsArr.reduce((s,v)=> s + (v===1?1:0), 0);
      if (filledEl) filledEl.textContent = filledCount;
      if (capacityEl && data.capacity) capacityEl.textContent = data.capacity;

      // slot elements (support both HTML structures)
      for (let i=1;i<=4;i++){
        // booking page structure: id="slot1" with child .state
        const elState = document.querySelector(`#slot${i} .state`);
        // index page structure: id="slot{i}" element with .slot-status
        const elSlotStatus = document.querySelector(`#slot${i} .slot-status`) || document.querySelector(`#slot${i} .slot-status`);
        const val = slotsArr[i-1];
        if (elState) setSlotUI(elState, val);
        if (elSlotStatus) {
          // adapt class names used on index.html
          if (val === 1) {
            elSlotStatus.textContent = 'OCCUPIED';
            elSlotStatus.className = 'slot-status busy';
          } else if (val === 0) {
            elSlotStatus.textContent = 'AVAILABLE';
            elSlotStatus.className = 'slot-status ok';
          } else {
            elSlotStatus.textContent = '--';
            elSlotStatus.className = 'slot-status';
          }
        }
      }
      return;
    }

    // No primary data — try fallback path once (subscribe separately)
    db.ref(fallbackPath).once('value').then(snap2 => {
      const d2 = snap2.val();
      if (!d2) {
        // clear UI if nothing
        const stampEl = document.getElementById('timestamp');
        if (stampEl) stampEl.textContent = 'No real-time data';
        return;
      }
      // Expected fallback shape: { S1:0, S2:1, S3:0, S4:0, timestamp: '...' }
      const ts2 = d2.timestamp || new Date().toISOString();
      const s1 = normVal(d2.S1 || d2.slot1);
      const s2 = normVal(d2.S2 || d2.slot2);
      const s3 = normVal(d2.S3 || d2.slot3);
      const s4 = normVal(d2.S4 || d2.slot4);
      const stampEl = document.getElementById('timestamp');
      if (stampEl) stampEl.textContent = 'Last update: ' + ts2;
      const filledEl = document.getElementById('filled');
      const filledCount = [s1,s2,s3,s4].reduce((s,v)=> s + (v===1?1:0), 0);
      if (filledEl) filledEl.textContent = filledCount;
      // update slot states same as above
      for (let i=1;i<=4;i++){
        const elState = document.querySelector(`#slot${i} .state`);
        const elSlotStatus = document.querySelector(`#slot${i} .slot-status`);
        const val = [s1,s2,s3,s4][i-1];
        if (elState) setSlotUI(elState, val);
        if (elSlotStatus) {
          if (val === 1) {
            elSlotStatus.textContent = 'OCCUPIED';
            elSlotStatus.className = 'slot-status busy';
          } else if (val === 0) {
            elSlotStatus.textContent = 'AVAILABLE';
            elSlotStatus.className = 'slot-status ok';
          } else {
            elSlotStatus.textContent = '--';
            elSlotStatus.className = 'slot-status';
          }
        }
      }
    }).catch(err => {
      console.warn('Fallback path read failed', err);
    });
  }, err => {
    console.error('Listener error for primary path', primaryPath, err);
  });
}

// If your page has controls to change lotId (index/booking), hook them:
const lotInput = document.getElementById('lotInput');
const changeLotBtn = document.getElementById('changeLotBtn');
if (changeLotBtn && lotInput) {
  changeLotBtn.addEventListener('click', () => {
    const v = lotInput.value.trim();
    if (!v) return alert('Enter lot id');
    // update displayed lot id if present
    const lotIdEl = document.getElementById('lot-id');
    if (lotIdEl) lotIdEl.textContent = v;
    attachLiveListener(v);
  });
}

// initialize listener on page load
attachLiveListener(currentLiveLot);

// ---------------------- Booking page compatibility ----------------------
// booking.html uses "slots/<lotId>/sensors" for bookings logic.
// We'll keep that logic untouched but provide a helper to read slot states for booking checks.
async function readSensorSnapshotForLot(lotId) {
  // Try primary real-time path first
  const snap = await db.ref(`/slot_status/${lotId}`).once('value');
  const d = snap.val();
  if (d) {
    return {
      S1: normVal(d.slot1), S2: normVal(d.slot2),
      S3: normVal(d.slot3), S4: normVal(d.slot4),
      timestamp: d.timestamp || null
    };
  }
  // fallback
  const snap2 = await db.ref(`/slots/${lotId}/sensors`).once('value');
  const d2 = snap2.val() || {};
  return {
    S1: normVal(d2.S1 || d2.slot1),
    S2: normVal(d2.S2 || d2.slot2),
    S3: normVal(d2.S3 || d2.slot3),
    S4: normVal(d2.S4 || d2.slot4),
    timestamp: d2.timestamp || null
  };
}

// Expose helper globally so booking.js inline code can call it (if needed)
window.readSensorSnapshotForLot = readSensorSnapshotForLot;

// ---------------------- End of app.js ----------------------
