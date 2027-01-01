// Campus configuration. Traced from the campus map image: NOT surveyed.
// Edit pixel values (read them off the map); metres come from its 150 m scale bar.
export const PX_PER_M = 286 / 150, ORIGIN = [825, 500];
export const toWorld = ([px, py]) => [(px - ORIGIN[0]) / PX_PER_M, (py - ORIGIN[1]) / PX_PER_M];
const nodeId = (p) => toWorld(p).join(",");

// id, name, footprint [left, top, right, bottom] px, entrance px, floors (unverified), colour, keywords, description
const B = [
  ["admin", "Administrative Block", [535,160,737,217], [635,150], 3, "#e9d5b0", "office principal administration", "College administration offices."],
  ["visves", "Visveswarya Block", [843,157,1245,217], [1045,150], 4, "#d9a58b", "visvesvaraya", "Wide academic block beside the main entrance."],
  ["adminblk", "Admin Block", [675,293,1012,347], [842,358], 3, "#cfd8c4", "admin office", "Admin Block, separate from the Administrative Block."],
  ["founder", "Founder Chairman Block", [636,368,1027,455], [825,495], 5, "#f0e6d0", "founder chairman", "Central block facing the sports ground."],
  ["kalam", "Abdul Kalam Block", [420,335,575,410], [497,430], 4, "#c9d6e3", "kalam", "Academic block on the west side."],
  ["gates", "Bill Gates Block", [1072,335,1232,410], [1152,422], 4, "#d5cbe3", "bill gates", "Academic block on the east side."],
  ["library", "Library", [1072,438,1232,510], [1152,525], 3, "#e3b98f", "books", "College library."],
  ["tata", "Ratan Tata Block", [1103,553,1265,668], [1184,682], 4, "#c4d9cf", "ratan tata", "Academic block on the east side."],
  ["boys", "Boys Hostel", [420,440,575,515], [497,525], 4, "#d8c39a", "hostel accommodation", "Residence for male students."],
  ["girls", "Girls Hostel", [518,778,925,840], [718,760], 4, "#e6c0c4", "hostel accommodation", "Residence for female students."],
  ["canteen", "College Canteen", [1088,698,1288,785], [1188,815], 1, "#f2d28c", "food canteen", "Food and refreshments."],
];
// Open areas: id, name, footprint, entrance, keywords
const OPEN = [
  ["sports", "College Sports Ground", [412,535,1038,748], [718,760], "playground"],
  ["two", "Two-Wheeler Parking", [515,227,802,275], [650,284], "bike parking"],
  ["four", "Four-Wheeler Parking", [828,227,1258,275], [1040,284], "car parking"],
  ["temple", "Temple", [635,85,675,125], [675,150], "temple kovil"], // position assumed: not on the map
];

const place = (id, name, [l, t, r, b], door, keywords, extra) => {
  const position = toWorld([(l + r) / 2, (t + b) / 2]);
  return { id, name, keywords, position, x: position[0], y: 0, z: position[1], w: (r - l) / PX_PER_M, d: (b - t) / PX_PER_M,
    rotation: 0, door: toWorld(door), nodeId: nodeId(door), floors: [], ...extra };
};
export const GATE = { id: "gate", name: "Main Entrance", keywords: "entrance gate", open: true, position: toWorld([720,100]), door: toWorld([720,100]), nodeId: nodeId([720,100]), w: 44, d: 10, h: 24, floors: [], description: "Temple-style arch at the north of the campus." };
export const PLACES = [GATE,
  ...B.map(([id, name, rect, door, n, color, keywords, description]) => place(id, name, rect, door, keywords, { color, description, h: n * 4,
    floorsCount: n, floors: Array.from({ length: n }, (_, f) => ({ name: f ? `Floor ${f}` : "Ground Floor", rooms: [`Sample room ${f}01`] })) })),
  ...OPEN.map(([id, name, rect, door, keywords]) => place(id, name, rect, door, keywords, { open: true, h: 1, description: id === "temple" ? "Campus temple (location to be confirmed)." : name })),
];

// Walkways as polylines in map pixels. Lines connect only where they share a point.
const LINES = [
  "500,150 635,150 720,150 818,150 1045,150 1265,150", "720,100 720,150", "675,150 720,150", "500,150 500,284", "818,150 818,284",
  "1265,150 1265,284 1265,325 1265,422 1265,525", "385,284 500,284 650,284 818,284 1040,284 1265,284", "385,284 400,325",
  "400,325 600,325", "1055,325 1265,325", "400,325 400,430 400,525 400,560 400,760 400,855", "600,325 600,358 600,430 600,495 600,525",
  "400,430 497,430 600,430", "400,525 497,525 600,525", "600,358 842,358 1055,358", "600,495 825,495 1055,495",
  "1055,325 1055,358 1055,422 1055,495 1055,525 1055,682 1055,760 1055,815 1055,855", "1055,422 1152,422 1265,422",
  "1055,525 1152,525 1265,525", "1055,682 1184,682 1320,682", "1055,815 1188,815 1320,815", "1320,682 1320,815",
  "400,760 718,760 1055,760", "400,855 1055,855", "365,560 400,560",
];
export const PATHS = LINES.map((l) => l.split(" ").map((p) => toWorld(p.split(",").map(Number))));
// Public roads (drawn only, not walkable in routing)
export const ROADS = ["590,90 420,200 270,420 170,660 70,940", "790,10 1000,100 1200,190 1340,300", "1420,0 1340,300 1250,520", "1250,520 1672,700"]
  .map((l) => l.split(" ").map((p) => toWorld(p.split(",").map(Number))));
