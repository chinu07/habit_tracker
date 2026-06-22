import { firebaseConfig } from "./firebase-config.js";

const STORAGE_KEY = "habit-ledger-v1";
const COLORS = ["#27745a", "#c5543d", "#2d6f9f", "#7c5ab8", "#c28a22", "#4a7f38"];
const DAY_MS = 24 * 60 * 60 * 1000;

const state = loadState();
let selectedColor = COLORS[0];
let weekStart = startOfWeek(new Date());
let auth = null;
let db = null;
let userDoc = null;
let unsubscribeCloud = null;
let currentUser = null;
let applyingCloudState = false;
let syncReady = false;
let createUserWithEmailAndPassword = null;
let doc = null;
let firebaseSignOut = null;
let getDoc = null;
let onSnapshot = null;
let serverTimestamp = null;
let setDoc = null;
let signInWithEmailAndPassword = null;

const habitForm = document.querySelector("#habitForm");
const habitName = document.querySelector("#habitName");
const colorSwatches = document.querySelector("#colorSwatches");
const weekdayRow = document.querySelector("#weekdayRow");
const habitList = document.querySelector("#habitList");
const emptyState = document.querySelector("#emptyState");
const weekLabel = document.querySelector("#weekLabel");
const todayScore = document.querySelector("#todayScore");
const currentStreak = document.querySelector("#currentStreak");
const activeHabits = document.querySelector("#activeHabits");
const historyRange = document.querySelector("#historyRange");
const historySummary = document.querySelector("#historySummary");
const historyChart = document.querySelector("#historyChart");
const syncStatus = document.querySelector("#syncStatus");
const authForm = document.querySelector("#authForm");
const authEmail = document.querySelector("#authEmail");
const authPassword = document.querySelector("#authPassword");
const signOutButton = document.querySelector("#signOut");
const template = document.querySelector("#habitTemplate");

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

document.querySelector("#prevWeek").addEventListener("click", () => {
  weekStart = addDays(weekStart, -7);
  render();
});

document.querySelector("#nextWeek").addEventListener("click", () => {
  weekStart = addDays(weekStart, 7);
  render();
});

document.querySelector("#jumpToday").addEventListener("click", () => {
  weekStart = startOfWeek(new Date());
  render();
});

document.querySelector("#exportData").addEventListener("click", exportData);
document.querySelector("#importData").addEventListener("change", importData);
authForm.addEventListener("submit", handleAuthSubmit);
signOutButton.addEventListener("click", handleSignOut);

habitForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = habitName.value.trim();
  if (!name) return;

  state.habits.push({
    id: crypto.randomUUID(),
    name,
    color: selectedColor,
    completions: {}
  });

  habitName.value = "";
  saveState();
  render();
});

setupCloudSync();

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved);

  return {
    habits: [
      {
        id: crypto.randomUUID(),
        name: "Morning walk",
        color: COLORS[0],
        completions: {}
      },
      {
        id: crypto.randomUUID(),
        name: "Read",
        color: COLORS[2],
        completions: {}
      }
    ]
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (syncReady && userDoc && !applyingCloudState) {
    setDoc(userDoc, { habits: state.habits, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {
      setSyncStatus("Cloud save failed");
    });
  }
}

function render() {
  renderSwatches();
  renderWeekHeader();
  renderHabits();
  renderMetrics();
  renderHistory();
}

function renderSwatches() {
  colorSwatches.innerHTML = "";
  COLORS.forEach((color) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "swatch";
    button.style.background = color;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-label", color);
    button.setAttribute("aria-checked", String(color === selectedColor));
    button.addEventListener("click", () => {
      selectedColor = color;
      renderSwatches();
    });
    colorSwatches.append(button);
  });
}

function renderWeekHeader() {
  weekdayRow.innerHTML = "";
  const days = getWeekDays();
  const label = document.createElement("div");
  label.className = "weekday";
  label.textContent = "Habit";
  weekdayRow.append(label);

  days.forEach((day) => {
    const node = document.createElement("div");
    node.className = `weekday${isSameDate(day, new Date()) ? " today" : ""}`;
    node.innerHTML = `<span>${day.toLocaleDateString(undefined, { weekday: "short" })}<br>${day.getDate()}</span>`;
    weekdayRow.append(node);
  });

  const streak = document.createElement("div");
  streak.className = "weekday";
  streak.textContent = "Streak";
  weekdayRow.append(streak);

  weekLabel.textContent = `${formatShort(days[0])} - ${formatShort(days[6])}`;
}

function renderHabits() {
  habitList.innerHTML = "";
  emptyState.style.display = state.habits.length ? "none" : "block";

  state.habits.forEach((habit) => {
    const row = template.content.firstElementChild.cloneNode(true);
    row.querySelector(".color-dot").style.background = habit.color;
    row.querySelector("strong").textContent = habit.name;
    row.querySelector(".streak-badge").textContent = `${getStreak(habit)} days`;

    row.querySelector(".delete-button").addEventListener("click", () => {
      state.habits = state.habits.filter((item) => item.id !== habit.id);
      saveState();
      render();
    });

    const cells = row.querySelector(".day-cells");
    getWeekDays().forEach((day) => {
      const key = dateKey(day);
      const cell = document.createElement("div");
      cell.className = "day-cell";

      const button = document.createElement("button");
      button.type = "button";
      button.className = `check-button${habit.completions[key] ? " done" : ""}`;
      button.style.background = habit.completions[key] ? habit.color : "";
      button.setAttribute("aria-label", `${habit.name} on ${day.toLocaleDateString()}`);
      button.addEventListener("click", () => {
        habit.completions[key] = !habit.completions[key];
        if (!habit.completions[key]) delete habit.completions[key];
        saveState();
        render();
      });

      cell.append(button);
      cells.append(cell);
    });

    habitList.append(row);
  });
}

function renderMetrics() {
  const today = dateKey(new Date());
  const completedToday = state.habits.filter((habit) => habit.completions[today]).length;
  const percent = state.habits.length ? Math.round((completedToday / state.habits.length) * 100) : 0;
  const best = state.habits.reduce((max, habit) => Math.max(max, getStreak(habit)), 0);

  todayScore.textContent = `${percent}%`;
  currentStreak.textContent = best;
  activeHabits.textContent = state.habits.length;
}

function renderHistory() {
  const days = Array.from({ length: 30 }, (_, index) => addDays(new Date(), index - 29));
  const first = days[0];
  const last = days[days.length - 1];
  const dailyTotals = days.map((day) => {
    const key = dateKey(day);
    return state.habits.filter((habit) => habit.completions[key]).length;
  });
  const totalPossible = state.habits.length * days.length;
  const totalDone = dailyTotals.reduce((sum, count) => sum + count, 0);
  const completionRate = totalPossible ? Math.round((totalDone / totalPossible) * 100) : 0;
  const perfectDays = dailyTotals.filter((count) => state.habits.length > 0 && count === state.habits.length).length;
  const activeDays = dailyTotals.filter((count) => count > 0).length;

  historyRange.textContent = `${formatShort(first)} - ${formatShort(last)}`;
  historySummary.innerHTML = "";
  [
    ["30-day rate", `${completionRate}%`],
    ["Active days", activeDays],
    ["Perfect days", perfectDays]
  ].forEach(([label, value]) => {
    const card = document.createElement("div");
    card.className = "history-stat";
    card.innerHTML = `<strong>${value}</strong><span>${label}</span>`;
    historySummary.append(card);
  });

  historyChart.innerHTML = "";
  days.forEach((day, index) => {
    const count = dailyTotals[index];
    const level = state.habits.length ? Math.round((count / state.habits.length) * 4) : 0;
    const cell = document.createElement("div");
    cell.className = `history-cell level-${level}`;
    cell.title = `${day.toLocaleDateString()}: ${count} of ${state.habits.length} habits`;
    cell.setAttribute("aria-label", cell.title);
    cell.textContent = day.getDate();
    historyChart.append(cell);
  });
}

function exportData() {
  const payload = JSON.stringify({ exportedAt: new Date().toISOString(), ...state }, null, 2);
  const blob = new Blob([payload], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `habit-ledger-${dateKey(new Date())}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const imported = JSON.parse(reader.result);
      if (!Array.isArray(imported.habits)) throw new Error("Missing habits");
      state.habits = normalizeHabits(imported.habits);
      saveState();
      render();
    } catch {
      window.alert("That file does not look like Habit Ledger data.");
    } finally {
      event.target.value = "";
    }
  });
  reader.readAsText(file);
}

async function setupCloudSync() {
  if (!isFirebaseConfigured()) {
    setSyncStatus("Cloud not configured");
    authForm.hidden = true;
    return;
  }

  try {
    const appModule = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js");
    const authModule = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js");
    const firestoreModule = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js");

    createUserWithEmailAndPassword = authModule.createUserWithEmailAndPassword;
    doc = firestoreModule.doc;
    firebaseSignOut = authModule.signOut;
    getDoc = firestoreModule.getDoc;
    onSnapshot = firestoreModule.onSnapshot;
    serverTimestamp = firestoreModule.serverTimestamp;
    setDoc = firestoreModule.setDoc;
    signInWithEmailAndPassword = authModule.signInWithEmailAndPassword;

    const app = appModule.initializeApp(firebaseConfig);
    auth = authModule.getAuth(app);
    db = firestoreModule.getFirestore(app);
    authModule.onAuthStateChanged(auth, handleAuthState);
    setSyncStatus("Sign in to sync");
  } catch {
    setSyncStatus("Cloud unavailable");
  }
}

function isFirebaseConfigured() {
  return Boolean(firebaseConfig?.apiKey && firebaseConfig.apiKey !== "PASTE_FIREBASE_API_KEY");
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  if (!auth) return;

  const email = authEmail.value.trim();
  const password = authPassword.value;
  if (!email || !password) return;

  setSyncStatus("Signing in...");
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    if (error.code === "auth/invalid-credential" || error.code === "auth/user-not-found") {
      try {
        await createUserWithEmailAndPassword(auth, email, password);
      } catch {
        setSyncStatus("Could not create account");
      }
    } else {
      setSyncStatus("Sign in failed");
    }
  }
}

async function handleSignOut() {
  if (!auth) return;
  await firebaseSignOut(auth);
}

async function handleAuthState(user) {
  currentUser = user;
  if (unsubscribeCloud) unsubscribeCloud();
  unsubscribeCloud = null;
  userDoc = null;
  syncReady = false;

  authForm.hidden = Boolean(user);
  signOutButton.hidden = !user;

  if (!user) {
    setSyncStatus(isFirebaseConfigured() ? "Sign in to sync" : "Cloud not configured");
    return;
  }

  authPassword.value = "";
  userDoc = doc(db, "users", user.uid);
  setSyncStatus("Syncing...");

  const snapshot = await getDoc(userDoc);
  if (snapshot.exists()) {
    applyCloudState(snapshot.data());
  } else {
    await setDoc(userDoc, { habits: state.habits, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  }

  syncReady = true;
  unsubscribeCloud = onSnapshot(userDoc, (cloudSnapshot) => {
    if (!cloudSnapshot.exists()) return;
    applyCloudState(cloudSnapshot.data());
    setSyncStatus(`Synced as ${currentUser.email}`);
  });
}

function applyCloudState(data) {
  if (!Array.isArray(data.habits)) return;
  applyingCloudState = true;
  state.habits = normalizeHabits(data.habits);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
  applyingCloudState = false;
}

function normalizeHabits(habits) {
  return habits.map((habit) => ({
    id: habit.id || crypto.randomUUID(),
    name: String(habit.name || "Untitled habit").slice(0, 34),
    color: habit.color || COLORS[0],
    completions: habit.completions && typeof habit.completions === "object" ? habit.completions : {}
  }));
}

function setSyncStatus(message) {
  syncStatus.textContent = message;
}

function getWeekDays() {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

function startOfWeek(date) {
  const clean = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (clean.getDay() + 6) % 7;
  return addDays(clean, -offset);
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function isSameDate(left, right) {
  return dateKey(left) === dateKey(right);
}

function formatShort(date) {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getStreak(habit) {
  let cursor = new Date();
  let streak = 0;

  while (habit.completions[dateKey(cursor)]) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

render();
