import { requireLogin } from "./account.js";
import { watchCollection, deleteAllLibraryData, releaseOverdueSeat } from "./library-data.js";
import { FLOOR_COUNT, SEATS_PER_FLOOR, makeSeatId, seatStateOf, formatDate, formatDuration, getOverdueViolation, BADGES, hasEarnedBadge } from "./rules.js";

// Only admins can use this page
await requireLogin(["admin"]);

// Add one cell with some text to a table row
function addCell(row, text) {
  const cell = document.createElement("td");
  cell.textContent = text;
  row.appendChild(cell);
}

// One row that says the table is empty, stretched across all its columns
function addEmptyRow(tableBody, text, columnCount) {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.textContent = text;
  cell.colSpan = columnCount;
  row.appendChild(cell);
  tableBody.appendChild(row);
}

// ----- Seat usage: count the seats in each state, floor by floor -----

const usageTableBody = document.querySelector(".usage-table-body");

function showSeatUsage(seats) {
  usageTableBody.innerHTML = "";

  // Counts for the whole library, added up floor by floor
  const totalCounts = { available: 0, occupied: 0, break: 0 };

  for (let floor = 1; floor <= FLOOR_COUNT; floor++) {
    // Every floor starts with zero seats in each state
    const counts = { available: 0, occupied: 0, break: 0 };

    for (let number = 1; number <= SEATS_PER_FLOOR; number++) {
      const state = seatStateOf(seats[makeSeatId(floor, number)]);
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
}

// ----- Overdue seats: seats that have broken a rule, with a Release button -----

const overdueTableBody = document.querySelector(".overdue-table-body");

function showOverdueSeats(seats) {
  overdueTableBody.innerHTML = "";

  // Seat IDs in order, e.g. F1-001, F1-002, ...
  const seatIds = Object.keys(seats).sort();
  let overdueCount = 0;

  for (const seatId of seatIds) {
    const seat = seats[seatId];
    const violation = getOverdueViolation(seat, Date.now());
    if (violation === null) {
      continue;
    }
    overdueCount++;

    const row = document.createElement("tr");
    addCell(row, seatId);
    addCell(row, seat.holderStudentId);
    addCell(row, violation);
    addCell(row, formatDate(seat.startTime));

    // The Release button of this seat
    const buttonCell = document.createElement("td");
    const releaseButton = document.createElement("button");
    releaseButton.type = "button";
    releaseButton.classList.add("action-button", "danger-button");
    releaseButton.textContent = "Release";
    releaseButton.addEventListener("click", async function () {
      const confirmed = confirm("Release seat " + seatId + "? Student " + seat.holderStudentId + " gets a \"" + violation + "\" violation.");
      if (!confirmed) {
        return;
      }

      releaseButton.disabled = true;
      try {
        await releaseOverdueSeat(seatId);
      } catch (error) {
        alert("Could not release the seat: " + error.message);
        releaseButton.disabled = false;
      }
    });
    buttonCell.appendChild(releaseButton);
    row.appendChild(buttonCell);

    overdueTableBody.appendChild(row);
  }

  if (overdueCount === 0) {
    addEmptyRow(overdueTableBody, "No overdue seats.", 5);
  }
}

// ----- Students: reading time, current seat and violations of each student -----

const studentTableBody = document.querySelector(".student-table-body");

// The icons of the badges a student has earned, e.g. "🥉 🥈", or "-" if none
function earnedBadgeIcons(totalReadingTime) {
  const icons = [];
  for (const badge of BADGES) {
    if (hasEarnedBadge(badge, totalReadingTime)) {
      icons.push(badge.icon);
    }
  }
  return icons.length > 0 ? icons.join(" ") : "-";
}

function showStudents(students, violations) {
  studentTableBody.innerHTML = "";

  // Count the violations of each student (by account ID)
  const violationCounts = {};
  for (const violation of violations) {
    violationCounts[violation.uid] = (violationCounts[violation.uid] || 0) + 1;
  }

  // Sort the students by student ID
  const uids = Object.keys(students);
  uids.sort(function (a, b) {
    return students[a].studentId.localeCompare(students[b].studentId);
  });

  if (uids.length === 0) {
    addEmptyRow(studentTableBody, "No student has checked in yet.", 5);
  }

  for (const uid of uids) {
    const student = students[uid];
    const row = document.createElement("tr");
    addCell(row, student.studentId);
    addCell(row, student.activeSeatId || "-");
    addCell(row, formatDuration(student.totalReadingTime));
    addCell(row, earnedBadgeIcons(student.totalReadingTime));
    addCell(row, violationCounts[uid] || 0);
    studentTableBody.appendChild(row);
  }
}

// ----- Violation records: newest first -----

const violationCount = document.querySelector(".violation-count");
const violationTableBody = document.querySelector(".violation-table-body");

function showViolations(violations) {
  violationTableBody.innerHTML = "";
  violationCount.textContent = violations.length;

  if (violations.length === 0) {
    addEmptyRow(violationTableBody, "No violations recorded.", 4);
  }

  for (const violation of violations) {
    const row = document.createElement("tr");
    addCell(row, formatDate(violation.time));
    addCell(row, violation.type);
    addCell(row, violation.seatId);
    addCell(row, violation.studentId);
    violationTableBody.appendChild(row);
  }
}

// ----- Live data: redraw a table whenever its data changes in the database -----

// If some data cannot be loaded, say so at the top of the page
const noticeText = document.querySelector(".notice");
function showLoadError(error) {
  noticeText.textContent = "Could not load the data: " + error.message;
}

let latestStudents = {};
let latestViolations = [];

let latestSeats = {};

watchCollection("seats", function (seats) {
  latestSeats = seats;
  showSeatUsage(latestSeats);
  showOverdueSeats(latestSeats);
}, showLoadError);

// A seat can become overdue just because time passes, so check again every minute
setInterval(function () {
  showOverdueSeats(latestSeats);
}, 60 * 1000);

watchCollection("students", function (students) {
  latestStudents = students;
  showStudents(latestStudents, latestViolations);
}, showLoadError);

watchCollection("violations", function (violationRecords) {
  // Turn the records into a list, newest first
  latestViolations = Object.values(violationRecords);
  latestViolations.sort(function (a, b) {
    return b.time - a.time;
  });

  showViolations(latestViolations);
  showStudents(latestStudents, latestViolations);
}, showLoadError);

// ----- Reset: delete all library data after asking first -----

const resetButton = document.querySelector(".reset-button");

resetButton.addEventListener("click", async function () {
  const confirmed = confirm("Delete all seats, reading time, badges and violations of every student? Accounts are kept. This cannot be undone.");

  if (confirmed) {
    resetButton.disabled = true;
    try {
      await deleteAllLibraryData();
      alert("All library data has been deleted.");
    } catch (error) {
      alert("Could not delete the data: " + error.message);
    }
    resetButton.disabled = false;
  }
});
