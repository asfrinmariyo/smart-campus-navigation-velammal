// DEMONSTRATION layout: not surveyed. Units are approximate metres.
const COLS = [-72, -45, -18, 18, 45, 72], ROWS = [40, 0, -40];
const LIST = [
  ["admin", "Administrative Block", "office principal"], ["cse", "Computer Science Department", "cse"], ["it", "IT Department", "information technology"],
  ["library", "Library", "books"], ["canteen", "Canteen", "food"], ["parking", "Parking Area", "vehicles"],
  ["ece", "ECE Department", "electronics"], ["eee", "EEE Department", "electrical"], ["mech", "Mechanical Department", "mech workshop"],
  ["civil", "Civil Department", "civil"], ["labs", "Computer Laboratories", "lab laboratory"], ["seminar", "Seminar Halls", "seminar"],
  ["auditorium", "Auditorium", "events"], ["placement", "Placement Cell", "placement jobs"], ["hostel", "Hostel", "accommodation"],
  ["medical", "Medical Room", "first aid doctor"], ["sports", "Sports Ground", "playground"],
];
export const GATE = { id: "gate", name: "Main Entrance Gate", keywords: "entrance", door: [0, 80], position: [0, 80], floors: [] };
export const PLACES = [GATE, ...LIST.map(([id, name, keywords], i) => {
  const x = COLS[i % 6], road = ROWS[Math.floor(i / 6)];
  const open = id === "sports" || id === "parking";
  return { id, name, keywords, open, door: [x, road], position: [x, road - 18],
    floors: open ? [] : ["Ground Floor", "Floor 1", "Floor 2"].map((n, f) => ({ name: n, rooms: [`Room ${f}0${(i % 9) + 1}`, ...(id === "cse" ? [`Room ${f + 1}05`] : []), f ? "Staff room" : "Reception"] })) };
})];
