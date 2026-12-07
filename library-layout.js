// The floor plan of each floor of the library.
//
// Each floor is a list of areas. An area is either:
// - a seating area: it has seats, numbered from firstSeat, shown in `columns` columns
// - a facility: a place without seats, such as the entrance or the stairs
//
// `place` is the name of the area's position in the floor plan grid (see style.css).
export const FLOOR_LAYOUTS = {
  1: [
    { name: "Window Seats", place: "window", firstSeat: 1, seatCount: 20, columns: 10 },
    { name: "Reading Tables", place: "tables", firstSeat: 21, seatCount: 40, columns: 8 },
    { name: "Computer Area", place: "corner", firstSeat: 61, seatCount: 20, columns: 5 },
    { name: "Sofa Corner", place: "side", firstSeat: 81, seatCount: 20, columns: 5 },
    { name: "Stairs & Elevator", place: "stairs", icon: "🛗" },
    { name: "Service Desk", place: "desk", icon: "💁" },
    { name: "Entrance", place: "entrance", icon: "🚪" },
    { name: "New Books", place: "shelves", icon: "📚" }
  ],
  2: [
    { name: "Window Seats", place: "window", firstSeat: 1, seatCount: 20, columns: 10 },
    { name: "Quiet Study", place: "tables", firstSeat: 21, seatCount: 50, columns: 10 },
    { name: "Group Tables", place: "corner", firstSeat: 71, seatCount: 20, columns: 5 },
    { name: "Discussion Room", place: "side", firstSeat: 91, seatCount: 10, columns: 5 },
    { name: "Stairs & Elevator", place: "stairs", icon: "🛗" },
    { name: "Restrooms", place: "desk", icon: "🚻" },
    { name: "Bookshelves", place: "entrance", icon: "📚" },
    { name: "Printers", place: "shelves", icon: "🖨️" }
  ],
  3: [
    { name: "Window Seats", place: "window", firstSeat: 1, seatCount: 30, columns: 10 },
    { name: "Silent Study Carrels", place: "tables", firstSeat: 31, seatCount: 40, columns: 8 },
    { name: "Reading Tables", place: "corner", firstSeat: 71, seatCount: 15, columns: 5 },
    { name: "Periodicals Corner", place: "side", firstSeat: 86, seatCount: 15, columns: 5 },
    { name: "Stairs & Elevator", place: "stairs", icon: "🛗" },
    { name: "Restrooms", place: "desk", icon: "🚻" },
    { name: "Bookshelves", place: "entrance", icon: "📚" },
    { name: "Periodicals Shelves", place: "shelves", icon: "📰" }
  ]
};
