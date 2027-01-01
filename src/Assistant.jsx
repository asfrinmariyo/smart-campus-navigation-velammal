import React, { useState } from "react";

const TAMIL = { "நூலகம்": "library", "அரங்கம்": "auditorium", "விடுதி": "hostel", "அலுவலகம்": "office", "உணவகம்": "canteen", "கழிப்பறை": "washroom", "நுழைவாயில்": "entrance" };
const SKIP = new Set("where is the a an to how do i reach find nearest show shortest route can room campus block me".split(" "));

// Edit distance, for typo tolerance
function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

function findPlace(query, places, here) {
  let q = query.toLowerCase();
  Object.entries(TAMIL).forEach(([ta, en]) => { q = q.replaceAll(ta, ` ${en} `); });
  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !SKIP.has(w));
  const scored = places.map((place) => {
    const text = [place.name, place.category, place.department, place.room, place.keywords, ...(place.floors || []).flatMap((f) => f.rooms)].flat().join(" ").toLowerCase().split(/[^a-z0-9]+/);
    const score = words.filter((w) => text.some((t) => t === w || (w.length > 3 && !/\d/.test(w) && distance(w, t) <= 1))).length;
    return { place, score };
  });
  const best = Math.max(0, ...scored.map((s) => s.score));
  if (!best) return null;
  const matches = scored.filter((s) => s.score === best).map((s) => s.place);
  const gap = (p) => Math.hypot(p.position[0] - here[0], p.position[1] - here[1]);
  if (here) matches.sort((a, b) => gap(a) - gap(b));
  return matches[0];
}

export default function Assistant({ places, here, onPick }) {
  const [text, setText] = useState("");
  const [lang, setLang] = useState("en-IN");
  const [reply, setReply] = useState("");

  function say(message) {
    setReply(message);
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(message);
    u.lang = lang;
    window.speechSynthesis.speak(u);
  }

  function ask(query) {
    const place = findPlace(query, places, here);
    const ta = lang === "ta-IN";
    if (!place) return say(ta ? "அந்த இடம் தரவில் இல்லை." : "I don't have that place in the campus data.");
    onPick(place);
    say(ta ? `${place.name} தேர்ந்தெடுக்கப்பட்டது. வழி தேடப்படுகிறது.` : `${place.name} selected. Looking for a route.`);
  }

  function listen() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return setReply("Voice input isn't supported here. Please type.");
    const r = new Recognition();
    r.lang = lang;
    r.onresult = (e) => { const heard = e.results[0][0].transcript; setText(heard); ask(heard); };
    r.onerror = () => setReply("Couldn't hear you. Check microphone permission or type.");
    r.start();
    setReply("Listening…");
  }

  return (
    <section className="panel">
      <h2>Campus assistant</h2>
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input className="search-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Where is the library?" aria-label="Ask the assistant" />
        <button className="button button-primary">Ask</button>{" "}
        <button type="button" className="button button-light" onClick={listen}>🎤 Speak</button>{" "}
        <button type="button" className="button button-light" onClick={() => window.speechSynthesis?.cancel()}>Stop voice</button>{" "}
        <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language">
          <option value="en-IN">English</option>
          <option value="ta-IN">தமிழ்</option>
        </select>
      </form>
      <p aria-live="polite">{reply}</p>
    </section>
  );
}
