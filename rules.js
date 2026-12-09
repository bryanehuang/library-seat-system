// Library rules shared by several pages.
//
// Every function here only calculates an answer from the data it is given.
// None of them read or save data, so they are easy to test (see tests/rules-test.js).

// The library has 3 floors with 100 seats on each floor
export const FLOOR_COUNT = 3;
export const SEATS_PER_FLOOR = 100;

// Rule: a break may last at most 30 minutes
export const BREAK_TIME_LIMIT = 30 * 60 * 1000;

// Rule: one visit (from check-in to a break or check-out) may last at most 8 hours
export const SESSION_TIME_LIMIT = 8 * 60 * 60 * 1000;

// Rule: 3 violations within 30 days lead to a 7-day suspension
export const VIOLATION_LIMIT = 3;
export const VIOLATION_PERIOD = 30 * 24 * 60 * 60 * 1000;
export const SUSPENSION_TIME = 7 * 24 * 60 * 60 * 1000;

// Badges and the total reading hours needed to earn each one
export const BADGES = [
  { name: "Bronze Reader", icon: "🥉", hours: 10 },
  { name: "Silver Reader", icon: "🥈", hours: 50 },
  { name: "Gold Reader", icon: "🥇", hours: 100 }
];

// Which seat state each button leads to
const ACTION_TO_STATE = {
  "check-in": "occupied",
  "break": "break",
  "check-out": "available"
};

// Which buttons the student using a seat can press in each seat state
const ALLOWED_ACTIONS = {
  "occupied": ["break", "check-out"],
  "break": ["check-in", "check-out"]
};

// ----- Seats -----

// Build a seat ID from a floor and a seat number, e.g. (1, 7) -> "F1-007"
export function makeSeatId(floorNumber, seatNumber) {
  return "F" + floorNumber + "-" + String(seatNumber).padStart(3, "0");
}

// Is this a real seat of the library? e.g. "F1-007" yes, "F9-999" no
export function isValidSeatId(seatId) {
  const match = /^F(\d)-(\d{3})$/.exec(seatId || "");
  if (match === null) {
    return false;
  }

  const floor = Number(match[1]);
  const number = Number(match[2]);
  return floor >= 1 && floor <= FLOOR_COUNT && number >= 1 && number <= SEATS_PER_FLOOR;
}

// The state of a seat: a seat without a record is available
export function seatStateOf(seat) {
  return seat ? seat.state : "available";
}

// ----- Time -----

// Turn a time (in milliseconds) into a readable date, e.g. "12/7/2026, 3:45:12 PM"
export function formatDate(time) {
  return new Date(time).toLocaleString("en-US");
}

// Turn milliseconds into a text like "1 h 02 min 05 s"
export function formatDuration(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return hours + " h " + String(minutes).padStart(2, "0") + " min " + String(seconds).padStart(2, "0") + " s";
}

// ----- Badges -----

// Has a student with this much reading time (in milliseconds) earned this badge?
export function hasEarnedBadge(badge, totalReadingTime) {
  // 1 hour = 60 × 60 × 1000 milliseconds
  const hoursRead = totalReadingTime / (60 * 60 * 1000);
  return hoursRead >= badge.hours;
}

// ----- Violations -----

// If a student with these violations is suspended at time `now`,
// return when the suspension ends; otherwise return null
export function getSuspensionEnd(violations, now) {
  // Keep only the violations from the last 30 days
  const recentTimes = [];
  for (const violation of violations) {
    if (now - violation.time <= VIOLATION_PERIOD) {
      recentTimes.push(violation.time);
    }
  }

  // Not enough recent violations: no suspension
  if (recentTimes.length < VIOLATION_LIMIT) {
    return null;
  }

  // The suspension lasts 7 days from the latest violation
  const suspensionEnd = Math.max(...recentTimes) + SUSPENSION_TIME;

  // The suspension is already over
  if (now >= suspensionEnd) {
    return null;
  }

  return suspensionEnd;
}

// Has a seat been used for too long? Gives back the violation it has broken
// ("Forgot to check out" or "Break timeout"), or null if it is still fine.
// Admins can release a seat only after it has broken a rule.
export function getOverdueViolation(seat, now) {
  const timeSpent = now - seat.startTime;

  if (seat.state === "occupied" && timeSpent > SESSION_TIME_LIMIT) {
    return "Forgot to check out";
  }

  if (seat.state === "break" && timeSpent > BREAK_TIME_LIMIT) {
    return "Break timeout";
  }

  return null;
}

// ----- Check-in page -----

// Which buttons a student can press on a seat, and why the others are off.
//   seat:          the seat's record ({ state, holderUid, ... }), or null if it is available
//   myUid:         the student's account ID
//   myActiveSeat:  the seat the student is using right now, or null
//   suspensionEnd: from getSuspensionEnd (null if not suspended)
// Gives back { actions: [...], reason }, where reason is null,
// "in-use" (someone else's seat), "other-seat" (student is using another seat)
// or "suspended".
export function getSeatActions(seatId, seat, myUid, myActiveSeat, suspensionEnd) {
  // Rule: nobody can use a seat that another student is using
  if (seat !== null && seat.holderUid !== myUid) {
    return { actions: [], reason: "in-use" };
  }

  // Rule: one student can use only one seat at a time
  if (myActiveSeat !== null && myActiveSeat !== seatId) {
    return { actions: [], reason: "other-seat" };
  }

  if (seat === null) {
    // Rule: a suspended student cannot start a new visit
    if (suspensionEnd !== null) {
      return { actions: [], reason: "suspended" };
    }
    return { actions: ["check-in"], reason: null };
  }

  // The student's own seat: only the actions that make sense for its state.
  // (A suspended student can still return from a break and check out.)
  return { actions: ALLOWED_ACTIONS[seat.state], reason: null };
}

// What happens when a student presses a button on their seat.
//   mySeat: the seat's record before the button ({ state, startTime }), or null
//   now:    the time of the button press
// Gives back { newState, addedReadingTime, violations: [types] }.
export function getActionResult(action, mySeat, now) {
  const result = {
    newState: ACTION_TO_STATE[action],
    addedReadingTime: 0,
    violations: []
  };

  if (mySeat === null) {
    return result;
  }

  const timeSpent = now - mySeat.startTime;

  // Leaving after reading (break or check-out): count the reading time
  if (mySeat.state === "occupied") {
    // Forgot to check out: the visit lasted longer than allowed
    if (timeSpent > SESSION_TIME_LIMIT) {
      result.violations.push("Forgot to check out");
    }

    // Count at most 8 hours, so a forgotten check-out adds no extra reading time
    result.addedReadingTime = Math.min(timeSpent, SESSION_TIME_LIMIT);
  }

  // Back from a break, or check-out during a break: check how long the break was
  if (mySeat.state === "break" && timeSpent > BREAK_TIME_LIMIT) {
    result.violations.push("Break timeout");
  }

  return result;
}
