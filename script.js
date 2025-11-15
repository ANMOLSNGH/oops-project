/* script.js — unified app logic: OOP, booking, status, invoice, drivers, history, auth */

// App namespace
const App = {
  drivers: [],
  ridesKey: 'rides',
  usersKey: 'users',
  currentUserKey: 'currentUser'
};

/* ---------------------------
   OOP CLASSES
--------------------------- */
class Driver {
  constructor(id, name, location, rating = 4.5, online = true, vehicle = 'Sedan') {
    this.id = id;
    this.name = name;
    this.location = location;
    this.rating = rating;
    this.online = online;
    this.available = true;
    this.vehicle = vehicle;
  }
}

class Ride {
  constructor(id, riderName, pickup, drop, type, paymentMethod, driverId, fare, eta) {
    this.id = id;
    this.riderName = riderName;
    this.pickup = pickup;
    this.drop = drop;
    this.type = type;
    this.paymentMethod = paymentMethod;
    this.driverId = driverId;
    this.fare = fare;
    this.eta = eta;
    this.status = 'requested';
    this.requestedAt = Date.now();
  }
}

class RideService {
  constructor(drivers = []) { this.drivers = drivers; }
  findNearestDriver(pickup) {
    let nearest = null, minDistance = Infinity;
    for (let d of this.drivers) {
      if (!d.online || !d.available) continue;
      const dist = Math.abs(d.location - pickup);
      if (dist < minDistance) { minDistance = dist; nearest = d; }
    }
    return { nearest, distance: minDistance === Infinity ? null : minDistance };
  }
  baseFareForType(type) {
    if (type === 'premium') return 50;
    if (type === 'xl') return 40;
    return 25;
  }
  perKmForType(type) {
    if (type === 'premium') return 16;
    if (type === 'xl') return 14;
    return 12;
  }
  surgeMultiplier() {
    const rides = JSON.parse(localStorage.getItem(App.ridesKey) || '[]');
    const demand = rides.filter(r => r.status === 'requested' || r.status === 'ongoing').length;
    if (demand >= 7) return 2.0;
    if (demand >= 5) return 1.6;
    if (demand >= 3) return 1.3;
    return 1.0;
  }
  estimateFare(pickup, drop, type) {
    const distance = Math.abs(drop - pickup);
    const base = this.baseFareForType(type);
    const perKm = this.perKmForType(type);
    const surge = this.surgeMultiplier();
    const raw = base + perKm * distance;
    return { fare: Math.round(raw * surge), distance, surge };
  }
  estimateETA(distance, type) {
    let factor = 2;
    if (type === 'premium') factor = 1.6;
    if (type === 'xl') factor = 2.2;
    return Math.max(2, Math.round(distance * factor));
  }
}

/* ---------------------------
   Initialize drivers
--------------------------- */
function initDrivers() {
  App.drivers = [
    new Driver('d1', 'Rahul', 5, 4.8, true),
    new Driver('d2', 'Amit', 14, 4.4, true),
    new Driver('d3', 'Suresh', 22, 4.9, true),
    new Driver('d4', 'Karan', 33, 4.3, true),
    new Driver('d5', 'Vijay', 46, 4.7, true),
    new Driver('d6', 'Neha', 28, 4.6, true),
    new Driver('d7', 'Rita', 18, 4.5, true)
  ];
}
initDrivers();
const rideService = new RideService(App.drivers);

/* ---------------------------
   Storage helpers
--------------------------- */
function getRides() { return JSON.parse(localStorage.getItem(App.ridesKey) || '[]'); }
function saveRides(rides) { localStorage.setItem(App.ridesKey, JSON.stringify(rides)); }
function saveRide(ride) { const arr = getRides(); arr.push(ride); saveRides(arr); }
function updateDriverAvailability(driverId, available) {
  const d = App.drivers.find(x => x.id === driverId); if (d) d.available = available;
}

/* ---------------------------
   Auth: signup / login / logout
--------------------------- */
function getUsers() { return JSON.parse(localStorage.getItem(App.usersKey) || '[]'); }
function saveUsers(u) { localStorage.setItem(App.usersKey, JSON.stringify(u)); }
function setCurrentUser(user) { localStorage.setItem(App.currentUserKey, JSON.stringify(user)); updateHeader(); }
function getCurrentUser() { return JSON.parse(localStorage.getItem(App.currentUserKey) || 'null'); }
function logout() { localStorage.removeItem(App.currentUserKey); updateHeader(); location.href = 'index.html'; }

function signupUser() {
  const name = document.getElementById('suName')?.value?.trim();
  const email = document.getElementById('suEmail')?.value?.trim()?.toLowerCase();
  const pass = document.getElementById('suPass')?.value;
  const msg = document.getElementById('suMsg');
  if (!name || !email || !pass) { if (msg) msg.innerText = 'Please enter all fields.'; return; }
  const users = getUsers();
  if (users.find(u => u.email === email)) { if (msg) msg.innerText = 'Email already registered.'; return; }
  users.push({ name, email, pass });
  saveUsers(users);
  setCurrentUser({ name, email });
  if (msg) msg.innerText = 'Account created. Redirecting...';
  setTimeout(()=> location.href = 'index.html', 700);
}

function loginUser() {
  const email = document.getElementById('logEmail')?.value?.trim()?.toLowerCase();
  const pass = document.getElementById('logPass')?.value;
  const msg = document.getElementById('logMsg');
  if (!email || !pass) { if (msg) msg.innerText = 'Enter email and password.'; return; }
  const users = getUsers();
  const u = users.find(x => x.email === email && x.pass === pass);
  if (!u) { if (msg) msg.innerText = 'Invalid credentials.'; return; }
  setCurrentUser({ name: u.name, email: u.email });
  if (msg) msg.innerText = 'Login successful — redirecting...';
  setTimeout(()=> location.href = 'index.html', 600);
}

function checkAlreadyLoggedIn() {
  const u = getCurrentUser();
  if (u) {
    // on login page redirect to home if already logged in
    if (location.pathname.endsWith('login.html') || location.pathname.endsWith('signup.html')) {
      location.href = 'index.html';
    }
  }
}

/* ---------------------------
   Header rendering (Login / User)
--------------------------- */
function updateHeader() {
  const container = document.querySelectorAll('#headerActions');
  for (const el of container) el.innerHTML = ''; // clear all header slots
  const user = getCurrentUser();
  // For each headerActions slot on page, insert controls
  const slots = document.querySelectorAll('#headerActions');
  slots.forEach(slot => {
    if (!slot) return;
    if (user) {
      const span = document.createElement('span');
      span.style.color = 'white';
      span.style.fontWeight = '600';
      span.textContent = user.name;
      const historyLink = document.createElement('a');
      historyLink.href = 'history.html';
      historyLink.className = 'btn small';
      historyLink.style.background = 'rgba(255,255,255,0.15)';
      historyLink.style.color = 'white';
      historyLink.style.borderRadius = '8px';
      historyLink.style.padding = '6px 10px';
      historyLink.textContent = 'History';
      const logoutBtn = document.createElement('button');
      logoutBtn.className = 'btn small';
      logoutBtn.textContent = 'Logout';
      logoutBtn.onclick = logout;
      slot.appendChild(historyLink);
      slot.appendChild(span);
      slot.appendChild(logoutBtn);
    } else {
      const loginBtn = document.createElement('a');
      loginBtn.href = 'login.html';
      loginBtn.className = 'btn small';
      loginBtn.textContent = 'Login';
      const signupBtn = document.createElement('a');
      signupBtn.href = 'signup.html';
      signupBtn.className = 'btn primary small';
      signupBtn.textContent = 'Sign up';
      slot.appendChild(loginBtn);
      slot.appendChild(signupBtn);
    }
  });
}

/* ---------------------------
   Quick Book (from home)
--------------------------- */
function quickBook() {
  const name = document.getElementById('qbName')?.value?.trim();
  const pickup = parseInt(document.getElementById('qbPickup')?.value, 10);
  const drop = parseInt(document.getElementById('qbDrop')?.value, 10);
  const msg = document.getElementById('qbMsg');
  if (!name || !pickup || !drop || pickup < 1 || drop < 1) {
    if (msg) msg.innerText = 'Please fill valid name, pickup and drop (1-50).';
    return;
  }
  localStorage.setItem('quickBooking', JSON.stringify({ riderName: name, pickup, drop, createdAt: Date.now() }));
  if (msg) msg.innerText = 'Quick booking saved — redirecting to booking page...';
  setTimeout(()=> location.href = 'booking.html', 600);
}

/* ---------------------------
   Booking / Fare / Confirm
--------------------------- */
function renderDriversPreview() {
  const el = document.getElementById('driversList');
  if (!el) return;
  el.innerHTML = '';
  const sorted = [...App.drivers].sort((a,b)=> a.location - b.location).slice(0,6);
  for (let d of sorted) {
    const node = document.createElement('div');
    node.style.padding = '8px 0';
    node.innerHTML = `<strong>${d.name}</strong> <span class="small muted">(${d.location})</span><br>
                      <span class="small">⭐ ${d.rating} • ${d.online ? 'online' : 'offline'}</span>`;
    el.appendChild(node);
  }
}

function estimateFare() {
  const msg = document.getElementById('bkMsg');
  if (msg) msg.innerText = '';
  const name = document.getElementById('bkName')?.value?.trim();
  const pickup = parseInt(document.getElementById('bkPickup')?.value,10);
  const drop = parseInt(document.getElementById('bkDrop')?.value,10);
  const type = document.getElementById('bkType')?.value || 'economy';
  if (!name || !pickup || !drop || isNaN(pickup) || isNaN(drop)) {
    if (msg) msg.innerText = 'Please enter valid name, pickup and drop.';
    return;
  }
  const e = rideService.estimateFare(pickup, drop, type);
  const eta = rideService.estimateETA(e.distance, type);
  const box = document.getElementById('fareBox');
  if (box) box.innerHTML = `<div>
      <p><strong>Distance:</strong> ${e.distance} km</p>
      <p><strong>Type:</strong> ${type}</p>
      <p><strong>Surge:</strong> x${e.surge}</p>
      <p><strong>Estimated Fare:</strong> ₹ ${e.fare}</p>
      <p><strong>ETA:</strong> ${eta} minutes</p>
    </div>`;
  sessionStorage.setItem('lastEstimate', JSON.stringify({ fare: e.fare, distance: e.distance, eta }));
  if (msg) msg.innerText = 'Fare estimated. Click Confirm Ride to request.';
}

function clearEstimate() {
  const box = document.getElementById('fareBox');
  if (box) box.innerHTML = `<p class="small muted">Enter pickup & drop, then click <b>Estimate Fare</b>.</p>`;
  sessionStorage.removeItem('lastEstimate');
  const msg = document.getElementById('bkMsg'); if (msg) msg.innerText = '';
}

function confirmBooking() {
  const name = document.getElementById('bkName')?.value?.trim();
  const pickup = parseInt(document.getElementById('bkPickup')?.value,10);
  const drop = parseInt(document.getElementById('bkDrop')?.value,10);
  const type = document.getElementById('bkType')?.value || 'economy';
  const payment = document.getElementById('bkPayment')?.value || 'cash';
  const msg = document.getElementById('bkMsg');
  if (!name || !pickup || !drop || isNaN(pickup) || isNaN(drop)) {
    if (msg) msg.innerText = 'Please fill in all booking fields before confirming.'; return;
  }
  let est = JSON.parse(sessionStorage.getItem('lastEstimate') || 'null');
  if (!est) { const e = rideService.estimateFare(pickup, drop, type); est = { fare: e.fare, distance: e.distance, eta: rideService.estimateETA(e.distance,type) }; }
  const { nearest } = rideService.findNearestDriver(pickup);
  if (!nearest) { if (msg) msg.innerText = 'No drivers currently available. Please try again later.'; return; }
  const rideId = 'r' + Date.now();
  const ride = new Ride(rideId, name, pickup, drop, type, payment, nearest.id, est.fare, est.eta);
  updateDriverAvailability(nearest.id, false);
  saveRide(ride);
  localStorage.setItem('lastRideId', rideId);
  if (msg) msg.innerText = `Ride requested! Driver ${nearest.name} is on the way — redirecting to Status...`;
  setTimeout(()=> location.href = 'status.html', 900);
}

/* ---------------------------
   Status page flow
--------------------------- */
function loadStatusPage() {
  const lastId = localStorage.getItem('lastRideId');
  const rides = getRides();
  const ride = rides.find(r => r.id === lastId);
  const msg = document.getElementById('noRideMsg');
  const content = document.getElementById('statusContent');
  if (!ride) { if (msg) msg.innerText = 'No active ride found.'; return; }
  if (content) content.style.display = 'block';
  document.getElementById('pickup').innerText = ride.pickup;
  document.getElementById('drop').innerText = ride.drop;
  document.getElementById('fare').innerText = ride.fare;
  document.getElementById('type').innerText = ride.type;
  const driver = App.drivers.find(d => d.id === ride.driverId);
  if (driver) {
    document.getElementById('drvName').innerText = driver.name;
    document.getElementById('drvRating').innerText = driver.rating;
    document.getElementById('drvLoc').innerText = driver.location;
    document.getElementById('driverImg').src = 'https://cdn-icons-png.flaticon.com/512/320/320319.png';
  }
  startStatusFlow(ride);
}

let statusTimers = {};
function startStatusFlow(ride) {
  let eta = ride.eta;
  const etaEl = document.getElementById('etaCount');
  if (etaEl) etaEl.innerText = eta;
  highlightStep('stepRequested');
  const timer = setInterval(()=>{
    eta--;
    if (etaEl) etaEl.innerText = eta > 0 ? eta : 0;
    if (eta === Math.max(1, Math.floor(ride.eta/2))) highlightStep('stepArriving');
    if (eta <= 0) {
      clearInterval(timer);
      highlightStep('stepOngoing');
      const live = document.getElementById('liveEta'); if (live) live.innerText = 'Ride in progress...';
      // set ride status to ongoing in storage
      const rides = getRides(); const r = rides.find(x=> x.id === ride.id);
      if (r) { r.status = 'ongoing'; saveRides(rides); }
    }
  }, 1000);
  statusTimers[ride.id] = timer;
}

function highlightStep(stepId) {
  const steps = ['stepRequested','stepArriving','stepOngoing'];
  steps.forEach(id => document.getElementById(id)?.classList.remove('active'));
  document.getElementById(stepId)?.classList.add('active');
}

function cancelRide() {
  if (!confirm('Cancel this ride?')) return;
  const id = localStorage.getItem('lastRideId');
  let rides = getRides();
  const r = rides.find(x=> x.id === id);
  if (r) { r.status = 'cancelled'; saveRides(rides); updateDriverAvailability(r.driverId, true); alert('Ride cancelled.'); localStorage.removeItem('lastRideId'); location.href = 'index.html'; }
}

function completeRide() {
  const id = localStorage.getItem('lastRideId');
  let rides = getRides();
  const r = rides.find(x=> x.id === id);
  if (r) { r.status = 'completed'; saveRides(rides); updateDriverAvailability(r.driverId, true); alert('Ride completed! Redirecting to invoice...'); location.href = 'invoice.html'; }
}

/* ---------------------------
   Invoice page loader
--------------------------- */
function loadInvoice() {
  const lastId = localStorage.getItem('lastRideId');
  const rides = getRides();
  // prefer completed ride; if invoice accessed from history, lastRideId may point to completed
  const ride = rides.find(r => r.id === lastId && r.status === 'completed') || rides.slice().reverse().find(r=> r.status === 'completed');
  const noInv = document.getElementById('noInvoice');
  const card = document.getElementById('invoiceCard');
  if (!ride) { if (noInv) noInv.innerText = 'No completed ride found. Complete a ride to generate an invoice.'; return; }
  if (card) card.style.display = 'block';
  document.getElementById('invDate').innerText = new Date(ride.requestedAt).toLocaleString();
  document.getElementById('invRider').innerText = ride.riderName;
  document.getElementById('invPickup').innerText = ride.pickup;
  document.getElementById('invDrop').innerText = ride.drop;
  document.getElementById('invType').innerText = ride.type;
  document.getElementById('invDistance').innerText = Math.abs(ride.drop - ride.pickup);
  const driver = App.drivers.find(d=> d.id === ride.driverId) || { name: 'N/A', rating: 'N/A' };
  document.getElementById('invDriverName').innerText = driver.name;
  document.getElementById('invDriverRating').innerText = driver.rating;
  const distance = Math.abs(ride.drop - ride.pickup);
  const base = rideService.baseFareForType(ride.type);
  const perKm = rideService.perKmForType(ride.type);
  const surge = rideService.surgeMultiplier();
  document.getElementById('baseFare').innerText = base;
  document.getElementById('distFare').innerText = distance * perKm;
  document.getElementById('surgeFactor').innerText = surge;
  document.getElementById('invTotal').innerText = ride.fare;
  document.getElementById('invPayment').innerText = ride.paymentMethod;
}

/* ---------------------------
   Drivers page rendering
--------------------------- */
function renderDrivers() {
  const grid = document.getElementById('driversGrid');
  if (!grid) return;
  let list = [...App.drivers];
  const q = (document.getElementById('driverSearch')?.value || '').toLowerCase();
  list = list.filter(d => d.name.toLowerCase().includes(q));
  const statusF = document.getElementById('statusFilter')?.value;
  if (statusF === 'online') list = list.filter(d => d.online);
  if (statusF === 'offline') list = list.filter(d => !d.online);
  const availF = document.getElementById('availabilityFilter')?.value;
  if (availF === 'free') list = list.filter(d => d.available);
  if (availF === 'busy') list = list.filter(d => !d.available);
  const sortF = document.getElementById('sortFilter')?.value;
  if (sortF === 'name') list.sort((a,b)=> a.name.localeCompare(b.name));
  if (sortF === 'rating') list.sort((a,b)=> b.rating - a.rating);
  if (sortF === 'location') list.sort((a,b)=> a.location - b.location);
  grid.innerHTML = '';
  list.forEach(d => {
    const card = document.createElement('div'); card.className = 'driver-card2';
    card.innerHTML = `<h3>${d.name}</h3>
      <p class="muted">⭐ ${d.rating}</p>
      <p><b>Status:</b> <span class="${d.online ? 'driver-status-online' : 'driver-status-offline'}">${d.online ? 'Online' : 'Offline'}</span></p>
      <p><b>Availability:</b> <span class="${d.available ? 'driver-available' : 'driver-busy'}">${d.available ? 'Free' : 'Busy'}</span></p>
      <p><b>Location:</b> ${d.location}</p>
      <p><b>Vehicle:</b> ${d.vehicle}</p>`;
    grid.appendChild(card);
  });
}

/* ---------------------------
   History rendering
--------------------------- */
function renderHistory() {
  const body = document.getElementById('histBody');
  if (!body) return;
  let rides = getRides();
  const q = (document.getElementById('histSearch')?.value || '').toLowerCase();
  rides = rides.filter(r => (r.riderName || '').toLowerCase().includes(q) || (r.type || '').toLowerCase().includes(q));
  const statusF = document.getElementById('histStatus')?.value;
  if (statusF && statusF !== 'all') rides = rides.filter(r => r.status === statusF);
  const sortF = document.getElementById('histSort')?.value;
  if (sortF === 'timeNew') rides.sort((a,b)=> b.requestedAt - a.requestedAt);
  if (sortF === 'timeOld') rides.sort((a,b)=> a.requestedAt - b.requestedAt);
  if (sortF === 'fareHigh') rides.sort((a,b)=> b.fare - a.fare);
  if (sortF === 'fareLow') rides.sort((a,b)=> a.fare - b.fare);
  body.innerHTML = '';
  if (rides.length === 0) { body.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:14px;">No rides found.</td></tr>`; return; }
  rides.forEach(r => {
    const tr = document.createElement('tr');
    const date = new Date(r.requestedAt).toLocaleString();
    const statusClass = r.status === 'completed' ? 'status-completed' : r.status === 'cancelled' ? 'status-cancelled' : r.status === 'ongoing' ? 'status-ongoing' : 'status-requested';
    tr.innerHTML = `<td>${date}</td>
      <td>${r.riderName}</td>
      <td>${r.pickup}</td>
      <td>${r.drop}</td>
      <td>₹${r.fare}</td>
      <td>${r.type}</td>
      <td><span class="status-badge ${statusClass}">${r.status}</span></td>
      <td>${r.status === 'completed' ? `<a class="view-invoice-btn" href="invoice.html" onclick="localStorage.setItem('lastRideId','${r.id}')">View</a>` : `<span class="muted small">-</span>`}</td>`;
    body.appendChild(tr);
  });
}

/* ---------------------------
   Contact form
--------------------------- */
function submitContact() {
  const name = document.getElementById('contactName')?.value || '';
  const email = document.getElementById('contactEmail')?.value || '';
  const msg = document.getElementById('contactMsg')?.value || '';
  const fb = document.getElementById('contactFeedback');
  if (!name || !email || !msg) { if (fb) fb.innerText = 'Please fill all fields.'; return; }
  if (fb) fb.innerText = 'Message sent. We will contact you soon.';
  document.getElementById('contactName').value = '';
  document.getElementById('contactEmail').value = '';
  document.getElementById('contactMsg').value = '';
}

/* ---------------------------
   Init on DOMContentLoaded
--------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  // header actions
  updateHeader();
  // set footer year if present
  const year = document.getElementById('year'); if (year) year.textContent = new Date().getFullYear();
  // load page-specific UI
  renderDriversPreview();
  renderDrivers();
  const quick = JSON.parse(localStorage.getItem('quickBooking') || 'null');
  if (quick && document.getElementById('bkName')) {
    document.getElementById('bkName').value = quick.riderName || '';
    document.getElementById('bkPickup').value = quick.pickup || '';
    document.getElementById('bkDrop').value = quick.drop || '';
    localStorage.removeItem('quickBooking');
    const msg = document.getElementById('bkMsg'); if (msg) msg.innerText = 'Quick booking loaded — verify details and confirm.';
  }
});
