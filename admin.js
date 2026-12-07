// Load all saved data from the browser's localStorage
const seatStates = JSON.parse(localStorage.getItem("seatStates")) || {};
const violations = JSON.parse(localStorage.getItem("violations")) || [];

// Add one cell with some text to a table row
function addCell(row, text) {
  const cell = document.createElement("td");
  cell.textContent = text;
  row.appendChild(cell);
}

// ----- Seat usage: count the seats in each state, floor by floor -----

const usageTableBody = document.querySelector(".usage-table-body");

// Counts for the whole library, added up floor by floor
const totalCounts = { available: 0, occupied: 0, break: 0 };

for (let floor = 1; floor <= FLOOR_COUNT; floor++) {
  // Every floor starts with zero seats in each state
  const counts = { available: 0, occupied: 0, break: 0 };

  for (let number = 1; number <= SEATS_PER_FLOOR; number++) {
    const state = seatStates[makeSeatId(floor, number)] || "available";
    counts[state] = counts[state] + 1;
    totalCounts[state] = totalCounts[state] + 1;
  }

  // One table row for this floor
  const row = document.createElement("tr");
  addCell(row, "Floor " + floor);
  addCell(row, counts.available);
  addCell(row, counts.occupied);
  addCell(row, counts.break);
  usageTableBody.appendChild(row);
}

// A last row with the totals of all floors
const totalRow = document.createElement("tr");
totalRow.classList.add("total-row");
addCell(totalRow, "All floors");
addCell(totalRow, totalCounts.available);
addCell(totalRow, totalCounts.occupied);
addCell(totalRow, totalCounts.break);
usageTableBody.appendChild(totalRow);

// ----- Violation records: newest first -----

const violationCount = document.querySelector(".violation-count");
violationCount.textContent = violations.length;

const violationTableBody = document.querySelector(".violation-table-body");

if (violations.length === 0) {
  // No records: one row that says so, stretched across all 3 columns
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.textContent = "No violations recorded.";
  cell.colSpan = 3;
  row.appendChild(cell);
  violationTableBody.appendChild(row);
}

// Count backwards, from the last (newest) record to the first (oldest)
for (let i = violations.length - 1; i >= 0; i--) {
  const violation = violations[i];

  const row = document.createElement("tr");
  addCell(row, formatDate(violation.time));
  addCell(row, violation.type);
  addCell(row, violation.seatId);
  violationTableBody.appendChild(row);
}

// ----- Reset: delete all saved data after asking first -----

const resetButton = document.querySelector(".reset-button");

resetButton.addEventListener("click", function () {
  const confirmed = confirm("Delete all seats, reading time, badges and violations? This cannot be undone.");

  if (confirmed) {
    localStorage.clear();
    window.location.reload();
  }
});
