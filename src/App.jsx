
import React, { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  Polyline,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";
import Assistant from "./Assistant.jsx";

const CAMPUS = [13.14835, 80.19162];
const STORAGE_KEY = "smart-campus-locations-v2";
const ENTRANCE_ID = "college-entrance";

const DEFAULT_PLACES = [
  { id: "founder", name: "Founder Chairman Block", emoji: "🏛️", position: [13.148945, 80.191741] },
  { id: "admin", name: "Administrative Office", emoji: "🏢", position: [13.150145, 80.190990] },
  { id: "abdulkalam", name: "Abdul Kalam Block", emoji: "🎓", position: [13.148987, 80.191223] },
  { id: "billgates", name: "Bill Gates Block", emoji: "💻", position: [13.148178, 80.192208] },
  { id: "library", name: "Library", emoji: "📚", position: [13.148169, 80.192423] },
  { id: "auditorium", name: "Anna Auditorium", emoji: "🎤", position: [13.149345, 80.191100] },
  { id: "visvesvaraya", name: "Visvesvaraya Block", emoji: "🏫", position: [13.149990, 80.191715] },
  { id: "indoor", name: "Wilma Rudolph Indoor Stadium", emoji: "🏟️", position: [13.147003, 80.191886] },
  { id: "boys-hostel", name: "Boys Hostel", emoji: "🛏️", position: [13.148592, 80.190840] },
  { id: "girls-hostel", name: "Girls Hostel", emoji: "🏠", position: [13.147146, 80.191218] },
  { id: "canteen", name: "Canteen", emoji: "🍽️", position: [13.146807, 80.192178] },
  { id: "health", name: "Health Centre", emoji: "🏥", position: [13.148368, 80.191919] },
  { id: "sports", name: "College Sports Ground", emoji: "⚽", position: [13.148003, 80.191961] },
  { id: "mechanical-seminar", name: "Mechanical Seminar Hall", emoji: "🔧", position: [13.149822, 80.192248] },
  { id: "murugam-temple", name: "Murugan Temple", emoji: "🛕", position: [13.150537, 80.191618] },
  { id: "ai-ds-lab", name: "AI & DS Lab", emoji: "🤖", position: [13.149654, 80.191092] },
  { id: "kirloskar", name: "Kirloskar Block", emoji: "⚙️", position: [13.149262, 80.192262] },
  { id: "civil-mechanical-lab", name: "Civil and Mechanical Equipment Lab", emoji: "🧰", position: [13.148837, 80.192388] },
  { id: "ratan-tata", name: "Ratan Tata Block", emoji: "🏗️", position: [13.147422, 80.192178] },
  { id: "parking", name: "Parking", emoji: "🅿️", position: [13.149751, 80.191929] },
  { id: ENTRANCE_ID, name: "Velammal College Entrance", emoji: "🚪", position: [13.150688, 80.191634] },
  { id: "xerox-shop", name: "Xerox Shop", emoji: "🖨️", position: [13.148562, 80.191977] },
  { id: "stationery-shop", name: "Stationery Shop", emoji: "✏️", position: [13.148451, 80.191907] },
];

function getEmoji(place) {
  if (place.emoji) return place.emoji;

  const name = (place.name || "").toLowerCase();

  if (name.includes("entrance") || name.includes("gate")) return "🚪";
  if (name.includes("library")) return "📚";
  if (name.includes("canteen") || name.includes("food")) return "🍽️";
  if (name.includes("hostel")) return "🏠";
  if (name.includes("lab")) return "🧪";
  if (name.includes("office") || name.includes("admin")) return "🏢";
  if (name.includes("auditorium") || name.includes("seminar")) return "🎤";
  if (name.includes("hospital") || name.includes("health")) return "🏥";
  if (name.includes("parking")) return "🅿️";
  if (name.includes("shop") || name.includes("xerox")) return "🛍️";
  if (name.includes("sport") || name.includes("stadium")) return "🏟️";
  if (name.includes("temple")) return "🛕";
  if (name.includes("block")) return "🏫";

  return "📍";
}

function sampleFloors(place) {
  const name = (place?.name || "").toLowerCase();
  const rooms = name.includes("library")
    ? ["Library Hall", "Reading Room", "Digital Library", "Librarian"]
    : name.includes("admin")
      ? ["Reception", "Accounts Office", "Principal Office", "Meeting Room"]
      : name.includes("kalam") || name.includes("gates") || name.includes("block")
        ? ["Classroom 101", "Computer Lab", "Staff Room", "Department Office"]
        : ["Main Hall", "Office / Room 101", "Room 102", "Staircase"];
  return [
    { id: "ground", name: "Ground Floor", rooms: [...rooms] },
    { id: "floor-1", name: "Floor 1", rooms: ["Classroom 201", "Laboratory", "Staff Room", "Staircase"] },
    { id: "floor-2", name: "Floor 2", rooms: ["Classroom 301", "Project Room", "Seminar Room", "Staircase"] },
  ];
}

function normalizePlace(place) {
  return {
    ...place,
    description: place.description || "Sample building directory — please verify room names and floor layouts with the college.",
    floors: Array.isArray(place.floors) && place.floors.length
      ? place.floors.map((floor, index) => ({
          ...floor,
          id: floor.id || `floor-${index}`,
          name: floor.name || `Floor ${index}`,
          rooms: Array.isArray(floor.rooms) ? floor.rooms : [],
          walls: Array.isArray(floor.walls) ? floor.walls : [],
          shapes: Array.isArray(floor.shapes) ? floor.shapes : [],
        }))
      : sampleFloors(place),
    emoji: getEmoji(place),
  };
}

function loadPlaces() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return DEFAULT_PLACES.map(normalizePlace);

    const parsed = JSON.parse(saved);

    if (!Array.isArray(parsed)) {
      return DEFAULT_PLACES.map(normalizePlace);
    }

    const defaultsById = new Map(
      DEFAULT_PLACES.map((place) => [place.id, place])
    );

    return parsed.map((place) => {
      const defaultPlace = defaultsById.get(place.id);

      return normalizePlace({
        ...defaultPlace,
        ...place,
        emoji: place.emoji || defaultPlace?.emoji || "",
      });
    });
  } catch {
    return DEFAULT_PLACES.map(normalizePlace);
  }
}

function savePlaces(places) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(places.map(normalizePlace))
  );
}

function createBuildingIcon(emoji = "📍", selected = false) {
  return L.divIcon({
    className: "building-emoji-marker",
    html: `
      <div class="building-emoji ${selected ? "building-selected" : ""}">
        <span>${emoji}</span>
      </div>
    `,
    iconSize: [44, 48],
    iconAnchor: [22, 42],
    popupAnchor: [0, -40],
  });
}

const userLocationIcon = L.divIcon({
  className: "user-location-marker",
  html: '<div class="user-location-dot"><span></span></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function MapController({ target }) {
  const map = useMap();

  useEffect(() => {
    if (target) {
      map.flyTo(target, 18, { duration: 1 });
    }
  }, [map, target]);

  return null;
}

function MapClickHandler({ enabled, onChoose }) {
  useMapEvents({
    click(event) {
      if (enabled) {
        onChoose([event.latlng.lat, event.latlng.lng]);
      }
    },
  });

  return null;
}

function distanceInMeters(a, b) {
  return L.latLng(a[0], a[1]).distanceTo(L.latLng(b[0], b[1]));
}

function routeDistanceMeters(points) {
  return points.reduce((total, point, index) => {
    if (index === 0) return total;
    return total + distanceInMeters(points[index - 1], point);
  }, 0);
}

function formatDistance(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;
}

function formatWalkingTime(meters) {
  const minutes = Math.max(1, Math.round(meters / 75));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} hr ${minutes % 60} min` : `${minutes} min`;
}

function placeSearchText(place) {
  const name = (place.name || "").toLowerCase();
  const aliases = {
    library: "books reading study resource centre",
    canteen: "food cafeteria lunch snacks dining",
    "ai & ds lab": "artificial intelligence data science computer lab",
    "administrative office": "admin office fees accounts principal",
    "college sports ground": "sports cricket football playground",
    "velammal college entrance": "gate entry entrance main gate",
    "xerox shop": "photocopy print stationery",
    "health centre": "medical first aid clinic",
    "anna auditorium": "event stage seminar hall"
  };
  const inferred = name.includes("lab") ? "laboratory practical classroom department" :
    name.includes("block") ? "building department classroom lecture hall" : "campus facility";
  return `${name} ${place.category || ""} ${place.department || ""} ${place.floor || ""} ${place.room || ""} ${place.keywords || ""} ${aliases[name] || ""} ${inferred}`.toLowerCase();
}

function openGoogleMaps(destination, currentLocation) {
  const params = new URLSearchParams({
    api: "1",
    destination: `${destination[0]},${destination[1]}`,
    travelmode: "walking",
  });

  if (currentLocation) {
    params.set(
      "origin",
      `${currentLocation[0]},${currentLocation[1]}`
    );
  }

  window.open(
    `https://www.google.com/maps/dir/?${params.toString()}`,
    "_blank",
    "noopener,noreferrer"
  );
}

function decodePolyline(encoded, precision = 6) {
  // Decode Valhalla's encoded polyline into [latitude, longitude] points.
  const points = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;
  const factor = 10 ** precision;

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte;
    do {
      if (index >= encoded.length) throw new Error("Incomplete route geometry.");
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    latitude += (result & 1) ? ~(result >> 1) : (result >> 1);

    result = 0;
    shift = 0;
    do {
      if (index >= encoded.length) throw new Error("Incomplete route geometry.");
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    longitude += (result & 1) ? ~(result >> 1) : (result >> 1);
    points.push([latitude / factor, longitude / factor]);
  }
  return points;
}

async function getCampusRoute(origin, destination) {
  // This is a rough campus proximity check, not a surveyed campus boundary.
  if (distanceInMeters(origin, CAMPUS) > 700) {
    throw new Error(
      "Your GPS location appears to be outside the campus area. For directions from outside campus, use Google Maps."
    );
  }

  const body = {
    locations: [
      { lat: origin[0], lon: origin[1] },
      { lat: destination[0], lon: destination[1] },
    ],
    costing: "pedestrian",
    directions_options: { units: "kilometers" },
    shape_format: "geojson",
  };

  const response = await fetch("https://valhalla1.openstreetmap.de/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error("The walking-route service is unavailable right now. Try Google Maps.");
  }

  const data = await response.json();
  if (data?.error || data?.trip?.status && data.trip.status !== 0) {
    throw new Error(data?.error || data?.trip?.status_message || "No mapped walking route was found.");
  }

  const leg = data?.trip?.legs?.[0];
  const shape = leg?.shape ?? leg?.shape?.coordinates;
  if (!shape) throw new Error("No mapped walking route was found between these points. Try Google Maps.");

  // GeoJSON may be returned as a geometry object, a coordinate array, or an encoded polyline.
  if (shape?.type === "LineString" && Array.isArray(shape.coordinates)) {
    return shape.coordinates.map(([longitude, latitude]) => [latitude, longitude]);
  }
  if (Array.isArray(shape) && shape.length && Array.isArray(shape[0])) {
    return shape.map((point) => point.length >= 2 ? [point[1], point[0]] : null).filter(Boolean);
  }
  if (typeof shape === "string") {
    try {
      const decoded = decodePolyline(shape, 6);
      if (decoded.length >= 2) return decoded;
    } catch {
      // Try the common 5-digit precision before reporting an error.
      try {
        const decoded = decodePolyline(shape, 5);
        if (decoded.length >= 2) return decoded;
      } catch {
        // Fall through to the friendly error below.
      }
    }
  }
  throw new Error("The routing service returned an unreadable route. Try Google Maps instead.");
}

export default function App() {
  const [streetViewApiKey, setStreetViewApiKey] = useState("");
  const [streetViewCoordinates, setStreetViewCoordinates] = useState("13.14835,80.19162");
  const [places, setPlaces] = useState(loadPlaces);
  const [search, setSearch] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [sourceId, setSourceId] = useState("current");
  const [currentLocation, setCurrentLocation] = useState(null);
  const [routeCoordinates, setRouteCoordinates] = useState([]);
  const [status, setStatus] = useState("");
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [mapStyle, setMapStyle] = useState("street");
  const [liveTracking, setLiveTracking] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [indoorMode, setIndoorMode] = useState(false);
  const [buildingDetails, setBuildingDetails] = useState(null);
  const [activeFloor, setActiveFloor] = useState(null);
  const [floorEditDescription, setFloorEditDescription] = useState("");
  const [floorEditNames, setFloorEditNames] = useState("");
  const [floorEditRooms, setFloorEditRooms] = useState("");
  const [floorDrawMode, setFloorDrawMode] = useState(false);
  const [floorWallDraft, setFloorWallDraft] = useState(null);
  const [floorWallLines, setFloorWallLines] = useState([]);
  const [floorShapes, setFloorShapes] = useState([]);
  const [floorTool, setFloorTool] = useState("select");
  const [floorZoom, setFloorZoom] = useState(1);
  const [floorShapeSize, setFloorShapeSize] = useState({ width: 120, height: 80 });
  const [floorShapeDrag, setFloorShapeDrag] = useState(null);
  const [editingOutdoorRoute, setEditingOutdoorRoute] = useState(false);
  const [outdoorRouteDraft, setOutdoorRouteDraft] = useState([]);
  const [outdoorRouteSource, setOutdoorRouteSource] = useState("current");
  const [outdoorRouteDestination, setOutdoorRouteDestination] = useState("");
  const [outdoorRoutes, setOutdoorRoutes] = useState(() => {
    try { return JSON.parse(localStorage.getItem("smart-campus-outdoor-routes-v1") || "[]"); }
    catch { return []; }
  });

  const [adminOpen, setAdminOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [addingLocation, setAddingLocation] = useState(false);
  const [newLocationPosition, setNewLocationPosition] = useState(null);
  const [newLocationName, setNewLocationName] = useState("");
  const [newLocationEmoji, setNewLocationEmoji] = useState("📍");

  const [editingId, setEditingId] = useState("");
  const [editName, setEditName] = useState("");
  const [editEmoji, setEditEmoji] = useState("");

  const [mapTarget, setMapTarget] = useState(CAMPUS);

  useEffect(() => {
    try { localStorage.setItem("smart-campus-outdoor-routes-v1", JSON.stringify(outdoorRoutes)); }
    catch { setStatus("Could not save custom outdoor routes in this browser."); }
  }, [outdoorRoutes]);

  useEffect(() => {
    try {
      savePlaces(places);
    } catch {
      setStatus("Could not save locations in this browser.");
    }
  }, [places]);

  useEffect(() => {
    if (!liveTracking) return undefined;
    if (!navigator.geolocation) {
      setStatus("Live GPS is not supported by this browser.");
      setLiveTracking(false);
      return undefined;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const coords = [position.coords.latitude, position.coords.longitude];
        setCurrentLocation(coords);
        setGpsAccuracy(position.coords.accuracy);
        setStatus(`Live GPS updated (accuracy about ${Math.round(position.coords.accuracy)} m).`);
      },
      (error) => {
        const messages = {
          1: "Location permission was denied. Allow location access in browser settings.",
          2: "GPS location is currently unavailable.",
          3: "GPS update timed out. Keep the page open and try again."
        };
        setStatus(messages[error.code] || "Live GPS could not update.");
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [liveTracking]);

  const filteredPlaces = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return places;

    return places.filter((place) => placeSearchText(place).includes(query));
  }, [places, search]);

  const destination = places.find(
    (place) => place.id === destinationId
  );
  const sourcePlace = places.find((place) => place.id === sourceId);
  const sourcePosition = sourceId === "current" ? currentLocation : sourcePlace?.position;
  const sourceLabel = sourceId === "current" ? (currentLocation ? "My current location" : "My current location (GPS needed)") : sourcePlace?.name || "Choose a starting point";
  const routeMeters = routeDistanceMeters(routeCoordinates);

  function selectPlace(place) {
    setDestinationId(place.id);
    setMapTarget(place.position);
    setRouteCoordinates([]);
    setStatus(`${getEmoji(place)} Selected: ${place.name}`);
  }

  function openBuildingDetails(place) {
    setBuildingDetails(place);
    setActiveFloor(null);
    setFloorEditDescription(place.description || "");
    setFloorEditNames((place.floors || sampleFloors(place)).map((floor) => floor.name).join("\n"));
    setFloorEditRooms((place.floors || sampleFloors(place)).map((floor) => floor.rooms.join(", ")).join("\n"));
    setFloorDrawMode(false);
    setFloorWallDraft(null);
    setFloorWallLines([]);
    setFloorShapes([]);
    setFloorTool("select");
    setFloorZoom(1);
  }

  function saveBuildingStructure() {
    if (!buildingDetails || !isAdmin) return;
    const names = floorEditNames.split("\n").map((value) => value.trim()).filter(Boolean);
    const roomLines = floorEditRooms.split("\n");
    const floors = names.map((name, index) => ({
      id: `floor-${index + 1}`,
      name,
      rooms: (roomLines[index] || "").split(",").map((room) => room.trim()).filter(Boolean),
      walls: (buildingDetails.floors || sampleFloors(buildingDetails))[index]?.walls || [],
      shapes: (buildingDetails.floors || sampleFloors(buildingDetails))[index]?.shapes || [],
    }));
    const updated = { ...buildingDetails, description: floorEditDescription.trim(), floors };
    setPlaces((previous) => previous.map((place) => place.id === updated.id ? normalizePlace(updated) : place));
    setBuildingDetails(updated);
    setActiveFloor(null);
    setStatus(`Saved building details and ${floors.length} floor(s) for ${updated.name}.`);
  }

  function startEditingFloorPlan(floor) {
    if (!isAdmin) return;
    setFloorWallLines(Array.isArray(floor.walls) ? floor.walls : []);
    setFloorShapes(Array.isArray(floor.shapes) ? floor.shapes : []);
    setFloorTool("select");
    setFloorZoom(1);
    setFloorWallDraft(null);
    setFloorDrawMode(true);
  }

  function floorCanvasPoint(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(800 / floorZoom, ((event.clientX - rect.left) / rect.width) * (800 / floorZoom))),
      y: Math.max(0, Math.min(520 / floorZoom, ((event.clientY - rect.top) / rect.height) * (520 / floorZoom))),
    };
  }

  function saveFloorDrawing() {
    if (!isAdmin || !buildingDetails || !activeFloor) return;
    const updatedFloors = (buildingDetails.floors || sampleFloors(buildingDetails)).map((floor) =>
      floor.id === activeFloor.id ? { ...floor, walls: floorWallLines, shapes: floorShapes } : floor
    );
    const updated = normalizePlace({ ...buildingDetails, floors: updatedFloors });
    setPlaces((previous) => previous.map((place) => place.id === updated.id ? updated : place));
    setBuildingDetails(updated);
    setActiveFloor(updated.floors.find((floor) => floor.id === activeFloor.id));
    setFloorDrawMode(false);
    setFloorWallDraft(null);
    setFloorShapeDrag(null);
    setStatus(`Saved the floor plan for ${updated.name} · ${activeFloor.name}.`);
  }

  function beginOutdoorRouteEdit() {
    if (!outdoorRouteDestination) {
      setStatus("Choose a destination building before editing an outdoor route.");
      return;
    }
    if (outdoorRouteSource !== "current" && outdoorRouteSource === outdoorRouteDestination) {
      setStatus("Choose different outdoor route source and destination buildings.");
      return;
    }
    setEditingOutdoorRoute(true);
    setAddingLocation(false);
    setOutdoorRouteDraft([]);
    setStatus("Click the outdoor map to add route waypoints in order. Add at least two points, then save the route.");
  }

  function saveOutdoorRoute() {
    if (outdoorRouteDraft.length < 2) {
      setStatus("Add at least two map points to save an outdoor route.");
      return;
    }
    const route = { id: `${outdoorRouteSource}-${outdoorRouteDestination}`, sourceId: outdoorRouteSource, destinationId: outdoorRouteDestination, points: outdoorRouteDraft };
    setOutdoorRoutes((previous) => [...previous.filter((item) => !(item.sourceId === route.sourceId && item.destinationId === route.destinationId)), route]);
    setEditingOutdoorRoute(false);
    setOutdoorRouteDraft([]);
    setStatus("Custom outdoor route saved. It will be used when navigating between this source and destination.");
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setStatus("GPS is not supported by this browser.");
      return;
    }

    setStatus("Getting your location...");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = [
          position.coords.latitude,
          position.coords.longitude,
        ];

        setCurrentLocation(coords);
        setGpsAccuracy(position.coords.accuracy);
        setMapTarget(coords);
        setStatus(`Your current location has been found (accuracy about ${Math.round(position.coords.accuracy)} m).`);
      },
      (error) => {
        const messages = {
          1: "Location permission was denied. Allow location access in your browser.",
          2: "Your location is currently unavailable.",
          3: "GPS request timed out. Please try again.",
        };

        setStatus(messages[error.code] || "Could not get your location.");
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 5000,
      }
    );
  }

  async function startNavigation() {
    if (!destination) {
      setStatus("Please select a destination first.");
      return;
    }

    if (!sourcePosition) {
      setStatus("Choose a starting point or tap Find My Location to use GPS.");
      return;
    }

    if (sourceId !== "current" && sourceId === destinationId) {
      setStatus("Choose different source and destination locations.");
      return;
    }

    // Outside Campus Mode, the entrance shortcut opens Google Maps.
    // In Campus Mode, keep navigation inside this app like every other campus destination.
    if (destination.id === ENTRANCE_ID && !indoorMode) {
      openGoogleMaps(destination.position, sourcePosition);
      setStatus("Campus Mode is off. Opened directions to the college entrance in Google Maps.");
      return;
    }

    const customRoute = outdoorRoutes.find((route) =>
      route.sourceId === sourceId && route.destinationId === destinationId
    ) || outdoorRoutes.find((route) => route.sourceId === destinationId && route.destinationId === sourceId);
    if (customRoute && customRoute.points?.length >= 2) {
      const points = customRoute.sourceId === sourceId ? customRoute.points : [...customRoute.points].reverse();
      setRouteCoordinates(points);
      setMapTarget(destination.position);
      setStatus(`Custom outdoor route loaded from ${sourceLabel} to ${destination.name}.`);
      return;
    }

    setLoadingRoute(true);
    setRouteCoordinates([]);
    setStatus("Finding a pedestrian route...");

    try {
      const route = await getCampusRoute(
        sourcePosition,
        destination.position
      );

      setRouteCoordinates(route);
      setMapTarget(destination.position);
      const meters = routeDistanceMeters(route);
      setStatus(`Route found from ${sourceLabel} to ${destination.name}: ${formatDistance(meters)}, about ${formatWalkingTime(meters)} walking.`);
    } catch (error) {
      setStatus(
        `${error.message} You can open Google Maps instead.`
      );
    } finally {
      setLoadingRoute(false);
    }
  }

  const [token, setToken] = useState("");
  const [pendingRoute, setPendingRoute] = useState(false);

  useEffect(() => {
    fetch("/api/places").then((r) => r.json())
      .then((d) => Array.isArray(d) && setPlaces(d.map(normalizePlace)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAdmin || !token) return;
    fetch("/api/places", { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(places) })
      .then((r) => { if (!r.ok) setStatus("Server save failed. Log in again."); })
      .catch(() => setStatus("Server offline. Changes saved in this browser only."));
  }, [places, isAdmin, token]);

  useEffect(() => {
    if (pendingRoute) { setPendingRoute(false); startNavigation(); }
  }, [pendingRoute]);

  async function loginAdmin(event) {
    event.preventDefault();
    try {
      const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      if (!r.ok) return setLoginError("Incorrect username or password.");
      setToken((await r.json()).token);
      setIsAdmin(true); setLoginError(""); setPassword(""); setStatus("Admin mode enabled.");
    } catch { setLoginError("Server is not running."); }
  }

  function logoutAdmin() {
    setIsAdmin(false);
    setToken("");
    setAdminOpen(false);
    setAddingLocation(false);
    setNewLocationPosition(null);
    setEditingId("");
    setStatus("Logged out of admin mode.");
  }

  function startAddLocation() {
    setAddingLocation(true);
    setNewLocationPosition(null);
    setNewLocationName("");
    setNewLocationEmoji("📍");
    setStatus("Click the map where the new location should be placed.");
  }

  function saveNewLocation() {
    const name = newLocationName.trim();

    if (!name || !newLocationPosition) {
      setStatus("Enter a name and click the map to choose a position.");
      return;
    }

    const place = normalizePlace({
      id: `custom-${Date.now()}`,
      name,
      emoji: newLocationEmoji || "📍",
      position: newLocationPosition,
    });

    setPlaces((previous) => [...previous, place]);
    setAddingLocation(false);
    setNewLocationPosition(null);
    setSearch("");
    selectPlace(place);
    setStatus(`Added ${name}.`);
  }

  function beginEdit(place) {
    setEditingId(place.id);
    setEditName(place.name);
    setEditEmoji(getEmoji(place));
  }

  function saveEdit(id) {
    const name = editName.trim();

    if (!name) {
      setStatus("Location name cannot be empty.");
      return;
    }

    setPlaces((previous) =>
      previous.map((place) =>
        place.id === id
          ? normalizePlace({
              ...place,
              name,
              emoji: editEmoji || "📍",
            })
          : place
      )
    );

    setEditingId("");
    setStatus("Location updated.");
  }

  function deletePlace(place) {
    if (place.id === ENTRANCE_ID) {
      setStatus("The college entrance cannot be deleted.");
      return;
    }

    if (!window.confirm(`Delete "${place.name}"?`)) return;

    setPlaces((previous) =>
      previous.filter((item) => item.id !== place.id)
    );

    if (destinationId === place.id) {
      setDestinationId("");
      setRouteCoordinates([]);
    }

    setStatus(`${place.name} deleted.`);
  }

  function restoreDefaults() {
    if (
      !window.confirm(
        "Restore the default locations? Custom locations will be removed."
      )
    ) {
      return;
    }

    const defaults = DEFAULT_PLACES.map(normalizePlace);
    setPlaces(defaults);
    setDestinationId("");
    setRouteCoordinates([]);
    setSearch("");
    setStatus("Default campus locations restored.");
  }

  function exportLocations() {
    const blob = new Blob(
      [JSON.stringify(places, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "smart-campus-locations.json";
    link.click();

    URL.revokeObjectURL(url);
    setStatus("Locations exported as JSON.");
  }

  function importLocations(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result));

        if (
          !Array.isArray(imported) ||
          imported.some(
            (place) =>
              !place ||
              typeof place.name !== "string" ||
              !Array.isArray(place.position) ||
              place.position.length !== 2 ||
              !place.position.every(Number.isFinite)
          )
        ) {
          throw new Error("Invalid location data.");
        }

        const normalized = imported.map((place, index) =>
          normalizePlace({
            id: place.id || `imported-${Date.now()}-${index}`,
            ...place,
          })
        );

        setPlaces(normalized);
        setDestinationId("");
        setRouteCoordinates([]);
        setStatus(`Imported ${normalized.length} locations.`);
      } catch {
        setStatus("Import failed. Please choose a valid JSON file.");
      } finally {
        event.target.value = "";
      }
    };

    reader.readAsText(file);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">🧭</div>
          <div>
            <h1>Smart Campus Navigation</h1>
            <p>Velammal Engineering College · Surapet, Chennai</p>
          </div>
        </div>

        <div className="topbar-actions">
          <button className="button button-light" onClick={locateMe}>
            <span>📍</span> Find My Location
          </button>
          <button className={`button ${liveTracking ? "button-primary" : "button-light"}`} onClick={() => setLiveTracking((value) => !value)}>
            {liveTracking ? "⏹ Stop Live GPS" : "🛰️ Live GPS"}
          </button>

          <button
            className="button button-dark"
            onClick={() => setAdminOpen((open) => !open)}
          >
            {isAdmin ? "🛠️ Admin Panel" : "🔐 Admin Login"}
          </button>
        </div>
      </header>

      <main className="main-layout">
        <aside className="sidebar">
          <Assistant places={places} here={currentLocation} onPick={(place) => { selectPlace(place); setPendingRoute(true); }} />
          <section className="panel search-panel">
            <div className="section-heading">
              <div>
                <h2>Find a Place</h2>
                <p>Search buildings and campus facilities.</p>
              </div>
              <span className="heading-icon">🔎</span>
            </div>

            <input
              className="search-input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search labs, departments, food, room..."
            />

            <div className="search-tools">
              <label className="indoor-toggle">
                <input type="checkbox" checked={indoorMode} onChange={(event) => setIndoorMode(event.target.checked)} />
                Campus Mode (in-campus navigation)
              </label>
              {indoorMode && <p className="indoor-note">Campus Mode is on: destinations and the entrance stay inside this app. Search buildings, labs, departments, rooms or floors. Room-level directions need verified indoor maps.</p>}
            </div>

            <div className="location-count">
              {filteredPlaces.length} matching locations
            </div>

            <div className="place-list">
              {filteredPlaces.map((place) => (
                <button
                  key={place.id}
                  className={`place-item ${
                    destinationId === place.id ? "place-item-active" : ""
                  }`}
                  onClick={() => selectPlace(place)}
                >
                  <span className="place-emoji">{getEmoji(place)}</span>
                  <span className="place-item-text">
                    <strong>{place.name}</strong>
                    <small>
                      {place.id === ENTRANCE_ID
                        ? "College entrance"
                        : [place.department, place.floor, place.room].filter(Boolean).join(" · ") || (place.category || (place.name.toLowerCase().includes("lab") ? "Laboratory" : "Campus location"))}
                    </small>
                  </span>
                  <span className="place-arrow">›</span>
                </button>
              ))}

              {filteredPlaces.length === 0 && (
                <div className="empty-state">
                  No matching locations. Try another search.
                </div>
              )}
            </div>
          </section>

          <section className="panel navigation-panel">
            <div className="section-heading">
              <div>
                <h2>Navigation</h2>
                <p>Select both a starting point and a destination.</p>
              </div>
              <span className="heading-icon">🗺️</span>
            </div>

            <label className="route-select-label" htmlFor="source-select">Source</label>
            <select
              id="source-select"
              className="route-select"
              value={sourceId}
              onChange={(event) => { setSourceId(event.target.value); setRouteCoordinates([]); }}
            >
              <option value="current">My current location (GPS)</option>
              {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
            </select>

            <label className="route-select-label" htmlFor="destination-select">Destination</label>
            <select
              id="destination-select"
              className="route-select"
              value={destinationId}
              onChange={(event) => {
                const nextId = event.target.value;
                setDestinationId(nextId);
                const nextPlace = places.find((place) => place.id === nextId);
                if (nextPlace) setMapTarget(nextPlace.position);
                setRouteCoordinates([]);
              }}
            >
              <option value="">Choose destination</option>
              {places.map((place) => <option key={place.id} value={place.id} disabled={sourceId !== "current" && sourceId === place.id}>{place.name}</option>)}
            </select>

            <div className="destination-card">
              <span className="destination-icon">
                {destination ? getEmoji(destination) : "📍"}
              </span>
              <div>
                <small>Selected destination</small>
                <strong>
                  {destination ? destination.name : "No destination selected"}
                </strong>
              </div>
            </div>
            {destination && (
              <button className="button button-light full-width secondary-action" onClick={() => openBuildingDetails(destination)}>
                🏢 View building details & floors
              </button>
            )}

            <button
              className="button button-primary full-width"
              onClick={startNavigation}
              disabled={!destination || !sourcePosition || loadingRoute}
            >
              {loadingRoute ? "Finding route..." : "🚶 Start Navigation"}
            </button>

            {destination && (
              <button
                className="button button-light full-width secondary-action"
                onClick={() =>
                  openGoogleMaps(destination.position, sourcePosition)
                }
              >
                🌐 Open in Google Maps
              </button>
            )}

            <div className="status-message" role="status">
              <span className="status-dot" />
              <span>
                {status || "Select a place to see it on the map."}
              </span>
            </div>

            {currentLocation && (
              <div className="gps-confirmation">
                <span>🟢</span> GPS available{gpsAccuracy ? ` · ±${Math.round(gpsAccuracy)} m` : ""}{liveTracking ? " · live tracking" : ""}
              </div>
            )}
          </section>

          {isAdmin && (
            <section className="panel admin-panel">
              <div className="section-heading">
                <div>
                  <h2>Admin Tools</h2>
                  <p>Manage locations on this browser.</p>
                </div>
                <span className="heading-icon">🛠️</span>
              </div>

              <button
                className="button button-primary full-width"
                onClick={startAddLocation}
              >
                ➕ Add Location
              </button>

              {addingLocation && (
                <div className="admin-form">
                  <h3>New location</h3>
                  <label htmlFor="new-place-name">Location name</label>
                  <input
                    id="new-place-name"
                    value={newLocationName}
                    onChange={(event) =>
                      setNewLocationName(event.target.value)
                    }
                    placeholder="e.g. Computer Lab"
                  />

                  <label htmlFor="new-place-emoji">Marker emoji</label>
                  <input
                    id="new-place-emoji"
                    value={newLocationEmoji}
                    onChange={(event) =>
                      setNewLocationEmoji(event.target.value)
                    }
                    maxLength={8}
                    placeholder="📍"
                  />

                  <p className="form-help">
                    Click the map to set the location.
                  </p>

                  {newLocationPosition && (
                    <p className="coordinate-text">
                      {newLocationPosition[0].toFixed(6)},{" "}
                      {newLocationPosition[1].toFixed(6)}
                    </p>
                  )}

                  <div className="form-actions">
                    <button
                      className="button button-primary"
                      onClick={saveNewLocation}
                    >
                      Save
                    </button>
                    <button
                      className="button button-light"
                      onClick={() => {
                        setAddingLocation(false);
                        setNewLocationPosition(null);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="admin-route-editor">
                <h3>🧭 Edit outdoor walking route</h3>
                <p className="form-help">Choose the start and destination, click the outdoor map to add waypoints in order, then save. This custom path is stored in this browser.</p>
                <label>Route source</label>
                <select className="route-select" value={outdoorRouteSource} onChange={(event) => setOutdoorRouteSource(event.target.value)}>
                  <option value="current">My current location (GPS)</option>
                  {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
                </select>
                <label>Route destination</label>
                <select className="route-select" value={outdoorRouteDestination} onChange={(event) => setOutdoorRouteDestination(event.target.value)}>
                  <option value="">Choose destination</option>
                  {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
                </select>
                {!editingOutdoorRoute ? (
                  <button className="button button-light full-width" onClick={beginOutdoorRouteEdit}>✏️ Draw / replace outdoor route</button>
                ) : (
                  <>
                    <p className="coordinate-text">{outdoorRouteDraft.length} waypoint(s) added</p>
                    <div className="form-actions">
                      <button className="button button-primary" onClick={saveOutdoorRoute}>Save route</button>
                      <button className="button button-light" onClick={() => { setEditingOutdoorRoute(false); setOutdoorRouteDraft([]); }}>Cancel</button>
                    </div>
                  </>
                )}
                {outdoorRoutes.map((route) => <div className="saved-route-row" key={route.id}><span>{places.find((place) => place.id === route.sourceId)?.name || (route.sourceId === "current" ? "My location" : route.sourceId)} → {places.find((place) => place.id === route.destinationId)?.name || route.destinationId}</span><button className="icon-button" title="Delete custom route" onClick={() => setOutdoorRoutes((previous) => previous.filter((item) => item.id !== route.id))}>🗑️</button></div>)}
              </div>

              <div className="admin-location-list">
                <h3>Edit locations</h3>

                {places.map((place) => (
                  <div className="admin-place" key={place.id}>
                    {editingId === place.id ? (
                      <div className="edit-form">
                        <input
                          value={editName}
                          onChange={(event) =>
                            setEditName(event.target.value)
                          }
                          aria-label="Location name"
                        />

                        <input
                          value={editEmoji}
                          onChange={(event) =>
                            setEditEmoji(event.target.value)
                          }
                          maxLength={8}
                          aria-label="Location emoji"
                        />

                        <div className="form-actions">
                          <button
                            className="button button-primary small-button"
                            onClick={() => saveEdit(place.id)}
                          >
                            Save
                          </button>
                          <button
                            className="button button-light small-button"
                            onClick={() => setEditingId("")}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <span className="admin-place-emoji">
                          {getEmoji(place)}
                        </span>

                        <span className="admin-place-name">
                          {place.name}
                        </span>

                        <button
                          className="icon-button"
                          title="Edit location"
                          onClick={() => beginEdit(place)}
                        >
                          ✏️
                        </button>

                        <button
                          className="icon-button"
                          title="Delete location"
                          onClick={() => deletePlace(place)}
                          disabled={place.id === ENTRANCE_ID}
                        >
                          🗑️
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>

              <div className="admin-data-actions">
                <button
                  className="button button-light full-width"
                  onClick={exportLocations}
                >
                  📤 Export locations
                </button>

                <label className="button button-light full-width import-label">
                  📥 Import locations
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={importLocations}
                    hidden
                  />
                </label>

                <button
                  className="button button-light full-width"
                  onClick={restoreDefaults}
                >
                  ♻️ Restore defaults
                </button>

                <button
                  className="button button-danger full-width"
                  onClick={logoutAdmin}
                >
                  Log out
                </button>
              </div>
            </section>
          )}
          <section className="panel streetview-panel">
            <div className="section-heading">
              <div>
                <h2>🌐 360° Street View</h2>
                <p>Explore a ground-level panorama near a campus location.</p>
              </div>
            </div>
            <button
              className="button button-light full-width"
              type="button"
              onClick={() => {
                const selected = places.find((place) => place.id === destinationId);
                if (selected) {
                  setStreetViewCoordinates(`${selected.position[0]},${selected.position[1]}`);
                  setStatus(`Street View coordinates set to ${selected.name}.`);
                } else {
                  setStatus("Choose a campus location first, then use this button.");
                }
              }}
            >
              Use selected campus location
            </button>
            <label className="streetview-label" htmlFor="streetview-coordinates">Location coordinates</label>
            <input
              id="streetview-coordinates"
              className="search-input"
              value={streetViewCoordinates}
              onChange={(event) => setStreetViewCoordinates(event.target.value)}
              placeholder="13.14835,80.19162"
            />
            <p className="streetview-help">Use latitude,longitude. Google opens the closest available panorama; campus interiors may not have coverage.</p>
            <button
              className="button button-primary full-width secondary-action"
              onClick={() => {
                const [lat, lng] = streetViewCoordinates.split(",").map((value) => value.trim());
                if (lat && lng && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Number(lat) >= -90 && Number(lat) <= 90 && Number(lng) >= -180 && Number(lng) <= 180) {
                  window.open(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${encodeURIComponent(`${lat},${lng}`)}`, "_blank", "noopener,noreferrer");
                } else {
                  window.alert("Enter valid coordinates as latitude,longitude. Example: 13.14835,80.19162");
                }
              }}
            >
              Open 360° View in Google Maps ↗
            </button>
            <details className="streetview-embed-details">
              <summary>Show panorama inside this app (API key required)</summary>
              <label className="streetview-label" htmlFor="streetview-api-key">Google Maps Embed API key</label>
              <input
                id="streetview-api-key"
                className="search-input"
                type="password"
                value={streetViewApiKey}
                onChange={(event) => setStreetViewApiKey(event.target.value)}
                placeholder="Paste your API key"
                autoComplete="off"
              />
              <p className="streetview-help">Enable Maps Embed API in Google Cloud and restrict the key to your website. The key is kept only in page memory, not saved in localStorage.</p>
              {streetViewApiKey.trim() && (() => {
                const [lat, lng] = streetViewCoordinates.split(",").map((value) => value.trim());
                if (!lat || !lng || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng)) || Number(lat) < -90 || Number(lat) > 90 || Number(lng) < -180 || Number(lng) > 180) return <p className="streetview-help">Enter valid coordinates to load the panorama.</p>;
                const embedUrl = `https://www.google.com/maps/embed/v1/streetview?key=${encodeURIComponent(streetViewApiKey.trim())}&location=${encodeURIComponent(`${lat},${lng}`)}&source=outdoor`;
                return <iframe className="streetview-frame" title="Google Street View 360 degree panorama" src={embedUrl} loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />;
              })()}
            </details>
          </section>
        </aside>

        <section className="map-section">
          <div className="map-heading">
            <div>
              <h2>Campus Map</h2>
              <p>
                <span className="map-live-dot" />
                Interactive map · {places.length} marked locations
              </p>
            </div>

            <div className="map-actions">
              <button className="button button-light" onClick={() => setMapStyle((style) => style === "street" ? "satellite" : "street")}>
                {mapStyle === "street" ? "🛰️ Satellite View" : "🗺️ Street View"}
              </button>
              <button className="button button-light" onClick={() => setMapTarget(CAMPUS)}>
                🎯 View Campus
              </button>
            </div>
          </div>

          {addingLocation && isAdmin && (
            <div className="map-instruction">
              📌 Click the map to place your new location.
            </div>
          )}

          <div className="map-frame">
            <MapContainer
              center={CAMPUS}
              zoom={17}
              scrollWheelZoom
              className="campus-map"
            >
              {mapStyle === "satellite" ? (
                <TileLayer
                  attribution='Imagery © Esri, Maxar, Earthstar Geographics'
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  maxZoom={19}
                />
              ) : (
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  maxNativeZoom={19}
                />
              )}

              <MapController target={mapTarget} />

              <MapClickHandler
                enabled={isAdmin && (addingLocation || editingOutdoorRoute)}
                onChoose={(position) => {
                  if (editingOutdoorRoute) {
                    setOutdoorRouteDraft((previous) => [...previous, position]);
                    setStatus(`Outdoor route waypoint ${outdoorRouteDraft.length + 1} added.`);
                    return;
                  }
                  setNewLocationPosition(position);
                  setMapTarget(position);
                  setStatus(`New location position selected: ${position[0].toFixed(6)}, ${position[1].toFixed(6)}`);
                }}
              />

              {places.map((place) => (
                <Marker
                  key={place.id}
                  position={place.position}
                  icon={createBuildingIcon(
                    getEmoji(place),
                    place.id === destinationId
                  )}
                  eventHandlers={{
                    click: () => {
                      if (!(addingLocation && isAdmin) && !(editingOutdoorRoute && isAdmin)) {
                        selectPlace(place);
                        openBuildingDetails(place);
                      }
                    },
                  }}
                >
                  <Popup>
                    <div className="map-popup">
                      <div className="popup-title">
                        <span>{getEmoji(place)}</span>
                        <strong>{place.name}</strong>
                      </div>

                      <p>
                        {place.position[0].toFixed(6)},{" "}
                        {place.position[1].toFixed(6)}
                      </p>

                      <button
                        className="popup-button"
                        onClick={() => selectPlace(place)}
                      >
                        Choose destination
                      </button>
                      <button className="popup-button popup-button-light" onClick={() => openBuildingDetails(place)}>
                        Building details & floors
                      </button>

                      {!indoorMode && (
                        <button
                          className="popup-button popup-button-light"
                          onClick={() =>
                            openGoogleMaps(place.position, currentLocation)
                          }
                        >
                          Open Google Maps
                        </button>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}

              {currentLocation && (
                <Marker
                  position={currentLocation}
                  icon={userLocationIcon}
                  zIndexOffset={1000}
                >
                  <Popup>📍 Your current location</Popup>
                </Marker>
              )}

              {newLocationPosition && addingLocation && (
                <Marker position={newLocationPosition}>
                  <Popup>New location position</Popup>
                </Marker>
              )}

              {routeCoordinates.length > 0 && (
                <Polyline
                  positions={routeCoordinates}
                  pathOptions={{
                    color: "#2475e8",
                    weight: 6,
                    opacity: 0.9,
                  }}
                />
              )}
              {outdoorRoutes.map((route) => <Polyline key={`saved-${route.id}`} positions={route.points} pathOptions={{ color: "#15936b", weight: 4, opacity: 0.75, dashArray: "8 7" }} />)}
              {outdoorRouteDraft.length > 0 && <Polyline positions={outdoorRouteDraft} pathOptions={{ color: "#e67e22", weight: 5, dashArray: "5 7" }} />}
              {outdoorRouteDraft.map((point, index) => <Marker key={`route-point-${index}`} position={point}><Popup>Outdoor waypoint {index + 1}</Popup></Marker>)}
            </MapContainer>
          </div>

          <div className="map-legend">
            <span>
              <span className="legend-symbol">📍</span> Campus places
            </span>
            <span>
              <span className="legend-dot legend-user" /> Your location
            </span>
            <span>
              <span className="legend-line" /> Walking route
            </span>
          </div>

          {routeCoordinates.length > 0 && (
            <section className="route-summary panel">
              <div><span>🚶</span><div><small>Walking distance</small><strong>{formatDistance(routeMeters)}</strong></div></div>
              <div><span>⏱️</span><div><small>Estimated time</small><strong>{formatWalkingTime(routeMeters)}</strong></div></div>
              <p>Estimate based on the mapped route and an average walking speed; actual time may vary.</p>
            </section>
          )}

          {buildingDetails && (
            <div className="building-modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) { setBuildingDetails(null); setActiveFloor(null); } }}>
              <section className={`building-modal ${activeFloor ? "floor-plan-modal" : ""}`} role="dialog" aria-modal="true" aria-label={`${buildingDetails.name} details`}>
                <div className="building-modal-header">
                  <div><span className="place-emoji">{getEmoji(buildingDetails)}</span><div><h2>{activeFloor ? `${buildingDetails.name} · ${activeFloor.name}` : buildingDetails.name}</h2><p>{activeFloor ? "Sample indoor floor plan" : "Building directory and floor selection"}</p></div></div>
                  <button className="icon-button" onClick={() => { setBuildingDetails(null); setActiveFloor(null); }}>✕</button>
                </div>
                {!activeFloor ? (
                  <>
                    <p className="building-description">{buildingDetails.description || "No building description added yet."}</p>
                    <button className="button button-primary full-width" onClick={() => { selectPlace(buildingDetails); setBuildingDetails(null); }}>📍 Use this building as destination</button>
                    <h3>Choose a floor</h3>
                    <div className="floor-choice-grid">
                      {(buildingDetails.floors || sampleFloors(buildingDetails)).map((floor) => <button className="floor-choice" key={floor.id} onClick={() => setActiveFloor(floor)}><span>🧭</span><strong>{floor.name}</strong><small>{floor.rooms.length} listed rooms / areas</small><b>Open floor map →</b></button>)}
                    </div>
                    {isAdmin && <div className="building-admin-editor"><h3>Edit building details & structure</h3><label>Description</label><textarea value={floorEditDescription} onChange={(event) => setFloorEditDescription(event.target.value)} rows={2} /><label>Floor names (one per line)</label><textarea value={floorEditNames} onChange={(event) => setFloorEditNames(event.target.value)} rows={3} /><label>Rooms for each floor (comma-separated; same line order as floors)</label><textarea value={floorEditRooms} onChange={(event) => setFloorEditRooms(event.target.value)} rows={4} /><button className="button button-primary full-width" onClick={saveBuildingStructure}>Save building structure</button><p className="form-help">This edits the sample directory. For accurate navigation, replace sample room names and floor plans with verified campus information.</p></div>}
                  </>
                ) : (
                  <>
                    <div className="floor-map-note">White canvas · black architectural shapes. Choose a tool, then click or drag to place it. Select and drag any shape to move it.</div>
                    {isAdmin && <div className="floor-drawing-toolbar">
                      {!floorDrawMode ? <button className="button button-primary" onClick={() => startEditingFloorPlan(activeFloor)}>✏️ Edit floor layout</button> : <>
                        <div className="shape-tool-row">
                          {[['select','↖ Select / move'],['rectangle','▭ Rectangle'],['square','□ Square'],['circle','○ Circle'],['semicircle','◐ Semicircle'],['triangle','△ Triangle'],['steps','▤ Steps'],['line','／ Line']].map(([tool,label]) => <button key={tool} className={`button ${floorTool===tool?'button-primary':'button-light'}`} onClick={() => setFloorTool(tool)}>{label}</button>)}
                        </div>
                        <div className="shape-size-controls">
                          <label>Width <input type="number" min="10" max="760" value={floorShapeSize.width} onChange={(e)=>setFloorShapeSize(v=>({...v,width:Math.max(10,Math.min(760,Number(e.target.value)||10))}))}/></label>
                          <label>Height <input type="number" min="10" max="480" value={floorShapeSize.height} onChange={(e)=>setFloorShapeSize(v=>({...v,height:Math.max(10,Math.min(480,Number(e.target.value)||10))}))}/></label>
                          <label className="zoom-control">Zoom <button className="button button-light" onClick={()=>setFloorZoom(z=>Math.max(.5,+(z-.25).toFixed(2)))}>−</button><strong>{Math.round(floorZoom*100)}%</strong><button className="button button-light" onClick={()=>setFloorZoom(z=>Math.min(2.5,+(z+.25).toFixed(2)))}>+</button><button className="button button-light" onClick={()=>setFloorZoom(1)}>Reset</button></label>
                        </div>
                        <div className="shape-tool-row">
                          <button className="button button-light" onClick={()=>{setFloorShapes(a=>a.slice(0,-1));setFloorWallLines(a=>a.slice(0,-1));}}>Undo</button>
                          <button className="button button-light" onClick={()=>{setFloorShapes([]);setFloorWallLines([]);}}>Clear layout</button>
                          <button className="button button-primary" onClick={saveFloorDrawing}>Save floor layout</button>
                          <button className="button button-light" onClick={()=>{setFloorDrawMode(false);setFloorWallDraft(null);setFloorShapeDrag(null);}}>Cancel</button>
                        </div>
                      </>}
                    </div>}
                    <div className={`floor-map-canvas ${floorDrawMode ? "floor-map-drawing" : ""}`}><svg viewBox={`0 0 ${800/floorZoom} ${520/floorZoom}`} role="img" aria-label={`${activeFloor.name} floor plan`} onClick={(event)=>event.stopPropagation()} onDoubleClick={(event)=>{event.preventDefault();event.stopPropagation();}} onPointerDown={floorDrawMode ? (event)=>{
                      event.preventDefault(); event.stopPropagation(); if(event.button!==0)return;
                      const point=floorCanvasPoint(event); event.currentTarget.setPointerCapture(event.pointerId);
                      const target=event.target.closest?.('[data-shape-index]');
                      if(floorTool==='select' && target){const idx=Number(target.getAttribute('data-shape-index'));setFloorShapeDrag({index:idx,start:point,origin:floorShapes[idx]});return;}
                      if(floorTool==='select')return;
                      const shape={type:floorTool,x:point.x,y:point.y,width:floorTool==='square'?Math.min(floorShapeSize.width,floorShapeSize.height):floorShapeSize.width,height:floorTool==='square'?Math.min(floorShapeSize.width,floorShapeSize.height):floorShapeSize.height};
                      setFloorShapes(items=>[...items,shape]); setFloorShapeDrag({index:floorShapes.length,start:point,origin:shape});
                    }:undefined} onPointerMove={floorDrawMode?(event)=>{if(!floorShapeDrag)return;const p=floorCanvasPoint(event);const dx=p.x-floorShapeDrag.start.x,dy=p.y-floorShapeDrag.start.y;setFloorShapes(items=>items.map((shape,i)=>i===floorShapeDrag.index?{...shape,x:Math.max(0,Math.min(800-shape.width,floorShapeDrag.origin.x+dx)),y:Math.max(0,Math.min(520-shape.height,floorShapeDrag.origin.y+dy))}:shape));}:undefined} onPointerUp={floorDrawMode?(event)=>{event.preventDefault();event.stopPropagation();setFloorShapeDrag(null);}:undefined} onPointerCancel={floorDrawMode?()=>setFloorShapeDrag(null):undefined}>
                      <rect x="0" y="0" width="800" height="520" fill="white" />
                      {!floorDrawMode && !(activeFloor.walls||[]).length && !(activeFloor.shapes||[]).length && <g stroke="#111" strokeWidth="7" fill="none"><rect x="20" y="20" width="760" height="480"/><path d="M20 170 H280 M20 330 H280 M280 20 V500 M280 170 H520 M520 20 V330 M280 330 H780 M520 170 H780 M650 330 V500"/></g>}
                      {(floorDrawMode?floorWallLines:(activeFloor.walls||[])).map((wall,index)=><line key={`wall-${index}`} x1={wall.x1} y1={wall.y1} x2={wall.x2} y2={wall.y2} stroke="#111" strokeWidth="7" strokeLinecap="square"/>)}
                      {(floorDrawMode?floorShapes:(activeFloor.shapes||[])).map((shape,index)=>{const x=shape.x,y=shape.y,w=shape.width||120,h=shape.height||80;const common={key:`shape-${index}`, 'data-shape-index':index, fill:'white',stroke:'#111',strokeWidth:5,vectorEffect:'non-scaling-stroke'};if(shape.type==='circle')return <circle {...common} cx={x+w/2} cy={y+h/2} r={Math.min(w,h)/2}/>;if(shape.type==='semicircle')return <path {...common} d={`M ${x} ${y+h/2} A ${w/2} ${h/2} 0 0 1 ${x+w} ${y+h/2} L ${x} ${y+h/2} Z`}/>;if(shape.type==='triangle')return <polygon {...common} points={`${x+w/2},${y} ${x+w},${y+h} ${x},${y+h}`}/>;if(shape.type==='steps')return <path {...common} d={`M${x} ${y+h} L${x} ${y+h*.75} L${x+w*.25} ${y+h*.75} L${x+w*.25} ${y+h*.5} L${x+w*.5} ${y+h*.5} L${x+w*.5} ${y+h*.25} L${x+w*.75} ${y+h*.25} L${x+w*.75} ${y} L${x+w} ${y} L${x+w} ${y+h} Z`}/>;if(shape.type==='line')return <line {...common} x1={x} y1={y} x2={x+w} y2={y+h} fill="none"/>;return <rect {...common} x={x} y={y} width={w} height={h}/>;})}
                      {!floorDrawMode && !(activeFloor.walls||[]).length && !(activeFloor.shapes||[]).length && <text x="400" y="260" textAnchor="middle" fontSize="18" fill="#111">SAMPLE FLOOR PLAN</text>}
                    </svg></div>
                    <h3>Rooms and areas</h3><div className="room-chip-list">{(activeFloor.rooms || []).map((room, index) => <button key={`${room}-${index}`} className="room-chip" onClick={() => setStatus(`${room} selected in ${buildingDetails.name}, ${activeFloor.name}. Exact room routing needs a verified floor plan.`)}>{room}</button>)}</div>
                    <p className="form-help">This is an illustrative floor plan, not a verified architectural drawing. Confirm room locations and accessible corridors before using it for real navigation.</p>
                    <button className="button button-light full-width" onClick={() => setActiveFloor(null)}>← Back to building floors</button>
                  </>
                )}
              </section>
            </div>
          )}

          {adminOpen && (
            <section className="panel login-panel">
              {!isAdmin ? (
                <>
                  <div className="section-heading">
                    <div>
                      <h2>🔐 Administrator Login</h2>
                      <p>Sign in to manage campus locations.</p>
                    </div>
                  </div>

                  <form onSubmit={loginAdmin} className="login-form">
                    <label htmlFor="admin-username">Username</label>
                    <input
                      id="admin-username"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      autoComplete="username"
                      required
                    />

                    <label htmlFor="admin-password">Password</label>
                    <input
                      id="admin-password"
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      autoComplete="current-password"
                      required
                    />

                    {loginError && (
                      <p className="login-error">{loginError}</p>
                    )}

                    <div className="form-actions">
                      <button
                        className="button button-primary"
                        type="submit"
                      >
                        Log in
                      </button>
                      <button
                        className="button button-light"
                        type="button"
                        onClick={() => {
                          setAdminOpen(false);
                          setLoginError("");
                        }}
                      >
                        Close
                      </button>
                    </div>

                    <p className="form-help">
                      Demo login only. This client-side check is not secure
                      authentication for a publicly deployed app.
                    </p>
                  </form>
                </>
              ) : (
                <div className="section-heading">
                  <div>
                    <h2>🛠️ Administrator access enabled</h2>
                    <p>
                      The location management tools are available in the
                      sidebar.
                    </p>
                  </div>
                  <button
                    className="button button-light"
                    onClick={() => setAdminOpen(false)}
                  >
                    Close
                  </button>
                </div>
              )}
            </section>
          )}

          <footer className="app-footer">
            <span>🧭 Smart Campus Navigation</span>
            <span>{mapStyle === "satellite" ? "Satellite imagery © Esri and imagery providers" : "Map data © OpenStreetMap contributors"}</span>
          </footer>
        </section>
      </main>
    </div>
  );
}
