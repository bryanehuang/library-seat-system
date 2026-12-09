# Design Notes

This document explains how the Library Seat Management System is built:
its pages, accounts, the seat states, the data it saves, its rules, and how it
was tested.

## 1. Architecture

The website is a set of static HTML files hosted on GitHub Pages. There is no
server of our own: the pages talk directly to **Firebase**, Google's online
service, for two things:

- **Firebase Authentication**: accounts, passwords, logging in and out
- **Cloud Firestore**: the shared online database

Because the browser does the work, the **Firestore security rules**
(`firestore.rules`) are the real protection. They run on Google's servers and
decide who may read or change each record, so they cannot be skipped by changing
the JavaScript in the browser.

The code is split into layers. Every script is a JavaScript module
(`import` / `export`).

```mermaid
flowchart TD
  subgraph Browser["Browser (GitHub Pages)"]
    Pages["Page scripts<br/>check-in.js, seat-map.js, my-reading.js,<br/>admin.js, qr-codes.js, login.js"]
    Account["account.js<br/>login check, roles, user bar"]
    Data["library-data.js<br/>read and save library data"]
    Rules["rules.js + account-rules.js<br/>pure rules (no data access)"]
    FB["firebase.js<br/>connection to Firebase"]
  end
  subgraph Google["Firebase (Google)"]
    Auth["Authentication"]
    Store[("Cloud Firestore")]
    SecRules["Security rules<br/>firestore.rules"]
  end
  Pages --> Account
  Pages --> Data
  Pages --> Rules
  Data --> Rules
  Account --> FB
  Data --> FB
  FB --> Auth
  FB --> SecRules --> Store
```

The rules in `rules.js` only calculate answers from the data they are given,
for example "which buttons can this student press on this seat?". They never
read or save data. This keeps them easy to test without a browser or a database.

| File | Role |
|------|------|
| `index.html` | Public home page with a link to log in |
| `login.html` + `login.js` | Log in and register |
| `student-home.html` | Student home page |
| `seat-map.html` + `seat-map.js` | Seat map: draws the floor plan, updates live |
| `library-layout.js` | Floor plan data: the areas of each floor and their seats |
| `check-in.html` + `check-in.js` | Check in, take a break, check out |
| `my-reading.html` + `my-reading.js` | Current seat, reading time, badges, violations, account status |
| `admin.html` + `admin.js` | Seat usage, overdue seats (release), students, violation records, reset; updates live |
| `qr-codes.html` + `qr-codes.js` | Printable QR codes for every seat |
| `firebase.js` | Connection to the Firebase project |
| `account.js` | `requireLogin`, profiles, user bar, log out |
| `account-rules.js` | Student ID, password and redirect rules |
| `library-data.js` | Every read and save of seats, student records and violations |
| `rules.js` | Library rules and helper functions |
| `firestore.rules` | Database security rules |
| `tests/rules-test.js` | Automatic tests for `rules.js` and `account-rules.js` |
| `style.css` | Styles for every page |

## 2. Accounts and Roles

- A student registers with a student ID and a password. Firebase Authentication
  needs an email address, so the student ID is turned into one that is never
  used for mail: `410012345` → `410012345@students.library.example`.
- Each account has a profile `users/{uid}` with its role: `student` or `admin`.
  Students can only create a student profile for themselves. The admin profile
  is made by hand in the Firebase console, and no one can change a role from the
  website.
- Every protected page starts with `requireLogin([...roles])`:
  - not logged in → go to the login page, then come back to this page
    (this is how scanning a QR code leads back to the seat);
  - wrong role → go to the user's own home page;
  - otherwise → show the page.

| Page | Student | Admin |
|------|:---:|:---:|
| Seat Map | ✓ | ✓ |
| Check-in | ✓ | |
| My Reading | ✓ | |
| Admin Dashboard | | ✓ |
| Seat QR Codes | | ✓ |

## 3. Sitemap

```mermaid
flowchart TD
  Home["Home<br/>index.html"]
  Login["Log in / Register<br/>login.html"]
  SHome["Student Home<br/>student-home.html"]
  Map["Seat Map<br/>seat-map.html"]
  Check["Check-in<br/>check-in.html?seat=F1-001"]
  Reading["My Reading<br/>my-reading.html"]
  Admin["Admin Dashboard<br/>admin.html"]
  QR["Seat QR Codes<br/>qr-codes.html"]
  Phone(["Phone scans a seat's QR code"])

  Home --> Login
  Login -- "student" --> SHome
  Login -- "admin" --> Admin
  SHome --> Map
  SHome --> Reading
  Map -- "click a seat" --> Check
  Reading -- "current seat" --> Check
  Admin --> Map
  Admin --> QR
  QR -. "printed and stuck on seats" .-> Phone
  Phone -- "not logged in" --> Login
  Login -- "back to the scanned seat" --> Check
  Phone -- "logged in" --> Check
```

## 4. Seat States

Each seat is always in one of three states. Each state allows only some
actions. This design is a **state machine**.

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

`getSeatActions` in `rules.js` decides which buttons are on, in this order:

1. **Someone else's seat:** every button is off.
2. **One student, one seat:** if the student is already using another seat,
   every button is off and a link to that seat is shown.
3. **Suspension:** a suspended student cannot check in to a free seat. They can
   still return from a break and check out, so they can always free their seat.
4. Otherwise, the buttons of the state machine above.

## 5. What Happens When a Button Is Clicked

Everything happens inside a Firestore **transaction**. Firestore reads the seat
and the student's record, the rules are checked again with this newest data, and
all changes are saved together, or none of them are. If two phones press
"Check in" on the same seat at the same moment, Firestore runs one of the
transactions again with the new data, so the second student is refused.

```mermaid
flowchart TD
  Click(["Button clicked"]) --> V["Load my violations<br/>→ getSuspensionEnd()"]
  V --> T["Start transaction:<br/>read seats/{seatId} and students/{uid}"]
  T --> Allowed{"getSeatActions()<br/>still allowed?"}
  Allowed -- "no" --> Refuse["Stop, nothing saved,<br/>show a message"]
  Allowed -- "yes" --> Result["getActionResult():<br/>new state, reading time to add,<br/>violations"]
  Result --> W1["Save or delete the seat"]
  W1 --> W2["Save the student's record"]
  W2 --> W3["Add a violation record<br/>for each broken rule"]
  W3 --> Commit["Firestore checks the security rules<br/>and saves everything together"]
  Commit --> Show["Load the newest data<br/>and update the page"]
  Refuse --> Show
```

`getActionResult` works out what the button does:

- Leaving a seat after reading (break or check-out): add the reading time,
  at most 8 hours. Longer than 8 hours adds a **Forgot to check out** violation.
- Leaving a break (back or check-out): longer than 30 minutes adds a
  **Break timeout** violation.

### Releasing an overdue seat

A seat is **overdue** when its student has been reading for more than 8 hours
(forgot to check out) or has been on a break for more than 30 minutes
(`getOverdueViolation` in `rules.js`). The Admin Dashboard lists overdue seats,
and checks again every minute because a seat can become overdue just by time
passing.

Pressing **Release** works like the student pressing "Check out" at that moment,
in one transaction:

1. Check again that the seat is still taken and still overdue.
2. Add the violation to the student's records.
3. Add the reading time, at most 8 hours (none for a break).
4. Delete the seat and clear the student's current seat.

So the violation is always recorded before the seat is freed, and a seat that
has not broken a rule cannot be released.

## 6. Data Model (Cloud Firestore)

| Collection | Document ID | Fields | Example |
|------------|-------------|--------|---------|
| `users` | account ID (uid) | `studentId`, `role`, `createdAt` | `{ studentId: "410012345", role: "student" }` |
| `seats` | seat ID | `state`, `holderUid`, `holderStudentId`, `startTime` | `F1-007: { state: "break", holderUid: "Xy3…", holderStudentId: "410012345", startTime: 1796523845123 }` |
| `students` | account ID (uid) | `studentId`, `totalReadingTime`, `activeSeatId` | `{ studentId: "410012345", totalReadingTime: 36000000, activeSeatId: "F1-007" }` |
| `violations` | automatic | `uid`, `studentId`, `type`, `seatId`, `time` | `{ studentId: "410012345", type: "Break timeout", seatId: "F1-007", time: 1796525845123 }` |

Notes:

- A seat without a document is **available**. Only seats in use are saved, and
  checking out deletes the seat's document.
- `startTime` is when the current reading or break started.
- Times are milliseconds since 1 January 1970, from `Date.now()`.
- A student who has never checked in has no `students` document; this means
  0 reading time and no seat.
- The seat map and the admin page use `onSnapshot`, so Firestore sends them every
  change and they update by themselves.
- My Reading reads violations with `where("uid", "==", uid)` and sorts them in
  JavaScript, so no extra database index is needed.
- The admin **Reset all data** button deletes every document in `seats`,
  `students` and `violations`. Accounts (`users`) are kept.

## 7. Security Rules

| Collection | Read | Write |
|------------|------|-------|
| `users` | own profile; admin: all | create own student profile only; no changes |
| `seats` | every logged-in user | take a free seat or change your own seat; check out only your own seat; admin can delete (release, reset) |
| `students` | own record; admin: all | own record only; admin can end a visit when releasing a seat, and delete |
| `violations` | own violations; admin: all | add violations about yourself only; admin can add one when releasing a seat; no changes; admin can delete |

The rules also keep the records consistent with each other:

- A seat record must belong to the logged-in student, and their student record
  must point to that seat after the same save. A student can therefore never hold
  two seats.
- When a student's current seat changes, the old seat must be given up in the
  same save.
- Reading time can only grow when leaving a seat the student was reading at, and
  by at most 8 hours at a time.
- Seat IDs must be real seats (`F1-001` to `F3-100`).

## 8. Rules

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

Badges (`BADGES` in `rules.js`): Bronze Reader 10 h, Silver Reader 50 h,
Gold Reader 100 h. `hasEarnedBadge` decides if a student has earned one; both
My Reading and the Admin Dashboard use it.

The suspension is worked out from the violation records every time it is
needed. No "suspended" flag is saved, so a suspension ends by itself.

## 9. Testing

**Automatic tests.** `tests/rules-test.js` has 57 test cases for the pure rule
functions. Run them with `node tests/rules-test.js`. They cover:

- Seat IDs: format, real and unreal seats
- Which buttons are on: free seat, own seat while reading or on a break,
  someone else's seat, already using another seat, suspended students
- What a button does: reading time, the 8-hour cap, break timeout at 20, 30
  and 45 minutes (30 minutes is still allowed), forgot to check out
- Overdue seats: reading for exactly 8 hours (still fine) and 9 hours,
  breaks of 20 and 31 minutes
- Suspension: 3 recent violations, old violations ignored, suspension ending,
  violations not in time order
- Badges: no reading time, 9 h 59 min (no bronze yet), exactly 10 h and
  exactly 100 h (earned), 60 h (silver but not gold)
- Accounts: student ID checks, email conversion, safe redirects after login

**Simulated database test.** `library-data.js` was also run in Node.js against
a fake in-memory database, with a clock that can be moved forward. Two students
used the system together: the second student could not take or check out the
first student's seat, a student could not take two seats, reading time and
violations were saved correctly, a third violation led to a suspension, and
Reset emptied the data. Releasing seats was simulated too: seats that were not
overdue were refused, overdue seats got the right violation and at most
8 hours of reading time, and the student could check in again afterwards.

**Manual test plan.** Features that need a real browser and the real database
are checked by hand with two student accounts at the same time (a normal window
and a private window): live updates, seat conflicts, logging in after scanning
a QR code, and the role checks of each page. The security rules can be tried in the Firebase
console's **Rules Playground**.

Earlier versions (stored in `localStorage`) were tested with 44 simulated
browser tests, which also checked that splitting the check-in code into smaller
functions kept the behavior the same.

## 10. Limitations and Future Work

| Limitation | Why | Possible fix |
|------------|-----|--------------|
| A student could change their own reading time (up to 8 h at a time) or skip writing a violation with the browser's developer tools | The browser calculates the results; the free Firebase plan has no server code | Cloud Functions (paid Blaze plan) or our own server to calculate and save results |
| Violations are found only when the student presses a button | Nothing checks the seats in the background | A scheduled server job that checks all seats at closing time |
| An overdue seat stays taken until its student returns or the admin releases it | Same as above | The scheduled job could release overdue seats automatically |
| Times come from each device's clock | `Date.now()` runs in the browser | Server timestamps |
| The QR code page needs the internet | The QR code library is loaded from a CDN | Save a copy of the library in the project |
