# Design Notes

This document explains how the Library Seat Management System is built:
its pages, the seat states, the data it saves, its rules, and how it was tested.

## 1. Architecture

The system has no server. Every page is a static HTML file with its own
JavaScript file. Shared rules live in `rules.js`, shared styles in `style.css`,
and all data is saved in the browser's `localStorage`.

```mermaid
flowchart LR
  subgraph Browser
    Pages["HTML pages<br/>(structure)"]
    CSS["style.css<br/>(appearance)"]
    JS["Page scripts<br/>(behavior)"]
    Rules["rules.js<br/>(shared rules)"]
    Storage[("localStorage<br/>(saved data)")]
  end
  Pages --> CSS
  Pages --> JS
  JS --> Rules
  JS <--> Storage
  Rules --> Storage
  GitHub["GitHub Pages<br/>(hosting)"] --> Pages
```

| File | Role |
|------|------|
| `index.html` | Home page |
| `seat-map.html` + `seat-map.js` | Seat map: draws the floor plan with floor switching |
| `library-layout.js` | Floor plan data: the areas of each floor and which seats are in each area |
| `check-in.html` + `check-in.js` | Check in, take a break, check out |
| `my-reading.html` + `my-reading.js` | Reading time, badges, violations, account status |
| `admin.html` + `admin.js` | Seat usage, violation records, reset |
| `qr-codes.html` + `qr-codes.js` | Printable QR codes for every seat |
| `rules.js` | Rule values and helper functions shared by the pages |
| `style.css` | Styles for every page |

## 2. Sitemap

```mermaid
flowchart TD
  Home["Home<br/>index.html"]
  Map["Seat Map<br/>seat-map.html"]
  Check["Check-in<br/>check-in.html?seat=F1-001"]
  Reading["My Reading<br/>my-reading.html"]
  Admin["Admin Dashboard<br/>admin.html"]
  QR["Seat QR Codes<br/>qr-codes.html"]
  Phone(["Phone scans a seat's QR code"])

  Home --> Map
  Home --> Reading
  Home --> Admin
  Map -- "click a seat" --> Check
  Check -- "Back to Seat Map" --> Map
  Check -- "already using another seat" --> Check
  Admin --> QR
  QR -. "printed and stuck on seats" .-> Phone
  Phone --> Check
  Map --> Home
  Reading --> Home
  Admin --> Home
  QR --> Admin
```

## 3. Seat States

Each seat is always in one of three states. Each state allows only some
actions (see `allowedActions` in `check-in.js`). This design is a
**state machine**.

```mermaid
stateDiagram-v2
  state "Available" as Available
  state "Occupied" as Occupied
  state "On break" as OnBreak

  [*] --> Available
  Available --> Occupied: Check in
  Occupied --> OnBreak: Take a break
  Occupied --> Available: Check out
  OnBreak --> Occupied: Check in (back from break)
  OnBreak --> Available: Check out
```

Two more rules can turn buttons off:

- **Suspension:** a suspended device cannot go from *Available* to *Occupied*.
  It can still return from a break and check out, so it can always free its seat.
- **One device, one seat:** if this device is already using another seat
  (reading or on a break), every button on this seat's page is turned off, and a
  link to the other seat is shown.

## 4. What Happens When a Button Is Clicked

The order matters: all data is saved first, and the buttons are updated last,
so the rules always see the newest data.

```mermaid
flowchart TD
  Click(["Button clicked"]) --> Save["Save and show the new seat state<br/>(seatStates)"]
  Save --> A{"Which button?"}
  A -- "Check in" --> StartRead["startReadingSession()"]
  A -- "Take a break" --> FinishRead1["finishReadingSession()<br/>may add 'Forgot to check out'"]
  A -- "Check out" --> FinishRead2["finishReadingSession()<br/>may add 'Forgot to check out'"]
  StartRead --> FinishBreak1["finishBreak()<br/>may add 'Break timeout'"]
  FinishRead1 --> StartBreak["startBreak()"]
  FinishRead2 --> FinishBreak2["finishBreak()<br/>may add 'Break timeout'"]
  FinishBreak1 --> Update["updateButtons()<br/>apply all rules"]
  StartBreak --> Update
  FinishBreak2 --> Update
```

## 5. Data Model (localStorage)

`localStorage` can only store text, so every value is saved with
`JSON.stringify` and read back with `JSON.parse`.

| Key | Format | Example | Written by | Read by |
|-----|--------|---------|------------|---------|
| `seatStates` | Object: seat ID → state | `{"F1-001":"occupied","F1-005":"break"}` | check-in | seat map, check-in, admin |
| `readingSession` | Object: seat and start time of the current visit | `{"seatId":"F1-001","startTime":1796523845123}` | check-in | check-in, rules.js |
| `breakSession` | Object: seat and start time of the current break | `{"seatId":"F1-001","startTime":1796524000000}` | check-in | check-in, rules.js |
| `totalReadingTime` | Number of milliseconds | `36000000` (10 hours) | check-in | My Reading |
| `violations` | Array of records | `[{"type":"Break timeout","seatId":"F1-001","time":1796525845123}]` | check-in | My Reading, admin, rules.js |

Notes:

- A seat that is not in `seatStates` is available. Only used seats are saved.
- Times are milliseconds since 1 January 1970, from `Date.now()`.
- The admin **Reset all data** button removes every key with `localStorage.clear()`.

## 6. Rules

All rule values are defined in `rules.js`, so a rule can be changed in one place.
Values in this version:

| Rule | Constant | Value |
|------|----------|-------|
| Floors | `FLOOR_COUNT` | 3 |
| Seats per floor | `SEATS_PER_FLOOR` | 100 |
| Longest break | `BREAK_TIME_LIMIT` | 30 minutes |
| Longest visit | `SESSION_TIME_LIMIT` | 8 hours |
| Violations before suspension | `VIOLATION_LIMIT` | 3 |
| Period for counting violations | `VIOLATION_PERIOD` | 30 days |
| Suspension length | `SUSPENSION_TIME` | 7 days after the latest violation |

Badges (in `my-reading.js`): Bronze Reader 10 h, Silver Reader 50 h,
Gold Reader 100 h.

The suspension is worked out from the violation records every time it is
needed. No "suspended" flag is saved, so a suspension ends by itself.

## 7. Testing

**Simulated tests.** The check-in logic was tested in Node.js with a fake
browser (fake page elements, fake `localStorage`, and a clock that can be moved
forward). 44 test cases cover:

- The state machine: which buttons are on in each state, and the saved state
- Reading time: counting, not counting breaks, the 8-hour cap
- Break timeout: 29, 30 and 31 minutes (boundary cases), counted only once
- Forgot to check out: 3, 8 and 9 hours (boundary cases)
- Suspension: 3 recent violations, old violations ignored, suspension ending,
  suspended students on a break
- One device, one seat: blocked seats, the link to the active seat, freeing the seat

The same 44 tests passed before and after the check-in code was split into
smaller functions, which shows the change kept the behavior the same.

**Manual tests.** Each feature was also checked in a real browser. Long waits
(30 minutes, 8 hours, 10 hours) were tested by changing saved times and totals
in the browser console instead of waiting.

## 8. Limitations and Future Work

| Limitation | Why | Possible fix |
|------------|-----|--------------|
| Data stays on one device | `localStorage` belongs to one browser | A back-end server with a shared database |
| Violations are found only when a button is pressed | There is no server checking in the background | A server job that checks all seats at closing time |
| Anyone can open the Admin Dashboard | There is no login | Accounts and a login checked by a server |
| The QR code page needs the internet | The QR code library is loaded from a CDN | Save a copy of the library in the project |
