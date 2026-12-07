// Read the seat ID from the page address, e.g. check-in.html?seat=F1-001
const params = new URLSearchParams(window.location.search);
const seatId = params.get("seat");

// Load all saved seat states from the browser's localStorage
const seatStates = JSON.parse(localStorage.getItem("seatStates")) || {};

// Rule: a break may last at most 30 minutes
const BREAK_TIME_LIMIT = 30 * 60 * 1000;

// Rule: one visit (from check-in to a break or check-out) may last at most 8 hours
const SESSION_TIME_LIMIT = 8 * 60 * 60 * 1000;

// Show the seat ID on the page
const seatIdText = document.querySelector(".seat-id");
seatIdText.textContent = seatId || "Unknown";

// Find the status text on the page
const seatStatusText = document.querySelector(".seat-status");

// Which seat state each button leads to
const actionToState = {
  "check-in": "occupied",
  "break": "break",
  "check-out": "available"
};

// How each seat state is shown on the page
const stateLabels = {
  "available": "Available",
  "occupied": "Occupied",
  "break": "On break"
};

// Show the saved state of this seat (unlisted seats are available)
const currentState = seatStates[seatId] || "available";
seatStatusText.textContent = stateLabels[currentState];

// Find all action buttons
const actionButtons = document.querySelectorAll(".action-button");

// Which buttons can be used in each seat state
const allowedActions = {
  "available": ["check-in"],
  "occupied": ["break", "check-out"],
  "break": ["check-in", "check-out"]
};

// Turn each button on or off, depending on the seat state
function updateButtons(state) {
  for (const button of actionButtons) {
    if (allowedActions[state].includes(button.dataset.action)) {
      button.disabled = false;
    } else {
      button.disabled = true;
    }
  }
}

// Record a rule violation in localStorage
function addViolation(type) {
  const violations = JSON.parse(localStorage.getItem("violations")) || [];
  violations.push({ type: type, seatId: seatId, time: Date.now() });
  localStorage.setItem("violations", JSON.stringify(violations));
}

// Without a seat ID there is no seat to use, so turn off all buttons
if (seatId === null) {
  seatStatusText.textContent = "Please scan the QR code on your seat.";

  for (const button of actionButtons) {
    button.disabled = true;
  }
} else {
  updateButtons(currentState);
}

// When an action button is clicked, update the seat status
for (const button of actionButtons) {
  button.addEventListener("click", function () {
    const newState = actionToState[button.dataset.action];
    seatStatusText.textContent = stateLabels[newState];

    // Save the new state of this seat
    seatStates[seatId] = newState;
    localStorage.setItem("seatStates", JSON.stringify(seatStates));

    updateButtons(newState);

    // Reading time: remember when and where the student checked in
    if (button.dataset.action === "check-in") {
      const session = { seatId: seatId, startTime: Date.now() };
      localStorage.setItem("readingSession", JSON.stringify(session));
    }

    // Reading time: on a break or check-out, add the time since check-in to the total
    if (button.dataset.action === "break" || button.dataset.action === "check-out") {
      const session = JSON.parse(localStorage.getItem("readingSession"));

      // Only count it if this device checked in to this same seat
      if (session !== null && session.seatId === seatId) {
        const sessionTime = Date.now() - session.startTime;

        // Forgot to check out: the visit lasted longer than allowed
        if (sessionTime > SESSION_TIME_LIMIT) {
          addViolation("Forgot to check out");
        }

        // Count at most 8 hours, so a forgotten check-out adds no extra reading time
        const countedTime = Math.min(sessionTime, SESSION_TIME_LIMIT);
        const totalReadingTime = JSON.parse(localStorage.getItem("totalReadingTime")) || 0;

        localStorage.setItem("totalReadingTime", JSON.stringify(totalReadingTime + countedTime));
        localStorage.removeItem("readingSession");
      }
    }

    // Break timeout: when the student comes back or leaves, check how long the break was
    if (button.dataset.action === "check-in" || button.dataset.action === "check-out") {
      const breakSession = JSON.parse(localStorage.getItem("breakSession"));

      if (breakSession !== null && breakSession.seatId === seatId) {
        const breakTime = Date.now() - breakSession.startTime;

        if (breakTime > BREAK_TIME_LIMIT) {
          addViolation("Break timeout");
        }

        localStorage.removeItem("breakSession");
      }
    }

    // Break timeout: remember when and where the student started the break
    if (button.dataset.action === "break") {
      const breakSession = { seatId: seatId, startTime: Date.now() };
      localStorage.setItem("breakSession", JSON.stringify(breakSession));
    }
  });
}
