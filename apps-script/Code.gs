const SHEET_ID = "1LNhzdi8fpgHp2u2tA8I5kNHg_kJMQe44AMK9Nx2hgiQ";

function doGet(e) {
  const action = e.parameter.action || "load";
  const callback = e.parameter.callback || "callback";
  const payload = action === "load" ? loadHabitData() : { ok: false, error: "Unknown action" };
  const safeCallback = callback.replace(/[^\w.$]/g, "");
  return ContentService.createTextOutput(`${safeCallback}(${JSON.stringify(payload)});`).setMimeType(
    ContentService.MimeType.JAVASCRIPT
  );
}

function doPost(e) {
  const action = e.parameter.action || "save";
  if (action !== "save") return jsonResponse({ ok: false, error: "Unknown action" });

  const data = JSON.parse(e.parameter.data || "{}");
  saveHabitData(data);
  return jsonResponse({ ok: true, savedAt: new Date().toISOString() });
}

function loadHabitData() {
  const spreadsheet = SpreadsheetApp.openById(SHEET_ID);
  const dataSheet = ensureSheet(spreadsheet, "HabitData", ["key", "value", "updated_at"]);
  const rows = dataSheet.getDataRange().getValues();
  const stateRow = rows.find((row) => row[0] === "state");

  if (stateRow && stateRow[1]) {
    return { ok: true, state: JSON.parse(stateRow[1]), loadedAt: new Date().toISOString() };
  }

  return { ok: true, state: rebuildStateFromTabs(spreadsheet), loadedAt: new Date().toISOString() };
}

function saveHabitData(state) {
  const normalized = {
    habits: Array.isArray(state.habits) ? state.habits : []
  };
  const spreadsheet = SpreadsheetApp.openById(SHEET_ID);

  const dataSheet = ensureSheet(spreadsheet, "HabitData", ["key", "value", "updated_at"]);
  dataSheet.clearContents();
  dataSheet.getRange(1, 1, 2, 3).setValues([
    ["key", "value", "updated_at"],
    ["state", JSON.stringify(normalized), new Date()]
  ]);
  dataSheet.autoResizeColumns(1, 3);

  writeHabitsSheet(spreadsheet, normalized.habits);
  writeCompletionsSheet(spreadsheet, normalized.habits);
}

function writeHabitsSheet(spreadsheet, habits) {
  const sheet = ensureSheet(spreadsheet, "Habits", ["habit_id", "name", "color", "active", "created_at"]);
  sheet.clearContents();
  const rows = [["habit_id", "name", "color", "active", "created_at"]];
  habits.forEach((habit) => {
    rows.push([habit.id || "", habit.name || "", habit.color || "", true, habit.createdAt || ""]);
  });
  sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sheet.autoResizeColumns(1, rows[0].length);
}

function writeCompletionsSheet(spreadsheet, habits) {
  const sheet = ensureSheet(spreadsheet, "Completions", ["habit_id", "date", "completed_at"]);
  sheet.clearContents();
  const rows = [["habit_id", "date", "completed_at"]];
  habits.forEach((habit) => {
    const completions = habit.completions || {};
    Object.keys(completions)
      .sort()
      .forEach((date) => {
        rows.push([habit.id || "", date, completions[date] === true ? "" : completions[date]]);
      });
  });
  sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sheet.autoResizeColumns(1, rows[0].length);
}

function rebuildStateFromTabs(spreadsheet) {
  const habitsSheet = spreadsheet.getSheetByName("Habits");
  const completionsSheet = spreadsheet.getSheetByName("Completions");
  if (!habitsSheet) return { habits: [] };

  const habitRows = habitsSheet.getDataRange().getValues().slice(1);
  const completionRows = completionsSheet ? completionsSheet.getDataRange().getValues().slice(1) : [];
  const habits = habitRows
    .filter((row) => row[0])
    .map((row) => ({
      id: String(row[0]),
      name: String(row[1] || "Untitled habit"),
      color: String(row[2] || "#27745a"),
      completions: {}
    }));

  const byId = {};
  habits.forEach((habit) => {
    byId[habit.id] = habit;
  });
  completionRows.forEach((row) => {
    const habit = byId[String(row[0])];
    if (!habit || !row[1]) return;
    habit.completions[formatDateKey(row[1])] = row[2] || true;
  });

  return { habits };
}

function ensureSheet(spreadsheet, name, headers) {
  const sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sheet;
}

function formatDateKey(value) {
  if (Object.prototype.toString.call(value) === "[object Date]") {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(value).slice(0, 10);
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
