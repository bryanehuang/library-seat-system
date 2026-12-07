import { requireLogin } from "./account.js";
import { makeSeatId, SEATS_PER_FLOOR } from "./rules.js";

// Only admins can use this page
await requireLogin(["admin"]);

// The address of the live website.
// The QR codes must point here, not to a file on this computer,
// because a phone can only open pages on the internet.
const SITE_URL = "https://bryanehuang.github.io/library-seat-system/";

// Find the QR code grid and the floor title on the page
const qrGrid = document.querySelector(".qr-grid");
const qrFloorTitle = document.querySelector(".floor-title");

// Create one QR code card for every seat of one floor
function showQrCodes(floorNumber) {
  qrFloorTitle.textContent = "Floor " + floorNumber;

  // Remove the cards of the previous floor
  qrGrid.innerHTML = "";

  for (let number = 1; number <= SEATS_PER_FLOOR; number++) {
    const seatId = makeSeatId(floorNumber, number);
    const checkInUrl = SITE_URL + "check-in.html?seat=" + seatId;

    // Make the QR code with the qrcode-generator library
    // (0 = choose the size automatically, "M" = medium error correction)
    const code = qrcode(0, "M");
    code.addData(checkInUrl);
    code.make();

    // A card with the QR code picture and the seat ID under it
    const card = document.createElement("li");
    card.classList.add("qr-card");
    card.innerHTML = code.createSvgTag(3);

    const label = document.createElement("p");
    label.textContent = seatId;
    card.appendChild(label);

    qrGrid.appendChild(card);
  }
}

// Start by showing floor 1
showQrCodes(1);

// Find all floor buttons
const floorButtons = document.querySelectorAll(".floor-button");

// When a floor button is clicked, show that floor's QR codes
for (const button of floorButtons) {
  button.addEventListener("click", function () {
    // Turn off the highlight on every button
    for (const otherButton of floorButtons) {
      otherButton.classList.remove("floor-button-active");
    }

    // Highlight the button that was clicked
    button.classList.add("floor-button-active");

    showQrCodes(button.dataset.floor);
  });
}

// Open the browser's print window
const printButton = document.querySelector(".print-button");

printButton.addEventListener("click", function () {
  window.print();
});
