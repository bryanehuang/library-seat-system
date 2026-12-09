// Tests for the library rules (rules.js) and the account rules (account-rules.js).
// Run from the project folder with:  node tests/rules-test.js

import * as rules from "../rules.js";
import * as accountRules from "../account-rules.js";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 7, 12, 0, 0);

let passed = 0;
let failed = 0;

// Compare what a rule gave back with what we expected
function check(name, actual, expected) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) {
    passed++;
    console.log("PASS " + name);
  } else {
    failed++;
    console.log("FAIL " + name + "\n     expected " + JSON.stringify(expected) + "\n     got      " + JSON.stringify(actual));
  }
}

// ----- Seat IDs -----
check("seat ID is padded", rules.makeSeatId(1, 7), "F1-007");
check("seat ID 100", rules.makeSeatId(3, 100), "F3-100");
check("valid seat", rules.isValidSeatId("F2-050"), true);
check("floor 4 does not exist", rules.isValidSeatId("F4-001"), false);
check("seat 0 does not exist", rules.isValidSeatId("F1-000"), false);
check("seat 101 does not exist", rules.isValidSeatId("F1-101"), false);
check("missing seat ID", rules.isValidSeatId(null), false);
check("wrong format", rules.isValidSeatId("F1-7"), false);
check("no record means available", rules.seatStateOf(null), "available");
check("state of a record", rules.seatStateOf({ state: "break" }), "break");

// ----- Time -----
check("duration format", rules.formatDuration(HOUR + 2 * MINUTE + 5000), "1 h 02 min 05 s");
check("zero duration", rules.formatDuration(0), "0 h 00 min 00 s");

// ----- Suspension -----
const violationsAt = (...times) => times.map((time) => ({ type: "Break timeout", time: time }));
check("no violations", rules.getSuspensionEnd([], NOW), null);
check("2 violations: not suspended", rules.getSuspensionEnd(violationsAt(NOW - DAY, NOW - HOUR), NOW), null);
check("3 recent violations: suspended 7 days from the latest",
  rules.getSuspensionEnd(violationsAt(NOW - 2 * DAY, NOW - DAY, NOW - HOUR), NOW), NOW - HOUR + 7 * DAY);
check("latest is found even if the list is not in order",
  rules.getSuspensionEnd(violationsAt(NOW - HOUR, NOW - 2 * DAY, NOW - DAY), NOW), NOW - HOUR + 7 * DAY);
check("old violations (over 30 days) do not count",
  rules.getSuspensionEnd(violationsAt(NOW - 40 * DAY, NOW - DAY, NOW - HOUR), NOW), null);
check("suspension is over after 7 days",
  rules.getSuspensionEnd(violationsAt(NOW - 10 * DAY, NOW - 9 * DAY, NOW - 8 * DAY), NOW), null);

// ----- Which buttons can be pressed -----
const ME = "uid-me";
const mine = (state) => ({ state: state, holderUid: ME, holderStudentId: "410012345", startTime: NOW });
const someoneElses = { state: "occupied", holderUid: "uid-other", holderStudentId: "410099999", startTime: NOW };

check("free seat: check in", rules.getSeatActions("F1-001", null, ME, null, null), { actions: ["check-in"], reason: null });
check("my seat, reading: break or check out",
  rules.getSeatActions("F1-001", mine("occupied"), ME, "F1-001", null), { actions: ["break", "check-out"], reason: null });
check("my seat, on break: come back or check out",
  rules.getSeatActions("F1-001", mine("break"), ME, "F1-001", null), { actions: ["check-in", "check-out"], reason: null });
check("someone else's seat: nothing",
  rules.getSeatActions("F1-001", someoneElses, ME, null, null), { actions: [], reason: "in-use" });
check("already using another seat: nothing",
  rules.getSeatActions("F1-002", null, ME, "F1-001", null), { actions: [], reason: "other-seat" });
check("suspended: cannot start a new visit",
  rules.getSeatActions("F1-001", null, ME, null, NOW + DAY), { actions: [], reason: "suspended" });
check("suspended: can still come back from a break and check out",
  rules.getSeatActions("F1-001", mine("break"), ME, "F1-001", NOW + DAY), { actions: ["check-in", "check-out"], reason: null });

// ----- What a button press does -----
const myRecord = (state, minutesAgo) => ({ state: state, startTime: NOW - minutesAgo * MINUTE });

check("check in on a free seat",
  rules.getActionResult("check-in", null, NOW), { newState: "occupied", addedReadingTime: 0, violations: [] });
check("check out after 2 hours of reading",
  rules.getActionResult("check-out", myRecord("occupied", 120), NOW), { newState: "available", addedReadingTime: 2 * HOUR, violations: [] });
check("break after 1 hour of reading",
  rules.getActionResult("break", myRecord("occupied", 60), NOW), { newState: "break", addedReadingTime: HOUR, violations: [] });
check("back from a 20-minute break: no violation",
  rules.getActionResult("check-in", myRecord("break", 20), NOW), { newState: "occupied", addedReadingTime: 0, violations: [] });
check("back from a 45-minute break: break timeout",
  rules.getActionResult("check-in", myRecord("break", 45), NOW), { newState: "occupied", addedReadingTime: 0, violations: ["Break timeout"] });
check("check out during a 45-minute break: break timeout, no reading time",
  rules.getActionResult("check-out", myRecord("break", 45), NOW), { newState: "available", addedReadingTime: 0, violations: ["Break timeout"] });
check("check out after 10 hours: forgot to check out, only 8 hours count",
  rules.getActionResult("check-out", myRecord("occupied", 600), NOW), { newState: "available", addedReadingTime: 8 * HOUR, violations: ["Forgot to check out"] });
check("exactly 30 minutes of break is still allowed",
  rules.getActionResult("check-in", myRecord("break", 30), NOW).violations, []);

// ----- Overdue seats (the admin can release them) -----
check("reading for 2 hours: not overdue", rules.getOverdueViolation(myRecord("occupied", 120), NOW), null);
check("reading for exactly 8 hours: not overdue yet", rules.getOverdueViolation(myRecord("occupied", 480), NOW), null);
check("reading for 9 hours: forgot to check out", rules.getOverdueViolation(myRecord("occupied", 540), NOW), "Forgot to check out");
check("on a 20-minute break: not overdue", rules.getOverdueViolation(myRecord("break", 20), NOW), null);
check("on a 31-minute break: break timeout", rules.getOverdueViolation(myRecord("break", 31), NOW), "Break timeout");

// ----- Badges -----
const [bronze, silver, gold] = rules.BADGES;
check("badges: bronze, silver, gold", rules.BADGES.map(function (badge) { return badge.hours; }), [10, 50, 100]);
check("no reading time: no badge", rules.hasEarnedBadge(bronze, 0), false);
check("9 h 59 min: no bronze yet", rules.hasEarnedBadge(bronze, 9 * HOUR + 59 * MINUTE), false);
check("exactly 10 h: bronze earned", rules.hasEarnedBadge(bronze, 10 * HOUR), true);
check("60 h: silver earned", rules.hasEarnedBadge(silver, 60 * HOUR), true);
check("60 h: no gold yet", rules.hasEarnedBadge(gold, 60 * HOUR), false);
check("exactly 100 h: gold earned", rules.hasEarnedBadge(gold, 100 * HOUR), true);

// ----- Accounts -----
check("student ID is trimmed and lowercased", accountRules.normalizeStudentId("  S410012345 "), "s410012345");
check("valid student ID", accountRules.isValidStudentId("410012345"), true);
check("student ID too short", accountRules.isValidStudentId("41"), false);
check("student ID with @", accountRules.isValidStudentId("a@b"), false);
check("admin is reserved", accountRules.isReservedId("admin"), true);
check("student ID to email", accountRules.studentIdToEmail("410012345"), "410012345@students.library.example");
check("email to student ID", accountRules.emailToStudentId("410012345@students.library.example"), "410012345");
check("admin home page", accountRules.homePageFor("admin"), "admin.html");
check("student home page", accountRules.homePageFor("student"), "student-home.html");
check("after login: back to the scanned seat", accountRules.getSafeNextPage("check-in.html?seat=F1-001"), "check-in.html?seat=F1-001");
check("after login: other websites are blocked", accountRules.getSafeNextPage("https://evil.example/x.html"), null);
check("after login: javascript is blocked", accountRules.getSafeNextPage("javascript:alert(1)"), null);

console.log("\n" + passed + " passed, " + failed + " failed");
if (failed > 0) {
  process.exitCode = 1;
}
