// Reading and saving the library's data in the Firestore database.
//
// The database has three collections:
//   seats/{seatId}      the seats in use: { state, holderUid, holderStudentId, startTime }
//                       (a seat without a document is available)
//   students/{uid}      each student's record: { studentId, totalReadingTime, activeSeatId }
//   violations/{id}     every violation: { uid, studentId, type, seatId, time }
// All times are in milliseconds, like Date.now().
//
// The rules themselves (which buttons are allowed, how long is too long) are in rules.js.

import {
  db, doc, getDoc, getDocs, deleteDoc, collection, query, where, onSnapshot, runTransaction
} from "./firebase.js";
import { getSeatActions, getActionResult, getSuspensionEnd, getOverdueViolation } from "./rules.js";

// A student who has never checked in has no record yet
const EMPTY_STUDENT_RECORD = { totalReadingTime: 0, activeSeatId: null };

// ----- Reading -----

// The record of one seat, or null if the seat is available
export async function loadSeat(seatId) {
  const snapshot = await getDoc(doc(db, "seats", seatId));
  return snapshot.exists() ? snapshot.data() : null;
}

// A student's reading time and current seat
export async function loadStudentRecord(uid) {
  const snapshot = await getDoc(doc(db, "students", uid));
  return snapshot.exists() ? snapshot.data() : EMPTY_STUDENT_RECORD;
}

// A student's violations, oldest first
export async function loadMyViolations(uid) {
  const myViolations = query(collection(db, "violations"), where("uid", "==", uid));
  const snapshot = await getDocs(myViolations);

  const violations = [];
  snapshot.forEach(function (violationDoc) {
    violations.push(violationDoc.data());
  });

  // Sorted here instead of in the database, so no extra database index is needed
  violations.sort(function (a, b) {
    return a.time - b.time;
  });
  return violations;
}

// Watch a whole collection: `onChange` is called now, and again every time
// anything in it changes, with an object like { "F1-007": {...}, "F2-010": {...} }.
// This is what makes the seat map and the admin page update by themselves.
// If the data cannot be loaded (for example, the security rules say no),
// `onError` is called with the error instead.
export function watchCollection(collectionName, onChange, onError) {
  return onSnapshot(collection(db, collectionName), function (snapshot) {
    const records = {};
    snapshot.forEach(function (recordDoc) {
      records[recordDoc.id] = recordDoc.data();
    });
    onChange(records);
  }, onError);
}

// ----- Saving -----

// Check in, take a break, or check out.
// `student` is { uid, studentId } from requireLogin.
//
// Everything happens inside a transaction: Firestore reads the seat and the
// student's record, we check the rules, and the changes are saved all together.
// If another phone changes the same seat at the same moment, Firestore starts
// the transaction again with the new data, so two students can never get the same seat.
export async function doSeatAction(student, seatId, action) {
  // Suspension depends on past violations, which do not change during the transaction
  const suspensionEnd = getSuspensionEnd(await loadMyViolations(student.uid), Date.now());

  await runTransaction(db, async function (transaction) {
    const seatRef = doc(db, "seats", seatId);
    const studentRef = doc(db, "students", student.uid);

    const seatSnapshot = await transaction.get(seatRef);
    const studentSnapshot = await transaction.get(studentRef);
    const seat = seatSnapshot.exists() ? seatSnapshot.data() : null;
    const record = studentSnapshot.exists() ? studentSnapshot.data() : EMPTY_STUDENT_RECORD;

    // Check the rules again with the newest data
    const allowed = getSeatActions(seatId, seat, student.uid, record.activeSeatId, suspensionEnd);
    if (!allowed.actions.includes(action)) {
      throw new Error("This action is not allowed any more. The page will be updated.");
    }

    const now = Date.now();
    const result = getActionResult(action, seat, now);

    // 1. The seat: delete it when it becomes available, otherwise save its new state
    if (result.newState === "available") {
      transaction.delete(seatRef);
    } else {
      transaction.set(seatRef, {
        state: result.newState,
        holderUid: student.uid,
        holderStudentId: student.studentId,
        startTime: now
      });
    }

    // 2. The student's record: reading time and current seat
    transaction.set(studentRef, {
      studentId: student.studentId,
      totalReadingTime: record.totalReadingTime + result.addedReadingTime,
      activeSeatId: result.newState === "available" ? null : seatId
    });

    // 3. A new violation record for each rule that was broken
    for (const type of result.violations) {
      transaction.set(doc(collection(db, "violations")), {
        uid: student.uid,
        studentId: student.studentId,
        type: type,
        seatId: seatId,
        time: now
      });
    }
  });
}

// Admin only: free a seat whose student forgot to check out or did not come back
// from a break. It works like that student pressing "Check out" now: the violation
// is recorded, at most 8 hours of reading time are counted, and the seat becomes available.
// A seat that has not broken a rule yet cannot be released.
export async function releaseOverdueSeat(seatId) {
  await runTransaction(db, async function (transaction) {
    const seatRef = doc(db, "seats", seatId);
    const seatSnapshot = await transaction.get(seatRef);
    if (!seatSnapshot.exists()) {
      throw new Error("Seat " + seatId + " is already available.");
    }

    const seat = seatSnapshot.data();
    const now = Date.now();
    if (getOverdueViolation(seat, now) === null) {
      throw new Error("Seat " + seatId + " is not overdue yet.");
    }

    const studentRef = doc(db, "students", seat.holderUid);
    const studentSnapshot = await transaction.get(studentRef);
    const record = studentSnapshot.exists() ? studentSnapshot.data() : EMPTY_STUDENT_RECORD;

    const result = getActionResult("check-out", seat, now);

    transaction.delete(seatRef);

    transaction.set(studentRef, {
      studentId: seat.holderStudentId,
      totalReadingTime: record.totalReadingTime + result.addedReadingTime,
      activeSeatId: null
    });

    for (const type of result.violations) {
      transaction.set(doc(collection(db, "violations")), {
        uid: seat.holderUid,
        studentId: seat.holderStudentId,
        type: type,
        seatId: seatId,
        time: now
      });
    }
  });
}

// Admin only: delete every seat record, student record and violation.
// User accounts are kept.
export async function deleteAllLibraryData() {
  for (const collectionName of ["seats", "students", "violations"]) {
    const snapshot = await getDocs(collection(db, collectionName));

    const deletions = [];
    snapshot.forEach(function (recordDoc) {
      deletions.push(deleteDoc(recordDoc.ref));
    });
    await Promise.all(deletions);
  }
}
