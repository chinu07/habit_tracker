const STORAGE_KEY = "habit-ledger-v1";
const COLORS = ["#27745a", "#c5543d", "#2d6f9f", "#7c5ab8", "#c28a22", "#4a7f38"];
const DAY_MS = 24 * 60 * 60 * 1000;

const state = loadState();
let selectedColor = COLORS[0];
let weekStart = startOfWeek(new Date());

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
      state.habits = imported.habits.map((habit) => ({
        id: habit.id || crypto.randomUUID(),
        name: String(habit.name || "Untitled habit").slice(0, 34),
        color: habit.color || COLORS[0],
        completions: habit.completions && typeof habit.completions === "object" ? habit.completions : {}
      }));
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
