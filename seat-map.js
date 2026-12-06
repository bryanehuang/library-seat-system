// Load all saved seat states from the browser's localStorage
// Seats that are not listed here are available
const seatStates = JSON.parse(localStorage.getItem("seatStates")) || {};

// Find the seat grid and the floor title on the page
const seatGrid = document.querySelector(".seat-grid");
const floorTitle = document.querySelector(".floor-title");

// Create all 100 seats of one floor
function showFloor(floorNumber) {
  // Update the title, e.g. "Floor 2"
  floorTitle.textContent = "Floor " + floorNumber;

  // Remove the seats of the previous floor
  seatGrid.innerHTML = "";

  for (let number = 1; number <= 100; number++) {
    const seatId = "F" + floorNumber + "-" + String(number).padStart(3, "0");

    const seat = document.createElement("li");
    // Look up the seat's state; unlisted seats are available
    const state = seatStates[seatId] || "available";
    seat.classList.add("seat", "seat-" + state);

    // Each seat links to its check-in page, like scanning its QR code
    const link = document.createElement("a");
    link.href = "check-in.html?seat=" + seatId;
    link.textContent = seatId;
    seat.appendChild(link);

    seatGrid.appendChild(seat);
  }
}

// Start by showing floor 1
showFloor(1);

// Find all floor buttons
const floorButtons = document.querySelectorAll(".floor-button");

// When a floor button is clicked, show that floor
for (const button of floorButtons) {
  button.addEventListener("click", function () {
    // Turn off the highlight on every button
    for (const otherButton of floorButtons) {
      otherButton.classList.remove("floor-button-active");
    }

    // Highlight the button that was clicked
    button.classList.add("floor-button-active");

    showFloor(button.dataset.floor);
  });
}
