// Library rules shared by several pages.
// Load this file before the page's own script.

// The library has 3 floors with 100 seats on each floor
const FLOOR_COUNT = 3;
const SEATS_PER_FLOOR = 100;

// Build a seat ID from a floor and a seat number, e.g. (1, 7) -> "F1-007"
function makeSeatId(floorNumber, seatNumber) {
  return "F" + floorNumber + "-" + String(seatNumber).padStart(3, "0");
}

// Rule: a break may last at most 30 minutes
const BREAK_TIME_LIMIT = 30 * 60 * 1000;

// Rule: one visit (from check-in to a break or check-out) may last at most 8 hours
const SESSION_TIME_LIMIT = 8 * 60 * 60 * 1000;

// Rule: 3 violations within 30 days lead to a 7-day suspension
const VIOLATION_LIMIT = 3;
const VIOLATION_PERIOD = 30 * 24 * 60 * 60 * 1000;
const SUSPENSION_TIME = 7 * 24 * 60 * 60 * 1000;

// Turn a time (in milliseconds) into a readable date, e.g. "12/7/2026, 3:45:12 PM"
function formatDate(time) {
  return new Date(time).toLocaleString("en-US");
}

// If this device is suspended, return when the suspension ends; otherwise return null
function getSuspensionEnd() {
  const allViolations = JSON.parse(localStorage.getItem("violations")) || [];

  // Keep only the violations from the last 30 days
  const recentViolations = [];
  for (const violation of allViolations) {
    if (Date.now() - violation.time <= VIOLATION_PERIOD) {
      recentViolations.push(violation);
    }
  }

  // Not enough recent violations: no suspension
  if (recentViolations.length < VIOLATION_LIMIT) {
    return null;
  }

  // The suspension lasts 7 days from the latest violation
  const latestViolation = recentViolations[recentViolations.length - 1];
  const suspensionEnd = latestViolation.time + SUSPENSION_TIME;

  // The suspension is already over
  if (Date.now() >= suspensionEnd) {
    return null;
  }

  return suspensionEnd;
}

// Return the seat this device is using right now (reading or on a break), or null
function getActiveSeat() {
  const readingSession = JSON.parse(localStorage.getItem("readingSession"));
  if (readingSession !== null) {
    return readingSession.seatId;
  }

  const breakSession = JSON.parse(localStorage.getItem("breakSession"));
  if (breakSession !== null) {
    return breakSession.seatId;
  }

  return null;
}
