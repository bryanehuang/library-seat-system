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
