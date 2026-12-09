// Login checks shared by every page that needs a logged-in user.

import { auth, db, onAuthStateChanged, signOut, doc, getDoc, setDoc, serverTimestamp } from "./firebase.js";
import { emailToStudentId, homePageFor } from "./account-rules.js";

// The name of this page with its address options, e.g. "check-in.html?seat=F1-001"
function currentPage() {
  const pageName = window.location.pathname.split("/").pop() || "index.html";
  return pageName + window.location.search;
}

// Read the user's profile (student ID and role) from the database.
// If it is missing, create a student profile for them.
export async function loadProfile(user) {
  const profileRef = doc(db, "users", user.uid);
  const snapshot = await getDoc(profileRef);

  if (snapshot.exists()) {
    return snapshot.data();
  }

  const profile = { studentId: emailToStudentId(user.email), role: "student", createdAt: serverTimestamp() };
  await setDoc(profileRef, profile);
  return profile;
}

// Wait until Firebase knows who is logged in (it is "null" when nobody is)
export function waitForUser() {
  return new Promise(function (resolve) {
    const stopListening = onAuthStateChanged(auth, function (user) {
      stopListening();
      resolve(user);
    });
  });
}

// Log out, then go to the login page
export async function logOut() {
  await signOut(auth);
  window.location.href = "login.html";
}

// Show "Logged in as ... | Home | Log out" at the top of the page
function showUserBar(profile, user) {
  const bar = document.createElement("div");
  bar.classList.add("user-bar");

  const who = document.createElement("span");
  const roleName = profile.role === "admin" ? "Admin" : "Student";
  // Admin profiles are made by hand and may have no student ID, so show their email instead
  const name = profile.studentId || user.email;
  who.textContent = "Logged in as " + name + " (" + roleName + ")";
  bar.appendChild(who);

  const homeLink = document.createElement("a");
  homeLink.href = homePageFor(profile.role);
  homeLink.textContent = "Home";
  bar.appendChild(homeLink);

  const logOutButton = document.createElement("button");
  logOutButton.type = "button";
  logOutButton.classList.add("link-button");
  logOutButton.textContent = "Log out";
  logOutButton.addEventListener("click", logOut);
  bar.appendChild(logOutButton);

  document.body.prepend(bar);
}

// Use at the top of every protected page, e.g. requireLogin(["student"]).
// - Nobody logged in: go to the login page, and come back here afterwards.
// - Wrong kind of user (e.g. a student on an admin page): go to their own home page.
// - Otherwise: show the page and give back { uid, studentId, role }.
// When the browser is sent to another page, this never gives anything back,
// so the rest of the page's code simply does not run.
export async function requireLogin(allowedRoles) {
  const user = await waitForUser();

  if (user === null) {
    window.location.replace("login.html?next=" + encodeURIComponent(currentPage()));
    return waitForever();
  }

  const profile = await loadProfile(user);

  if (!allowedRoles.includes(profile.role)) {
    window.location.replace(homePageFor(profile.role));
    return waitForever();
  }

  showUserBar(profile, user);
  document.body.classList.remove("auth-pending");
  return { uid: user.uid, studentId: profile.studentId, role: profile.role };
}

// A promise that never finishes: used while the browser goes to another page
function waitForever() {
  return new Promise(function () {});
}
