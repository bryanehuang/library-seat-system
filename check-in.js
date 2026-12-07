import { requireLogin } from "./account.js";
import { loadSeat, loadStudentRecord, loadMyViolations, doSeatAction } from "./library-data.js";
import { isValidSeatId, seatStateOf, getSeatActions, getSuspensionEnd, formatDate } from "./rules.js";

// Only students can check in
const student = await requireLogin(["student"]);

// Read the seat ID from the page address, e.g. check-in.html?seat=F1-001
const params = new URLSearchParams(window.location.search);
const seatId = params.get("seat");

// Find the parts of the page we change
const seatIdText = document.querySelector(".seat-id");
const seatStatusText = document.querySelector(".seat-status");
const noticeText = document.querySelector(".notice");
const actionButtons = document.querySelectorAll(".action-button");

// How each seat state is shown on the page
const stateLabels = {
  "available": "Available",
  "occupied": "Occupied",
  "break": "On break"
};

seatIdText.textContent = seatId || "Unknown";

// Turn every button off, e.g. while waiting for the database
function disableAllButtons() {
  for (const button of actionButtons) {
    button.disabled = true;
  }
}

// Explain why the buttons are off
function showReason(reason, activeSeatId, suspensionEnd) {
  noticeText.textContent = "";

  if (reason === "in-use") {
    noticeText.textContent = "Another student is using this seat. Please choose another seat.";
  }

  if (reason === "suspended") {
    noticeText.textContent = "You are suspended until " + formatDate(suspensionEnd) + " because of too many violations.";
  }

  if (reason === "other-seat") {
    noticeText.textContent = "You are already using seat " + activeSeatId + ". Please check out there first: ";

    const link = document.createElement("a");
    link.href = "check-in.html?seat=" + activeSeatId;
    link.textContent = "Go to seat " + activeSeatId;
    noticeText.appendChild(link);
  }
}

// Load the newest data from the database and update the whole page
async function showSeat() {
  disableAllButtons();

  const seat = await loadSeat(seatId);
  const record = await loadStudentRecord(student.uid);
  const suspensionEnd = getSuspensionEnd(await loadMyViolations(student.uid), Date.now());

  seatStatusText.textContent = stateLabels[seatStateOf(seat)];

  // Ask the rules which buttons can be used, and turn those on
  const allowed = getSeatActions(seatId, seat, student.uid, record.activeSeatId, suspensionEnd);
  for (const button of actionButtons) {
    button.disabled = !allowed.actions.includes(button.dataset.action);
  }

  showReason(allowed.reason, record.activeSeatId, suspensionEnd);
}

if (!isValidSeatId(seatId)) {
  // Without a real seat ID there is no seat to use
  seatStatusText.textContent = "Please scan the QR code on your seat.";
  disableAllButtons();
} else {
  try {
    await showSeat();
  } catch (error) {
    noticeText.textContent = "Could not load the seat: " + error.message;
  }

  // When a button is clicked: save the action in the database, then show the newest data
  for (const button of actionButtons) {
    button.addEventListener("click", async function () {
      disableAllButtons();

      try {
        await doSeatAction(student, seatId, button.dataset.action);
      } catch (error) {
        // For example, another student took the seat a moment earlier
        alert("Could not save: " + error.message);
      }

      try {
        await showSeat();
      } catch (error) {
        noticeText.textContent = "Could not load the seat: " + error.message;
      }
    });
  }
}
