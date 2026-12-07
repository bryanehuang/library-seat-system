# Library Seat Management System

A web app for managing library seats. Students scan the QR code on a seat to
check in, take a break, or check out. The system records reading time, awards
badges, and records rule violations.

**Live demo:** https://bryanehuang.github.io/library-seat-system/

## Features

| Page | What it does |
|------|--------------|
| **Home** (`index.html`) | Introduction and links to every page |
| **Seat Map** (`seat-map.html`) | A floor plan of each floor (3 floors × 100 seats) that shows where every seat is, colored by state: available, occupied, or on break |
| **Check-in** (`check-in.html?seat=F1-001`) | Check in, take a break, or check out of one seat. Opened by scanning the seat's QR code |
| **My Reading** (`my-reading.html`) | Total reading time, badges, violation records, and account status |
| **Admin Dashboard** (`admin.html`) | Seat usage per floor, all violation records, and a button to reset all data |
| **Seat QR Codes** (`qr-codes.html`) | A printable QR code for every seat |

### Rules

- Only actions that make sense are allowed. For example, a student cannot take a
  break before checking in.
- One device can use only one seat at a time.
- **Break timeout:** a break that is too long is recorded as a violation.
- **Forgot to check out:** a visit that is too long is recorded as a violation,
  and only the allowed maximum is counted as reading time.
- Too many violations within a period lead to a temporary suspension. A suspended
  student cannot start a new visit, but can still return from a break and check out.
- Badges are earned by total reading hours.

All time limits and counts are defined in one place: [`rules.js`](rules.js).
The badges and their hours are listed in [`my-reading.js`](my-reading.js).

## How to Use

1. Open the **Seat Map** and choose a floor.
2. Click a seat (or scan its QR code with a phone) to open its check-in page.
3. Press **Check in**. The seat turns occupied on the seat map.
4. Press **Take a break** or **Check out** when you leave.
5. Open **My Reading** to see your reading time, badges, and violations.

To try the app with a clean start, open the **Admin Dashboard** and press
**Reset all data**.

## Tech Stack

- Plain HTML, CSS, and JavaScript (no framework, no build step)
- Data is stored in the browser with `localStorage`
- QR codes are made with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)
  1.4.4 (MIT license), loaded from a CDN
- Hosted on GitHub Pages

## Project Structure

```
index.html        Home page
seat-map.html/js  Seat map: floor plan with floor switching
library-layout.js Floor plan data: the areas of each floor and their seats
check-in.html/js  Check-in page for one seat
my-reading.html/js  Reading time, badges, violations, account status
admin.html/js     Admin Dashboard
qr-codes.html/js  Printable QR codes
rules.js          Shared rules and helper functions (loaded by most pages)
style.css         Styles for every page
docs/design.md    Design notes: diagrams and data model
```

## Run Locally

Download or clone this repository and open `index.html` in a browser.
No installation is needed. The QR code page needs an internet connection to
load its library.

Note: data saved while using the local files is separate from data saved on the
live website.

## Limitations and Future Work

- **Data stays on one device.** `localStorage` belongs to a single browser, so
  other devices (and the admin) cannot see it. A back-end server with a shared
  database would fix this.
- **No background checks.** Violations are only found when the student presses
  a button. If a student never comes back, the system never notices. A server
  could check every seat at closing time.
- **No login.** Anyone can open the Admin Dashboard. Real protection needs
  accounts and a server, because any password check in the browser can be read
  in the JavaScript code.
