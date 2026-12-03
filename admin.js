
import {
  firebaseConfigured,
  auth,
  db,
  storage
} from "./firebase-init.js";

import {
  ADMIN_EMAIL,
  BUSINESS_WHATSAPP
} from "./firebase-config.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  collection,
  onSnapshot,
  query,
  orderBy,
  doc,
  getDoc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  ref,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";

const $ = id => document.getElementById(id);
const loginPanel = $("loginPanel"), dashboard = $("dashboard"), loginMessage = $("loginMessage");
let bookings = [], unsubscribe = null;
const money = n => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n || 0));
const safe = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const dateText = value => value || "Not specified";
const whatsappNumber = value => { const digits = String(value || "").replace(/\D/g, ""); return digits.length === 10 ? `91${digits}` : digits; };

if (!firebaseConfigured) {
  loginMessage.textContent = "Firebase is not configured. Open firebase-config.js and add your Firebase Web App settings first.";
  loginMessage.classList.add("error");
  $("loginForm").querySelector("button").disabled = true;
}

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault(); if (!firebaseConfigured) return;
  const btn = e.currentTarget.querySelector("button"); btn.disabled = true;
  loginMessage.textContent = "Signing in..."; loginMessage.className = "notice";
  const email = e.currentTarget.elements.email.value.trim();
  try {
    if (email.toLowerCase() !== ADMIN_EMAIL.toLowerCase() || ADMIN_EMAIL.includes("YOUR_")) throw new Error("This email is not the configured admin account.");
    await signInWithEmailAndPassword(auth, email, e.currentTarget.elements.password.value);
  } catch (err) { loginMessage.textContent = friendlyError(err); loginMessage.className = "notice error"; }
  finally { btn.disabled = false; }
});
$("logoutBtn").addEventListener("click", () => signOut(auth));
if (firebaseConfigured) onAuthStateChanged(auth, user => {
  const isAdmin = user && ADMIN_EMAIL && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
  loginPanel.hidden = !!isAdmin; dashboard.hidden = !isAdmin;
  if (unsubscribe) { unsubscribe(); unsubscribe = null; }
  if (isAdmin) listenBookings();
  else if (user) signOut(auth);
});
function friendlyError(err) {
  if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") return "Incorrect email or password.";
  if (err.code === "auth/too-many-requests") return "Too many attempts. Please try again later.";
  return err.message || "Unable to sign in.";
}
function listenBookings() {
  $("dashboardMessage").textContent = "";
  unsubscribe = onSnapshot(query(collection(db, "bookings"), orderBy("createdAt", "desc")), snap => {
    bookings = snap.docs.map(d => ({ id: d.id, ...d.data() })); render();
  }, err => { $("dashboardMessage").textContent = `Could not load bookings: ${err.message}`; $("dashboardMessage").className = "notice error"; });
}
$("refreshBtn").addEventListener("click", () => { if (unsubscribe) unsubscribe(); listenBookings(); });
$("searchInput").addEventListener("input", render);
$("statusFilter").addEventListener("change", render);
function render() {
  const total = bookings.length, pending = bookings.filter(b => ["New","Accepted"].includes(b.status)).length;
  const working = bookings.filter(b => b.status === "Working" || b.status === "Ready").length;
  const completed = bookings.filter(b => b.status === "Completed").length;
  const balance = bookings.reduce((sum,b) => sum + Math.max(0, Number(b.totalAmount || 0) - Number(b.advanceAmount || 0)), 0);
  $("totalCount").textContent = total; $("pendingCount").textContent = pending; $("workingCount").textContent = working; $("completedCount").textContent = completed; $("balanceTotal").textContent = money(balance);
  const term = $("searchInput").value.toLowerCase().trim(), status = $("statusFilter").value;
  const filtered = bookings.filter(b => (status === "All" || b.status === status) && [b.customerName,b.phone,b.id,b.workType].some(v => String(v || "").toLowerCase().includes(term)));
  const list = $("bookingList");
  if (!filtered.length) { list.innerHTML = '<div class="empty-state"><i class="fa-regular fa-folder-open"></i><h3>No bookings found</h3><p>Customer booking requests will appear here.</p></div>'; return; }
  list.innerHTML = filtered.map(b => `<article class="booking-card" data-id="${safe(b.id)}">
    <div class="booking-card-top"><div><span class="booking-id">${safe(b.id.slice(0,9).toUpperCase())}</span><h3>${safe(b.customerName)}</h3><a class="phone-link" href="tel:${safe(b.phone)}">${safe(b.phone)}</a></div><span class="status-pill status-${safe((b.status||"New").toLowerCase())}">${safe(b.status || "New")}</span></div>
    <div class="booking-meta"><span><i class="fa-solid fa-scissors"></i> ${safe(b.workType)}</span><span><i class="fa-regular fa-calendar"></i> Delivery: ${safe(dateText(b.deliveryDate))}</span></div>
    ${b.requirements ? `<p class="requirements">${safe(b.requirements)}</p>` : ""}
    <div class="photo-slot" id="photo-${safe(b.id)}"><button class="text-btn photo-btn" data-photo="${safe(b.id)}"><i class="fa-regular fa-image"></i> View reference photo</button></div>
    <div class="payment-grid"><label>Total amount (₹)<input class="total-input" type="number" min="0" step="1" value="${Number(b.totalAmount||0)}"></label><label>Advance received (₹)<input class="advance-input" type="number" min="0" step="1" value="${Number(b.advanceAmount||0)}"></label><div class="balance-box"><small>Balance</small><strong>${money(Math.max(0,Number(b.totalAmount||0)-Number(b.advanceAmount||0)))}</strong></div></div>
    <div class="card-actions"><label class="status-label">Order status<select class="status-select">${["New","Accepted","Working","Ready","Completed","Cancelled"].map(s=>`<option ${b.status===s?"selected":""}>${s}</option>`).join("")}</select></label><button class="save-btn" data-save="${safe(b.id)}"><i class="fa-solid fa-floppy-disk"></i> Save updates</button><button class="wa-btn" data-wa="${safe(b.id)}"><i class="fa-brands fa-whatsapp"></i> WhatsApp</button></div>
  </article>`).join("");
  list.querySelectorAll("[data-save]").forEach(btn => btn.addEventListener("click", () => saveBooking(btn.dataset.save, btn)));
  list.querySelectorAll("[data-wa]").forEach(btn => btn.addEventListener("click", () => notifyCustomer(btn.dataset.wa)));
  list.querySelectorAll("[data-photo]").forEach(btn => btn.addEventListener("click", () => loadPhoto(btn.dataset.photo, btn)));
}
async function saveBooking(id, btn) {
  const card = btn.closest(".booking-card"), total = Number(card.querySelector(".total-input").value), advance = Number(card.querySelector(".advance-input").value), status = card.querySelector(".status-select").value;
  if (!Number.isFinite(total) || !Number.isFinite(advance) || total < 0 || advance < 0 || advance > total) { alert("Enter valid amounts. Advance cannot be greater than total amount."); return; }
  btn.disabled = true;
  try {
    await updateDoc(doc(db,"bookings",id), { totalAmount: total, advanceAmount: advance, balanceAmount: total-advance, status, updatedAt: new Date() });
    $("dashboardMessage").textContent = "Booking updated successfully."; $("dashboardMessage").className = "notice success";
    const booking = bookings.find(b=>b.id===id);
    if (booking) { const msg = `Hello ${booking.customerName}, your Mohana Aari Work order status is now: ${status}. Total: ${money(total)}, advance: ${money(advance)}, balance: ${money(total-advance)}. Thank you!`;
      if (confirm("Booking saved. Open WhatsApp to notify the customer about this update?")) window.open(`https://wa.me/${whatsappNumber(booking.phone)}?text=${encodeURIComponent(msg)}`,"_blank","noopener"); }
  } catch(err) { alert(`Could not save: ${err.message}`); }
  finally { btn.disabled = false; }
}
function notifyCustomer(id) {
  const b = bookings.find(x=>x.id===id); if (!b) return;
  const msg = `Hello ${b.customerName}, thank you for choosing Mohana Aari Work. Your order status: ${b.status || "New"}. Total: ${money(b.totalAmount)}, advance: ${money(b.advanceAmount)}, balance: ${money(Math.max(0,Number(b.totalAmount||0)-Number(b.advanceAmount||0)))}. Please contact us for any queries.`;
  window.open(`https://wa.me/${whatsappNumber(b.phone)}?text=${encodeURIComponent(msg)}`,"_blank","noopener");
}
async function loadPhoto(id, btn) {
  const slot = $("photo-"+id); btn.disabled = true; btn.textContent = "Loading photo...";
  try {
    const snap = await getDoc(doc(db,"bookings",id,"private","photo"));
    const path = snap.exists() ? snap.data().photoPath : "";
    if (path) {
      const url = await getDownloadURL(ref(storage, path));
      slot.innerHTML = `<a href="${safe(url)}" target="_blank" rel="noopener" class="photo-link"><i class="fa-regular fa-image"></i> Open customer reference photo</a>`;
    } else slot.innerHTML = '<span class="muted small">No reference photo attached.</span>';
  } catch(err) { slot.textContent = "Unable to load photo."; }
}
