import { requireLogin } from "./account.js";
import { loadStudentRecord, loadMyViolations } from "./library-data.js";
import { formatDate, formatDuration, getSuspensionEnd, BADGES, hasEarnedBadge } from "./rules.js";

// Only students can use this page
const student = await requireLogin(["student"]);

// Load this student's data from the database.
// If it cannot be loaded, explain why and show empty data.
let record = { totalReadingTime: 0, activeSeatId: null };
let violations = [];
try {
  record = await loadStudentRecord(student.uid);
  violations = await loadMyViolations(student.uid);
} catch (error) {
  document.querySelector(".notice").textContent = "Could not load your data: " + error.message;
}

// Show the total reading time
const totalText = document.querySelector(".total-reading-time");
totalText.textContent = formatDuration(record.totalReadingTime);

// Show every badge on the page (the badges are defined in rules.js)
const badgeList = document.querySelector(".badge-list");

for (const badge of BADGES) {
  const item = document.createElement("li");

  // Has the student read enough hours for this badge?
  if (hasEarnedBadge(badge, record.totalReadingTime)) {
    item.textContent = badge.icon + " " + badge.name + " - Earned";
    item.classList.add("badge", "badge-earned");
  } else {
    item.textContent = badge.icon + " " + badge.name + " - Locked (needs " + badge.hours + " h)";
    item.classList.add("badge", "badge-locked");
  }

  badgeList.appendChild(item);
}

// Show how many violations there are
const violationCount = document.querySelector(".violation-count");
violationCount.textContent = violations.length;

// Show each violation: what happened, where, and when
const violationList = document.querySelector(".violation-list");

for (const violation of violations) {
  const item = document.createElement("li");
  item.textContent = violation.type + " at " + violation.seatId + " (" + formatDate(violation.time) + ")";
  violationList.appendChild(item);
}

// Show whether the student is suspended right now
const accountStatus = document.querySelector(".account-status");
const suspensionEnd = getSuspensionEnd(violations, Date.now());

if (suspensionEnd !== null) {
  accountStatus.textContent = "Suspended until " + formatDate(suspensionEnd);
} else {
  accountStatus.textContent = "Active";
}

// Show where the student is sitting right now
const currentSeat = document.querySelector(".current-seat");
if (record.activeSeatId !== null) {
  currentSeat.textContent = "";
  const link = document.createElement("a");
  link.href = "check-in.html?seat=" + record.activeSeatId;
  link.textContent = record.activeSeatId;
  currentSeat.appendChild(link);
}
