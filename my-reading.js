// Turn milliseconds into a text like "1 h 02 min 05 s"
function formatDuration(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return hours + " h " + String(minutes).padStart(2, "0") + " min " + String(seconds).padStart(2, "0") + " s";
}

// Load the total reading time (in milliseconds) from localStorage
const totalReadingTime = JSON.parse(localStorage.getItem("totalReadingTime")) || 0;

// Show it on the page
const totalText = document.querySelector(".total-reading-time");
totalText.textContent = formatDuration(totalReadingTime);

// Badges and the total reading hours needed to earn each one
const badges = [
  { name: "Bronze Reader", icon: "🥉", hours: 10 },
  { name: "Silver Reader", icon: "🥈", hours: 50 },
  { name: "Gold Reader", icon: "🥇", hours: 100 }
];

// Total reading time in hours (1 hour = 60 × 60 × 1000 milliseconds)
const hoursRead = totalReadingTime / (60 * 60 * 1000);

// Show every badge on the page
const badgeList = document.querySelector(".badge-list");

for (const badge of badges) {
  const item = document.createElement("li");

  // Has the student read enough hours for this badge?
  if (hoursRead >= badge.hours) {
    item.textContent = badge.icon + " " + badge.name + " - Earned";
    item.classList.add("badge", "badge-earned");
  } else {
    item.textContent = badge.icon + " " + badge.name + " - Locked (needs " + badge.hours + " h)";
    item.classList.add("badge", "badge-locked");
  }

  badgeList.appendChild(item);
}

// Load the violation records from localStorage
const violations = JSON.parse(localStorage.getItem("violations")) || [];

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
const suspensionEnd = getSuspensionEnd();

if (suspensionEnd !== null) {
  accountStatus.textContent = "Suspended until " + formatDate(suspensionEnd);
} else {
  accountStatus.textContent = "Active";
}
