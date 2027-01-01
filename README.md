# Smart Campus Navigation Velammal Pro
For the hackathon at IIT Tirupati. Represents Velammal Engineering College, Surapet, Chennai.

## Run on Windows (PowerShell)
Needs Node.js 22.13 or newer.
```
Copy-Item .env.example .env
notepad .env   # set ADMIN_PASSWORD
npm.cmd install
npm.cmd run dev
```
Open the Local address printed in the window. Busy ports are skipped automatically.

## 3D campus
Procedural Three.js models, a demonstration layout, A* routing on its walkways. It needs no internet after install. The street map, map routing and voice recognition need internet.

## Data status
The street map data is for Velammal Engineering College, Ambattur, not IIT Tirupati. Coordinates are unverified and floor plans are samples. Routing uses a public demo server and needs internet.

## Abstract
Visitors struggle to find places on a large campus. This web app combines a campus map, walking routes, GPS, sample floor plans, 360° Street View links and a local English/Tamil voice assistant that needs no paid API.

## Architecture
React + Leaflet (Vite) → Express API → SQLite (one key/value table holding places as JSON). Admin passwords come from `.env`; writes need a session token. The 3D sample layout is seeded into SQLite. Custom outdoor routes stay in the browser.

## 2-minute pitch
"New visitors lose time looking for the right block. Our app lets them ask in English or Tamil, by typing or speaking. It picks the destination and draws a walking route. Staff update places through a server-checked login. Our next steps are verified campus data, accessible routing and indoor paths."

## Demo
1. In the 3D tab, ask "where is the libary". 2. Read directions aloud. 3. Change floor. 4. Try 2D, Walk and Dark mode. 5. Open the street map tab and admin login.

## Judge questions
- Is it real data? No, it needs a campus survey.
- Does the assistant use an AI service? No, it is local keyword and typo matching.
- Offline? The map and routing need internet; places are kept in the browser.

## Testing
`npm run build`; then check login, editing, reload persistence, routing, voice (Chrome or Edge) and a phone-width window.

## Limits
Layout and rooms are samples. Indoor guidance is a floor directory, not an indoor route. Admin edits apply to the street map, not the 3D layout.
