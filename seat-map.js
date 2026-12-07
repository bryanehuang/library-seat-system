// Load all saved seat states from the browser's localStorage
// Seats that are not listed here are available
const seatStates = JSON.parse(localStorage.getItem("seatStates")) || {};

// Find the floor plan and the floor title on the page
const floorPlan = document.querySelector(".floor-plan");
const floorTitle = document.querySelector(".floor-title");

// How each seat state is read out by screen readers
const seatStateNames = {
  "available": "available",
  "occupied": "occupied",
  "break": "on break"
};

// Make one seat: a link to its check-in page, colored by its state
function createSeat(floorNumber, seatNumber, states) {
  const seatId = makeSeatId(floorNumber, seatNumber);

  // Look up the seat's state; unlisted seats are available
  const state = states[seatId] || "available";

  const seat = document.createElement("li");
  seat.classList.add("seat", "seat-" + state);

  // Each seat links to its check-in page, like scanning its QR code.
  // The map shows only the number (e.g. "007"), because the floor is in the title.
  const link = document.createElement("a");
  link.href = "check-in.html?seat=" + seatId;
  link.textContent = String(seatNumber).padStart(3, "0");
  link.title = seatId;
  link.setAttribute("aria-label", "Seat " + seatId + ", " + seatStateNames[state]);
  seat.appendChild(link);

  return seat;
}

// Draw the floor plan of one floor.
// `states` tells which seats are taken, so the same drawing works with any data source.
function drawFloor(floorNumber, states) {
  floorTitle.textContent = "Floor " + floorNumber;

  // Remove the areas of the previous floor
  floorPlan.innerHTML = "";

  for (const area of FLOOR_LAYOUTS[floorNumber]) {
    // One box for each area, placed at its position in the floor plan
    const box = document.createElement("section");
    box.classList.add("map-area");
    box.style.gridArea = area.place;

    const title = document.createElement("h3");
    box.appendChild(title);

    if (area.seatCount === undefined) {
      // A facility: only a name, no seats
      box.classList.add("map-facility");
      title.textContent = area.icon + " " + area.name;
    } else {
      // A seating area: its name, the seat numbers, and the seats
      const lastSeat = area.firstSeat + area.seatCount - 1;
      title.textContent = area.name + " (" + area.firstSeat + "–" + lastSeat + ")";

      const seatList = document.createElement("ul");
      seatList.classList.add("area-seats");
      seatList.style.setProperty("--columns", area.columns);

      for (let number = area.firstSeat; number <= lastSeat; number++) {
        seatList.appendChild(createSeat(floorNumber, number, states));
      }

      box.appendChild(seatList);
    }

    floorPlan.appendChild(box);
  }
}

// Start by showing floor 1
drawFloor(1, seatStates);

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

    drawFloor(button.dataset.floor, seatStates);
  });
}
