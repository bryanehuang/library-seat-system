import { auth, db, createUserWithEmailAndPassword, signInWithEmailAndPassword, doc, setDoc, serverTimestamp } from "./firebase.js";
import { loadProfile, waitForUser } from "./account.js";
import {
  MIN_PASSWORD_LENGTH,
  normalizeStudentId,
  isValidStudentId,
  isReservedId,
  studentIdToEmail,
  homePageFor,
  getSafeNextPage,
  accountErrorMessage
} from "./account-rules.js";

const loginForm = document.querySelector(".login-form");
const registerForm = document.querySelector(".register-form");

// The page to go back to after logging in, e.g. a seat whose QR code was scanned
const params = new URLSearchParams(window.location.search);
const nextPage = getSafeNextPage(params.get("next"));

// After logging in: go back to the page the user wanted, or to their home page
async function goToStartPage(user) {
  const profile = await loadProfile(user);
  window.location.replace(nextPage || homePageFor(profile.role));
}

// Show an error message inside a form
function showError(form, message) {
  form.querySelector(".error-message").textContent = message;
}

// Turn a form's buttons off while waiting for Firebase, so they are not clicked twice
function setWaiting(form, waiting) {
  for (const button of form.querySelectorAll("button")) {
    button.disabled = waiting;
  }
}

// ----- Switch between the two forms -----

document.querySelector(".show-register").addEventListener("click", function () {
  loginForm.hidden = true;
  registerForm.hidden = false;
});

document.querySelector(".show-login").addEventListener("click", function () {
  registerForm.hidden = true;
  loginForm.hidden = false;
});

// ----- Log in -----

loginForm.addEventListener("submit", async function (event) {
  // Stop the browser from reloading the page, which is what a form does by default
  event.preventDefault();
  showError(loginForm, "");

  const studentId = normalizeStudentId(loginForm.studentId.value);
  const password = loginForm.password.value;

  setWaiting(loginForm, true);
  try {
    const result = await signInWithEmailAndPassword(auth, studentIdToEmail(studentId), password);
    await goToStartPage(result.user);
  } catch (error) {
    showError(loginForm, accountErrorMessage(error.code));
    setWaiting(loginForm, false);
  }
});

// ----- Register (students only) -----

registerForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  showError(registerForm, "");

  const studentId = normalizeStudentId(registerForm.studentId.value);
  const password = registerForm.password.value;
  const confirm = registerForm.confirm.value;

  // Check the form before asking Firebase
  if (!isValidStudentId(studentId)) {
    showError(registerForm, "A student ID has 3 to 20 letters or digits.");
    return;
  }
  if (isReservedId(studentId)) {
    showError(registerForm, "This ID cannot be used. Please use your student ID.");
    return;
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    showError(registerForm, "The password must have at least " + MIN_PASSWORD_LENGTH + " characters.");
    return;
  }
  if (password !== confirm) {
    showError(registerForm, "The two passwords are not the same.");
    return;
  }

  setWaiting(registerForm, true);
  try {
    // 1. Create the account (Firebase keeps the password safe; we never store it)
    const result = await createUserWithEmailAndPassword(auth, studentIdToEmail(studentId), password);

    // 2. Save the profile. New accounts are always students.
    await setDoc(doc(db, "users", result.user.uid), {
      studentId: studentId,
      role: "student",
      createdAt: serverTimestamp()
    });

    await goToStartPage(result.user);
  } catch (error) {
    showError(registerForm, accountErrorMessage(error.code));
    setWaiting(registerForm, false);
  }
});

// ----- Already logged in? Skip this page -----

const user = await waitForUser();
if (user !== null) {
  await goToStartPage(user);
}
