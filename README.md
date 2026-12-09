# Library Seat Management System

A web app for managing library seats. Students scan the QR code on a seat to
check in, take a break, or check out. The system records reading time, awards
badges, and records rule violations. All data is shared online, so every
student and the admin see the same seats, updated live.

**Live demo:** https://bryanehuang.github.io/library-seat-system/

## Features

| Page | What it does |
|------|--------------|
| **Home** (`index.html`) | Introduction and a link to log in. Logged-in users go straight to their own home page |
| **Log in / Register** (`login.html`) | Log in with a student ID and password. First-time students register here |
| **Student Home** (`student-home.html`) | A student's home page with links to the seat map and My Reading |
| **Seat Map** (`seat-map.html`) | A floor plan of each floor (3 floors × 100 seats) that shows where every seat is, colored by state: available, occupied, or on break. Updates live |
| **Check-in** (`check-in.html?seat=F1-001`) | Check in, take a break, or check out of one seat. Opened by scanning the seat's QR code |
| **My Reading** (`my-reading.html`) | Current seat, total reading time, badges, violation records, and account status |
| **Admin Dashboard** (`admin.html`) | Seat usage per floor, overdue seats with a Release button, every student's reading time, seat and badges, all violation records, and a button to reset all data. Updates live |
| **Seat QR Codes** (`qr-codes.html`) | A printable QR code for every seat |

### Accounts

- Every page except Home and Log in needs an account.
- **Students** register with their student ID and a password (at least 6 characters).
- **Admins** cannot register. The admin account is made by hand in the Firebase
  console. To get the admin login for testing, please contact the author.
- Each page checks the role: students cannot open the Admin Dashboard or the QR
  code page, and admins cannot check in.
- After scanning a seat's QR code without being logged in, the student logs in
  and is taken back to that seat.

### Rules

- Only actions that make sense are allowed. For example, a student cannot take a
  break before checking in.
- A seat used by another student cannot be touched.
- One student can use only one seat at a time.
- **Break timeout:** a break that is too long is recorded as a violation.
- **Forgot to check out:** a visit that is too long is recorded as a violation,
  and only the allowed maximum is counted as reading time.
- **Releasing overdue seats:** when a student forgot to check out or did not
  come back from a break, the admin can release the seat. The violation is
  recorded first, then the seat becomes available for other students. Seats
  that have not broken a rule cannot be released.
- Too many violations within a period lead to a temporary suspension. A suspended
  student cannot start a new visit, but can still return from a break and check out.
- Badges are earned by total reading hours.

All time limits and counts are defined in one place: [`rules.js`](rules.js).
The database's [security rules](firestore.rules) also stop students from using
another student's seat or holding two seats, even if they change the JavaScript.
The badges and their hours are also listed in [`rules.js`](rules.js) (`BADGES`).

## How to Use

1. Log in (or register the first time), then open the **Seat Map** and choose a floor.
2. Click a seat (or scan its QR code with a phone) to open its check-in page.
3. Press **Check in**. The seat turns occupied on the seat map.
4. Press **Take a break** or **Check out** when you leave.
5. Open **My Reading** to see your reading time, badges, and violations.

To try the app with a clean start, log in as the admin, open the **Admin
Dashboard** and press **Reset all data**. Accounts are kept.

To see two students at once, log in as one student in a normal window and as
another in a private window.

## Tech Stack

- Plain HTML, CSS, and JavaScript (no framework, no build step)
- [Firebase](https://firebase.google.com/) Authentication for login, and Cloud
  Firestore as the shared online database; its security rules are in
  [`firestore.rules`](firestore.rules)
- JavaScript modules (`import` / `export`), no build step
- QR codes are made with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)
  1.4.4 (MIT license), loaded from a CDN
- Hosted on GitHub Pages

## Project Structure

```
index.html        Home page
login.html/js     Log in and register
student-home.html Student home page
firebase.js       Connection to the Firebase project
account.js        Login checks, roles, user bar, log out
account-rules.js  Student ID, password and redirect rules
library-data.js   Reading and saving seats, reading time and violations
firestore.rules   Database security rules (pasted into the Firebase console)
seat-map.html/js  Seat map: floor plan with floor switching
library-layout.js Floor plan data: the areas of each floor and their seats
check-in.html/js  Check-in page for one seat
my-reading.html/js  Reading time, badges, violations, account status
admin.html/js     Admin Dashboard
qr-codes.html/js  Printable QR codes
rules.js          Library rules (pure functions, no data access)
tests/            Automatic tests: node tests/rules-test.js
style.css         Styles for every page
docs/design.md    Design notes: diagrams and data model
```

## Run Locally

Download or clone this repository and serve the folder with a local web server,
for example the VS Code extension **Live Server**, or:

```
python -m http.server 8000
```

then open http://localhost:8000. Opening `index.html` directly from the file
system (`file://`) does not work, because Firebase login needs a web server.
An internet connection is needed for Firebase and the QR code library.

The local copy and the live website use the same online database.

To run the automatic tests (needs [Node.js](https://nodejs.org/)):

```
node tests/rules-test.js
```

## Limitations and Future Work

- **The browser calculates the results.** The free Firebase plan cannot run our
  own code on a server, so a student who knows the browser's developer tools
  could add up to 8 hours of reading time at a time or skip writing a violation.
  The security rules limit this, but a server (Cloud Functions) would remove it.
- **No background checks.** Violations are only found when the student presses
  a button, or when the admin releases an overdue seat. If nobody does either,
  the seat stays taken. A server could check every seat automatically.
- **Page checks run in the browser.** Hiding a page from the wrong role happens
  in JavaScript. The real protection is the Firestore security rules on
  Google's servers, which stop anyone from making themselves an admin.
