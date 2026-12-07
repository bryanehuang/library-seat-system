// Account rules: plain functions with no Firebase calls, so they are easy to test.

// Firebase Authentication needs an email address, but students log in with a student ID.
// So each student ID is turned into a made-up email address in this domain.
// (".example" addresses can never belong to a real person.)
export const EMAIL_DOMAIN = "students.library.example";

// Firebase requires passwords with at least 6 characters
export const MIN_PASSWORD_LENGTH = 6;

// IDs that students cannot register with
const RESERVED_IDS = ["admin"];

// Clean up what the user typed: remove spaces at both ends and use small letters
export function normalizeStudentId(text) {
  return text.trim().toLowerCase();
}

// A student ID has 3 to 20 letters or digits, e.g. "410012345"
export function isValidStudentId(studentId) {
  return /^[a-z0-9]{3,20}$/.test(studentId);
}

export function isReservedId(studentId) {
  return RESERVED_IDS.includes(studentId);
}

// "410012345" -> "410012345@students.library.example"
export function studentIdToEmail(studentId) {
  return studentId + "@" + EMAIL_DOMAIN;
}

// "410012345@students.library.example" -> "410012345"
export function emailToStudentId(email) {
  return email.split("@")[0];
}

// The home page of each kind of user
export function homePageFor(role) {
  if (role === "admin") {
    return "admin.html";
  }
  return "student-home.html";
}

// After logging in, the user may be sent back to the page they wanted (e.g. a scanned seat).
// Only our own pages are allowed, so a bad link cannot send the user to another website.
export function getSafeNextPage(nextPage) {
  if (typeof nextPage === "string" && /^[a-z-]+\.html(\?[A-Za-z0-9=&-]*)?$/.test(nextPage)) {
    return nextPage;
  }
  return null;
}

// Turn a Firebase error code into a message the user can understand
export function accountErrorMessage(errorCode) {
  const messages = {
    "auth/invalid-credential": "Wrong student ID or password.",
    "auth/wrong-password": "Wrong student ID or password.",
    "auth/user-not-found": "Wrong student ID or password.",
    "auth/email-already-in-use": "This student ID is already registered. Please log in instead.",
    "auth/weak-password": "The password must have at least " + MIN_PASSWORD_LENGTH + " characters.",
    "auth/too-many-requests": "Too many tries. Please wait a few minutes and try again.",
    "auth/network-request-failed": "No internet connection. Please check your network."
  };
  return messages[errorCode] || "Something went wrong (" + errorCode + "). Please try again.";
}
