const { useState, useEffect, useMemo } = React;

const FONTS = `
@import url('https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
`;

const MUSCLE_GROUPS = ["Chest", "Back", "Quads", "Hamstrings", "Glutes", "Shoulders", "Biceps", "Triceps", "Calves", "Abs"];

// Approximate, widely-cited weekly set landmarks for hypertrophy (MV / MEV / MAV band / MRV).
// These are population averages synthesized from dose-response literature (e.g. Schoenfeld et al.
// meta-analyses, RP-style volume frameworks). Individual recovery capacity varies substantially —
// treat as a starting reference, not a prescription.
const LANDMARKS = {
  Chest:      { mv: 4, mev: 8,  mavLow: 12, mavHigh: 20, mrv: 22 },
  Back:       { mv: 6, mev: 10, mavLow: 14, mavHigh: 25, mrv: 30 },
  Quads:      { mv: 6, mev: 8,  mavLow: 12, mavHigh: 18, mrv: 20 },
  Hamstrings: { mv: 3, mev: 6,  mavLow: 10, mavHigh: 16, mrv: 20 },
  Glutes:     { mv: 0, mev: 4,  mavLow: 8,  mavHigh: 16, mrv: 20 },
  Shoulders:  { mv: 6, mev: 8,  mavLow: 16, mavHigh: 22, mrv: 26 },
  Biceps:     { mv: 4, mev: 6,  mavLow: 12, mavHigh: 20, mrv: 26 },
  Triceps:    { mv: 4, mev: 6,  mavLow: 10, mavHigh: 18, mrv: 22 },
  Calves:     { mv: 6, mev: 8,  mavLow: 12, mavHigh: 20, mrv: 25 },
  Abs:        { mv: 0, mev: 6,  mavLow: 10, mavHigh: 20, mrv: 25 },
};

// User's 16-week Push / Pull / Full split. Rep ranges tightened toward 6-10 for hypertrophy
// per user preference; a few exercises kept slightly outside that band for joint/technique reasons
// (see notes in the Research tab).
const PROGRAM = {
  Push: [
    { name: "Leaning Cable Lateral Raise", muscleGroup: "Shoulders", targetSets: 3, repRange: "8-10", rest: "60-90 sec" },
    { name: "Machine Chest Press", muscleGroup: "Chest", targetSets: 3, repRange: "6-10", rest: "2 min" },
    { name: "Face Pull", muscleGroup: "Shoulders", targetSets: 2, repRange: "8-10", rest: "60-90 sec" },
    { name: "Overhead Cable Triceps Extension", muscleGroup: "Triceps", targetSets: 3, repRange: "8-10", rest: "60-90 sec" },
    { name: "Bayesian Curl", muscleGroup: "Biceps", targetSets: 3, repRange: "8-10", rest: "60-90 sec" },
    { name: "Heel Elevated Barbell Squat", muscleGroup: "Quads", targetSets: 2, repRange: "6-10", rest: "2-3 min" },
    { name: "Cable Crunch", muscleGroup: "Abs", targetSets: 2, repRange: "8-10", rest: "60 sec" },
  ],
  Pull: [
    { name: "Chest Supported T-Bar Row", muscleGroup: "Back", targetSets: 3, repRange: "6-10", rest: "2 min" },
    { name: "Wide Grip Pull-Up", muscleGroup: "Back", targetSets: 3, repRange: "6-10", rest: "2 min" },
    { name: "Dumbbell Lateral Raise", muscleGroup: "Shoulders", targetSets: 2, repRange: "8-10", rest: "60-90 sec" },
    { name: "Hammer Curl", muscleGroup: "Biceps", targetSets: 3, repRange: "8-10", rest: "60-90 sec" },
    { name: "Cable Pressdown", muscleGroup: "Triceps", targetSets: 3, repRange: "8-10", rest: "60-90 sec" },
    { name: "Trap Bar Deadlift", muscleGroup: "Hamstrings", targetSets: 2, repRange: "6-8", rest: "2-3 min" },
    { name: "Hanging Leg Raise", muscleGroup: "Abs", targetSets: 2, repRange: "8-10", rest: "60 sec" },
  ],
  Full: [
    { name: "Cable Y-Raise", muscleGroup: "Shoulders", targetSets: 3, repRange: "8-10", rest: "60-90 sec" },
    { name: "Incline Dumbbell Press", muscleGroup: "Chest", targetSets: 3, repRange: "6-10", rest: "2 min" },
    { name: "Wide Grip Cable Row", muscleGroup: "Back", targetSets: 3, repRange: "8-10", rest: "2 min" },
    { name: "Incline Dumbbell Curl", muscleGroup: "Biceps", targetSets: 3, repRange: "8-10", rest: "60-90 sec" },
    { name: "Dual Cable Cross-Body Triceps Extension", muscleGroup: "Triceps", targetSets: 3, repRange: "8-10", rest: "60-90 sec" },
    { name: "Box Jump", muscleGroup: "Quads", targetSets: 3, repRange: "3-5", rest: "90-120 sec" },
    { name: "Hanging Leg Raise", muscleGroup: "Abs", targetSets: 2, repRange: "8-10", rest: "60 sec" },
  ],
};

const COMMON_EXERCISES = [
  "Barbell Bench Press", "Incline Dumbbell Press", "Overhead Press", "Barbell Row",
  "Pull-Up", "Lat Pulldown", "Back Squat", "Romanian Deadlift", "Leg Press",
  "Leg Curl", "Hip Thrust", "Lateral Raise", "Barbell Curl", "Tricep Pushdown",
  "Calf Raise", "Cable Crunch", "Deadlift", "Dumbbell Row", "Chest Fly",
];

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

function toISODate(d) { return new Date(d).toISOString().slice(0, 10); }

function getWeekKey(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const day = (d.getDay() + 6) % 7; // Monday = 0
  const monday = new Date(d);
  monday.setDate(d.getDate() - day);
  return toISODate(monday);
}

function lastNWeekStarts(n) {
  const arr = [];
  let d = new Date(getWeekKey(toISODate(new Date())) + "T00:00:00");
  for (let i = 0; i < n; i++) {
    arr.unshift(toISODate(d));
    d.setDate(d.getDate() - 7);
  }
  return arr;
}

function epley1RM(weight, reps) {
  if (!weight || !reps) return 0;
  return weight * (1 + reps / 30);
}

function volumeOfEntry(e) { return e.sets.reduce((s, st) => s + st.weight * st.reps, 0); }
function setsCountOfEntry(e) { return e.sets.length; }

function lastPerformanceFor(entries, exerciseName) {
  const matches = entries.filter((e) => e.exercise === exerciseName).sort((a, b) => (a.date < b.date ? 1 : -1));
  return matches[0] || null;
}

function zoneForSets(mg, sets) {
  const l = LANDMARKS[mg];
  if (sets < l.mev) return { label: sets < l.mv ? "Below maintenance" : "Below growth threshold", color: "#8B939B" };
  if (sets <= l.mavHigh) return { label: "In adaptive range", color: "#6B9B6E" };
  if (sets <= l.mrv) return { label: "Near recoverable ceiling", color: "#C9A227" };
  return { label: "Over recoverable ceiling", color: "#B5533C" };
}

// ---- Storage (localStorage; synchronous, no publish step, no artifact gating) ----
function storageGet(key) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? null : { value: v };
  } catch (e) {
    return null;
  }
}
function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return { value };
  } catch (e) {
    console.error("Storage error", e);
    return null;
  }
}

// ---- Icons (hand-rolled, lucide-style, so the app has zero npm dependencies) ----
function Icon({ children, size = 16, color = "currentColor", strokeWidth = 2, style, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      className={className} style={style}>
      {children}
    </svg>
  );
}
const PlusIcon = (p) => <Icon {...p}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></Icon>;
const MinusIcon = (p) => <Icon {...p}><line x1="5" y1="12" x2="19" y2="12" /></Icon>;
const XIcon = (p) => <Icon {...p}><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></Icon>;
const CheckIcon = (p) => <Icon {...p}><polyline points="20 6 9 17 4 12" /></Icon>;
const ChevronDownIcon = (p) => <Icon {...p}><polyline points="6 9 12 15 18 9" /></Icon>;
const ChevronUpIcon = (p) => <Icon {...p}><polyline points="18 15 12 9 6 15" /></Icon>;
const Trash2Icon = (p) => (
  <Icon {...p}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </Icon>
);
const PencilIcon = (p) => <Icon {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></Icon>;
const RepeatIcon = (p) => (
  <Icon {...p}>
    <polyline points="17 1 21 5 17 9" />
    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <polyline points="7 23 3 19 7 15" />
    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
  </Icon>
);
const DownloadIcon = (p) => (
  <Icon {...p}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </Icon>
);
const UploadIcon = (p) => (
  <Icon {...p}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </Icon>
);
const TrendingUpIcon = (p) => <Icon {...p}><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></Icon>;
const FlameIcon = (p) => <Icon {...p}><path d="M12 2c2 3 5 6 5 10a5 5 0 0 1-10 0c0-1.5.7-2.6 1.3-3.6.3 1 .9 1.6.9 1.6-.4-2.4.8-4.4 2.8-8z" /></Icon>;
const CalendarIcon = (p) => (
  <Icon {...p}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </Icon>
);
const BarChart3Icon = (p) => <Icon {...p}><line x1="12" y1="20" x2="12" y2="10" /><line x1="18" y1="20" x2="18" y2="4" /><line x1="6" y1="20" x2="6" y2="16" /></Icon>;
const BookOpenIcon = (p) => (
  <Icon {...p}>
    <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2Z" />
    <path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7Z" />
  </Icon>
);
const DumbbellIcon = (p) => (
  <Icon {...p}>
    <rect x="1.5" y="9" width="3" height="6" rx="1" />
    <rect x="19.5" y="9" width="3" height="6" rx="1" />
    <rect x="6" y="7" width="2" height="10" rx="1" />
    <rect x="16" y="7" width="2" height="10" rx="1" />
    <line x1="8" y1="12" x2="16" y2="12" />
  </Icon>
);

// ---- Charts (hand-rolled SVG, no chart library dependency) ----
function buildLinePath(data, key, xScale, yScale) {
  let d = "";
  let started = false;
  data.forEach((row, i) => {
    const v = row[key];
    if (v === null || v === undefined) { started = false; return; }
    const x = xScale(i);
    const y = yScale(v);
    d += (started ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1) + " ";
    started = true;
  });
  return d.trim();
}

function LineChartSVG({ data, series, height = 180, xKey }) {
  const width = 640;
  const padding = { top: 10, right: 14, bottom: 24, left: 38 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const n = data.length;
  const allVals = series.flatMap((s) => data.map((d) => d[s.key]).filter((v) => v !== null && v !== undefined));
  const minV = Math.min(0, ...(allVals.length ? allVals : [0]));
  const maxV = (allVals.length ? Math.max(...allVals) : 1) * 1.1 || 1;
  const xScale = (i) => (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const yScale = (v) => innerH - ((v - minV) / (maxV - minV || 1)) * innerH;
  const yTickVals = Array.from({ length: 5 }, (_, i) => minV + ((maxV - minV) * i) / 4);
  const tickStep = Math.max(1, Math.ceil(n / 6));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none">
      <g transform={`translate(${padding.left},${padding.top})`}>
        {yTickVals.map((v, i) => (
          <g key={i}>
            <line x1={0} x2={innerW} y1={yScale(v)} y2={yScale(v)} stroke="#2C3238" strokeDasharray="3 3" />
            <text x={-8} y={yScale(v)} textAnchor="end" dominantBaseline="middle" fontSize="10" fill="#8B939B">{Math.round(v)}</text>
          </g>
        ))}
        {data.map((d, i) => (i % tickStep === 0 ? (
          <text key={i} x={xScale(i)} y={innerH + 16} textAnchor="middle" fontSize="10" fill="#8B939B">{d[xKey]}</text>
        ) : null))}
        {series.map((s) => (
          <path key={s.key} d={buildLinePath(data, s.key, xScale, yScale)} fill="none" stroke={s.color} strokeWidth={2} />
        ))}
      </g>
    </svg>
  );
}

function BarChartSVG({ data, xKey, dataKey, height = 180, refLines = [] }) {
  const width = 640;
  const padding = { top: 10, right: 34, bottom: 24, left: 34 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const n = data.length;
  const maxV = Math.max(1, ...data.map((d) => d[dataKey]), ...refLines.map((r) => r.value)) * 1.15;
  const yScale = (v) => innerH - (v / maxV) * innerH;
  const bandW = innerW / n;
  const barW = Math.max(2, bandW * 0.6);
  const yTickVals = Array.from({ length: 5 }, (_, i) => (maxV * i) / 4);
  const tickStep = Math.max(1, Math.ceil(n / 6));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none">
      <g transform={`translate(${padding.left},${padding.top})`}>
        {yTickVals.map((v, i) => (
          <g key={i}>
            <line x1={0} x2={innerW} y1={yScale(v)} y2={yScale(v)} stroke="#2C3238" strokeDasharray="3 3" />
            <text x={-8} y={yScale(v)} textAnchor="end" dominantBaseline="middle" fontSize="10" fill="#8B939B">{Math.round(v)}</text>
          </g>
        ))}
        {data.map((d, i) => (
          <rect key={i} x={i * bandW + (bandW - barW) / 2} y={yScale(d[dataKey])} width={barW}
            height={Math.max(0, innerH - yScale(d[dataKey]))} fill="#C9A227" rx={2} />
        ))}
        {data.map((d, i) => (i % tickStep === 0 ? (
          <text key={i} x={i * bandW + bandW / 2} y={innerH + 16} textAnchor="middle" fontSize="10" fill="#8B939B">{d[xKey]}</text>
        ) : null))}
        {refLines.map((r, i) => (
          <g key={i}>
            <line x1={0} x2={innerW} y1={yScale(r.value)} y2={yScale(r.value)} stroke={r.color} strokeDasharray="4 3" />
            <text x={innerW + 4} y={yScale(r.value)} dominantBaseline="middle" fontSize="10" fill={r.color}>{r.label}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}

function TrainingLog() {
  const [entries, setEntries] = useState(() => {
    const res = storageGet("entries");
    return res && res.value ? JSON.parse(res.value) : [];
  });
  const [sessionNotes, setSessionNotes] = useState(() => {
    const res = storageGet("sessionNotes");
    return res && res.value ? JSON.parse(res.value) : [];
  });
  const [tab, setTab] = useState("log");

  const [form, setForm] = useState({
    exercise: "", muscleGroup: "Chest", weight: "", reps: "", sets: "1", rir: "", date: toISODate(new Date()),
  });

  function persist(next) {
    setEntries(next);
    storageSet("entries", JSON.stringify(next));
  }

  function persistNotes(next) {
    setSessionNotes(next);
    storageSet("sessionNotes", JSON.stringify(next));
  }

  function addEntry(e) {
    e.preventDefault();
    if (!form.exercise.trim() || !form.weight || !form.reps || !form.sets) return;
    const setCount = parseInt(form.sets, 10);
    const entry = {
      id: uid(),
      date: form.date,
      exercise: form.exercise.trim(),
      muscleGroup: form.muscleGroup,
      dayType: null,
      week: null,
      swappedFrom: null,
      sets: Array.from({ length: setCount }, () => ({ weight: parseFloat(form.weight), reps: parseInt(form.reps, 10) })),
      rir: form.rir === "" ? null : parseFloat(form.rir),
    };
    persist([entry, ...entries]);
    setForm((f) => ({ ...f, exercise: "", weight: "", reps: "", sets: "1", rir: "" }));
  }

  function logSession(newEntries, note) {
    persist([...newEntries, ...entries]);
    if (note) persistNotes([note, ...sessionNotes]);
  }

  function updateEntry(id, updated) {
    persist(entries.map((en) => (en.id === id ? { ...en, ...updated } : en)));
  }

  function deleteEntry(id) {
    persist(entries.filter((en) => en.id !== id));
  }

  function handleExport() {
    const res = storageGet("programStart");
    const programStart = res ? res.value : null;
    const payload = { exportedAt: new Date().toISOString(), entries, sessionNotes, programStart };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `training-log-backup-${toISODate(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleExportCSV() {
    const rows = [["Date", "Day", "Week", "Exercise", "Muscle Group", "Swapped From", "Set #", "Weight", "Reps"]];
    [...entries].sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((e) => {
      e.sets.forEach((st, i) => {
        rows.push([e.date, e.dayType || "", e.week || "", e.exercise, e.muscleGroup, e.swappedFrom || "", i + 1, st.weight, st.reps]);
      });
    });
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `training-log-${toISODate(new Date())}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async function handleImport(file) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const ok = window.confirm("Import will replace your current log with this backup. Continue?");
      if (!ok) return;
      if (Array.isArray(data.entries)) persist(data.entries);
      if (Array.isArray(data.sessionNotes)) persistNotes(data.sessionNotes);
      if (data.programStart) storageSet("programStart", data.programStart);
    } catch (e) {
      console.error("Import failed", e);
      window.alert("Couldn't read that file — make sure it's a training log backup JSON.");
    }
  }

  // ---- Derived metrics ----
  const stats = useMemo(() => {
    const todayKey = getWeekKey(toISODate(new Date()));
    const weekEntries = entries.filter((e) => getWeekKey(e.date) === todayKey);
    const weekVolume = weekEntries.reduce((s, e) => s + volumeOfEntry(e), 0);
    const weekSets = weekEntries.reduce((s, e) => s + setsCountOfEntry(e), 0);

    const dates = [...new Set(entries.map((e) => e.date))].sort();
    let streak = 0;
    let cursor = new Date();
    for (;;) {
      const key = toISODate(cursor);
      if (dates.includes(key)) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else if (key === toISODate(new Date())) {
        cursor.setDate(cursor.getDate() - 1);
      } else break;
    }

    const setsByMuscle = {};
    MUSCLE_GROUPS.forEach((mg) => (setsByMuscle[mg] = 0));
    weekEntries.forEach((e) => (setsByMuscle[e.muscleGroup] += setsCountOfEntry(e)));

    const byDate = {};
    entries.forEach((e) => {
      byDate[e.date] = (byDate[e.date] || 0) + volumeOfEntry(e);
    });
    const volumeSeries = Object.entries(byDate)
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .slice(-56)
      .map(([date, volume]) => ({
        date: date.slice(5),
        volume: Math.round(volume),
      }));

    const bestByExercise = {};
    entries.forEach((e) => {
      e.sets.forEach((st) => {
        const est = epley1RM(st.weight, st.reps);
        if (!bestByExercise[e.exercise] || est > bestByExercise[e.exercise]) bestByExercise[e.exercise] = est;
      });
    });

    const swapMap = {};
    entries.forEach((e) => {
      if (e.swappedFrom) {
        const key = `${e.swappedFrom}→${e.exercise}`;
        if (!swapMap[key]) swapMap[key] = { from: e.swappedFrom, to: e.exercise, count: 0, lastDate: e.date };
        swapMap[key].count += 1;
        if (e.date > swapMap[key].lastDate) swapMap[key].lastDate = e.date;
      }
    });
    const swapHistory = Object.values(swapMap).sort((a, b) => (a.lastDate < b.lastDate ? 1 : -1));

    const weekStarts = lastNWeekStarts(12);
    const weeklyByMuscle = {};
    MUSCLE_GROUPS.forEach((mg) => {
      weeklyByMuscle[mg] = weekStarts.map((ws) => ({
        week: ws.slice(5),
        sets: entries
          .filter((e) => e.muscleGroup === mg && getWeekKey(e.date) === ws)
          .reduce((s, e) => s + setsCountOfEntry(e), 0),
      }));
    });

    return { weekVolume, weekSets, streak, setsByMuscle, volumeSeries, totalSessions: dates.length, bestByExercise, swapHistory, weeklyByMuscle };
  }, [entries]);

  const recoveryTrend = useMemo(
    () =>
      [...sessionNotes]
        .sort((a, b) => (a.date < b.date ? -1 : 1))
        .slice(-30)
        .map((n) => ({ date: n.date.slice(5), sleep: n.sleep, energy: n.energy, soreness: n.soreness })),
    [sessionNotes]
  );

  const recentEntries = useMemo(
    () => [...entries].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 12),
    [entries]
  );

  return (
    <div style={{ background: "#14171A", minHeight: "100vh", color: "#E8E6E0", fontFamily: "'Inter', sans-serif" }}>
      <style>{FONTS}</style>

      <header style={{ borderBottom: "1px solid #2C3238" }} className="px-5 pt-6 pb-4 sticky top-0 z-10">
        <div style={{ background: "#14171A" }}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <DumbbellIcon size={20} color="#C9A227" />
              <h1 style={{ fontFamily: "'Oswald', sans-serif", letterSpacing: "0.02em" }} className="text-2xl uppercase font-semibold">
                Ledger
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleExport} title="Export backup (JSON)" style={{ color: "#8B939B" }}>
                <DownloadIcon size={16} />
              </button>
              <label style={{ color: "#8B939B" }} className="cursor-pointer">
                <UploadIcon size={16} />
                <input
                  type="file" accept="application/json"
                  onChange={(e) => { if (e.target.files[0]) handleImport(e.target.files[0]); e.target.value = ""; }}
                  className="hidden"
                />
              </label>
            </div>
          </div>
          <p style={{ color: "#8B939B" }} className="text-sm">Volume-tracked training log, cross-referenced to hypertrophy research.</p>

          <nav className="flex gap-1 mt-4">
            {[
              { id: "log", label: "Log", icon: PlusIcon },
              { id: "dashboard", label: "Dashboard", icon: BarChart3Icon },
              { id: "research", label: "Research", icon: BookOpenIcon },
            ].map(({ id, label, icon: TabIcon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                style={{
                  background: tab === id ? "#22262B" : "transparent",
                  color: tab === id ? "#E8E6E0" : "#8B939B",
                  border: tab === id ? "1px solid #C9A227" : "1px solid transparent",
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors"
              >
                <TabIcon size={14} />
                {label}
              </button>
            ))}
          </nav>
          <button onClick={handleExportCSV} style={{ color: "#4A7A8C" }} className="text-xs underline mt-2">
            Export CSV
          </button>
        </div>
      </header>

      <main className="px-5 py-5 max-w-2xl mx-auto pb-16">
        {tab === "log" && (
          <LogTab
            form={form}
            setForm={setForm}
            addEntry={addEntry}
            recentEntries={recentEntries}
            deleteEntry={deleteEntry}
            updateEntry={updateEntry}
            entries={entries}
            logSession={logSession}
            recentNotes={sessionNotes.slice(0, 5)}
          />
        )}
        {tab === "dashboard" && <DashboardTab stats={stats} recoveryTrend={recoveryTrend} />}
        {tab === "research" && <ResearchTab stats={stats} />}
      </main>
    </div>
  );
}

function Card({ children, style }) {
  return (
    <div style={{ background: "#1B1F23", border: "1px solid #2C3238", borderRadius: 8, ...style }} className="p-4">
      {children}
    </div>
  );
}

function initSessionInputs(day) {
  const obj = {};
  PROGRAM[day].forEach((ex) => {
    obj[ex.name] = Array.from({ length: ex.targetSets }, () => ({ weight: "", reps: "" }));
  });
  return obj;
}

function daysBetween(aISO, bISO) {
  const a = new Date(aISO + "T00:00:00");
  const b = new Date(bISO + "T00:00:00");
  return Math.round((b - a) / 86400000);
}

function autoWeekFor(startDate) {
  if (!startDate) return 1;
  const days = daysBetween(startDate, toISODate(new Date()));
  return Math.min(16, Math.max(1, Math.floor(days / 7) + 1));
}

function loadOrInitProgramStart() {
  const res = storageGet("programStart");
  if (res && res.value) return res.value;
  const start = toISODate(new Date());
  storageSet("programStart", start);
  return start;
}

function GuidedSession({ entries, logSession }) {
  const [day, setDay] = useState("Push");
  const [programStart, setProgramStart] = useState(loadOrInitProgramStart);
  const [week, setWeek] = useState(() => autoWeekFor(programStart));
  const [weekTouched, setWeekTouched] = useState(false);
  const [date, setDate] = useState(toISODate(new Date()));
  const [inputs, setInputs] = useState(() => initSessionInputs("Push"));
  const [swaps, setSwaps] = useState({});
  const [editingSwap, setEditingSwap] = useState(null);
  const [sleep, setSleep] = useState("");
  const [energy, setEnergy] = useState("");
  const [soreness, setSoreness] = useState("");
  const [note, setNote] = useState("");
  const [justLogged, setJustLogged] = useState(false);

  // Keep the date fresh: snap to today whenever this session regains focus (e.g. opened the next day).
  useEffect(() => {
    function refreshDate() {
      setDate(toISODate(new Date()));
      if (programStart && !weekTouched) setWeek(autoWeekFor(programStart));
    }
    document.addEventListener("visibilitychange", refreshDate);
    return () => document.removeEventListener("visibilitychange", refreshDate);
  }, [programStart, weekTouched]);

  function resetSplit() {
    const today = toISODate(new Date());
    setProgramStart(today);
    setWeek(1);
    setWeekTouched(false);
    setDate(today);
    storageSet("programStart", today);
  }

  function changeDay(d) {
    setDay(d);
    setInputs(initSessionInputs(d));
    setSwaps({});
    setEditingSwap(null);
    setJustLogged(false);
    setDate(toISODate(new Date()));
  }

  function updateSet(exerciseName, idx, field, value) {
    setInputs((prev) => {
      const next = { ...prev, [exerciseName]: [...prev[exerciseName]] };
      next[exerciseName][idx] = { ...next[exerciseName][idx], [field]: value };
      return next;
    });
  }

  function addSetRow(exerciseName) {
    setInputs((prev) => ({ ...prev, [exerciseName]: [...prev[exerciseName], { weight: "", reps: "" }] }));
  }

  function removeSetRow(exerciseName, idx) {
    setInputs((prev) => ({ ...prev, [exerciseName]: prev[exerciseName].filter((_, i) => i !== idx) }));
  }

  function handleLogSession() {
    const newEntries = [];
    PROGRAM[day].forEach((ex) => {
      const filledSets = inputs[ex.name]
        .filter((st) => st.weight !== "" && st.reps !== "")
        .map((st) => ({ weight: parseFloat(st.weight), reps: parseInt(st.reps, 10) }));
      if (filledSets.length > 0) {
        const swapName = (swaps[ex.name] || "").trim();
        newEntries.push({
          id: uid(), date,
          exercise: swapName || ex.name,
          muscleGroup: ex.muscleGroup,
          dayType: day, week, sets: filledSets, rir: null,
          swappedFrom: swapName ? ex.name : null,
        });
      }
    });
    if (newEntries.length === 0) return;
    const hasNote = sleep !== "" || energy !== "" || soreness !== "" || note.trim() !== "";
    const noteRecord = hasNote
      ? {
          id: uid(), date, dayType: day, week,
          sleep: sleep === "" ? null : parseInt(sleep, 10),
          energy: energy === "" ? null : parseInt(energy, 10),
          soreness: soreness === "" ? null : parseInt(soreness, 10),
          note: note.trim(),
        }
      : null;
    logSession(newEntries, noteRecord);
    setInputs(initSessionInputs(day));
    setSwaps({});
    setEditingSwap(null);
    setSleep(""); setEnergy(""); setSoreness(""); setNote("");
    setJustLogged(true);
    setTimeout(() => setJustLogged(false), 2500);
  }

  return (
    <Card>
      <div className="flex items-center justify-between mb-3">
        <h2 style={{ fontFamily: "'Oswald', sans-serif" }} className="text-sm uppercase tracking-wide">Today's session</h2>
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0" }}
            className="rounded px-2 py-1 text-xs outline-none focus:border-[#C9A227]"
          />
          {date !== toISODate(new Date()) && (
            <button
              onClick={() => setDate(toISODate(new Date()))}
              style={{ color: "#4A7A8C" }}
              className="text-xs underline"
            >
              Today
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-1 mb-1">
        {Object.keys(PROGRAM).map((d) => (
          <button
            key={d}
            onClick={() => changeDay(d)}
            style={{
              background: day === d ? "#C9A227" : "#14171A",
              color: day === d ? "#14171A" : "#8B939B",
              border: "1px solid " + (day === d ? "#C9A227" : "#2C3238"),
            }}
            className="flex-1 py-1.5 rounded text-sm font-semibold"
          >
            {d}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between mb-4 mt-2">
        <div className="flex items-center gap-2">
          <span style={{ color: "#8B939B" }} className="text-xs uppercase tracking-wide">Week</span>
          <input
            type="number" min="1" max="16" value={week}
            onChange={(e) => { setWeekTouched(true); setWeek(parseInt(e.target.value || "1", 10)); }}
            style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0", fontFamily: "'JetBrains Mono', monospace", width: 50 }}
            className="rounded px-2 py-1 text-sm outline-none focus:border-[#C9A227]"
          />
          <span style={{ color: "#8B939B" }} className="text-xs">of 16</span>
        </div>
        <button onClick={resetSplit} style={{ color: "#B5533C" }} className="text-xs underline">
          Reset split (start Wk 1 today)
        </button>
      </div>
      {programStart && (
        <p style={{ color: "#8B939B" }} className="text-xs -mt-3 mb-4">
          Program started {programStart} · week auto-advances from that date.
        </p>
      )}

      <div className="flex flex-col gap-3">
        {PROGRAM[day].map((ex) => {
          const swapName = (swaps[ex.name] || "").trim();
          const effectiveName = swapName || ex.name;
          const last = lastPerformanceFor(entries, effectiveName);
          const isEditingSwap = editingSwap === ex.name;
          return (
            <div key={ex.name} style={{ borderTop: "1px solid #2C3238" }} className="pt-3">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium">{effectiveName}</p>
                    <button onClick={() => setEditingSwap(isEditingSwap ? null : ex.name)} style={{ color: "#8B939B" }}>
                      <RepeatIcon size={12} />
                    </button>
                  </div>
                  <p style={{ color: "#8B939B" }} className="text-xs mt-0.5">
                    {swapName && <span style={{ color: "#4A7A8C" }}>swapped from {ex.name} · </span>}
                    {ex.muscleGroup} · {ex.targetSets} × {ex.repRange} · rest {ex.rest}
                  </p>
                </div>
              </div>
              {isEditingSwap && (
                <input
                  autoFocus
                  value={swaps[ex.name] || ""}
                  onChange={(e) => setSwaps((prev) => ({ ...prev, [ex.name]: e.target.value }))}
                  onBlur={() => setEditingSwap(null)}
                  placeholder={`Swap for ${ex.name}`}
                  style={{ background: "#14171A", border: "1px solid #C9A227", color: "#E8E6E0" }}
                  className="w-full mt-2 rounded px-2 py-1.5 text-sm outline-none"
                />
              )}
              {last && (
                <p style={{ color: "#4A7A8C", fontFamily: "'JetBrains Mono', monospace" }} className="text-xs mt-1">
                  Last: {last.sets.map((st) => `${st.weight}×${st.reps}`).join(", ")}
                </p>
              )}
              <div className="flex flex-col gap-1.5 mt-2">
                {inputs[ex.name].map((st, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span style={{ color: "#8B939B", width: 16 }} className="text-xs">{idx + 1}</span>
                    <input
                      type="number" step="any" min="0" placeholder="wt"
                      value={st.weight}
                      onChange={(e) => updateSet(ex.name, idx, "weight", e.target.value)}
                      style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0", fontFamily: "'JetBrains Mono', monospace" }}
                      className="w-20 rounded px-2 py-1.5 text-sm outline-none focus:border-[#C9A227]"
                    />
                    <span style={{ color: "#8B939B" }} className="text-xs">×</span>
                    <input
                      type="number" min="0" placeholder="reps"
                      value={st.reps}
                      onChange={(e) => updateSet(ex.name, idx, "reps", e.target.value)}
                      style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0", fontFamily: "'JetBrains Mono', monospace" }}
                      className="w-20 rounded px-2 py-1.5 text-sm outline-none focus:border-[#C9A227]"
                    />
                    {inputs[ex.name].length > 1 && (
                      <button onClick={() => removeSetRow(ex.name, idx)} style={{ color: "#8B939B" }}>
                        <MinusIcon size={13} />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  onClick={() => addSetRow(ex.name)}
                  style={{ color: "#4A7A8C" }}
                  className="flex items-center gap-1 text-xs w-fit mt-0.5"
                >
                  <PlusIcon size={12} /> Add set
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ borderTop: "1px solid #2C3238" }} className="pt-3 mt-3">
        <p style={{ color: "#8B939B" }} className="text-xs uppercase tracking-wide mb-2">How are you feeling? (optional)</p>
        <div className="grid grid-cols-3 gap-2 mb-2">
          {[
            { key: "sleep", label: "Sleep", val: sleep, set: setSleep },
            { key: "energy", label: "Energy", val: energy, set: setEnergy },
            { key: "soreness", label: "Soreness", val: soreness, set: setSoreness },
          ].map(({ key, label, val, set }) => (
            <div key={key}>
              <label style={{ color: "#8B939B" }} className="text-xs">{label} (1-5)</label>
              <input
                type="number" min="1" max="5" value={val}
                onChange={(e) => set(e.target.value)}
                style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0", fontFamily: "'JetBrains Mono', monospace" }}
                className="w-full mt-1 rounded px-2 py-1.5 text-sm outline-none focus:border-[#C9A227]"
              />
            </div>
          ))}
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Notes (e.g. left shoulder tight, slept poorly)"
          style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0" }}
          className="w-full rounded px-3 py-2 text-sm outline-none focus:border-[#C9A227]"
        />
      </div>

      <button
        onClick={handleLogSession}
        style={{ background: "#C9A227", color: "#14171A" }}
        className="w-full mt-4 py-2.5 rounded text-sm font-semibold"
      >
        {justLogged ? "Logged ✓" : "Log session"}
      </button>
    </Card>
  );
}

function LogTab({ form, setForm, addEntry, recentEntries, deleteEntry, updateEntry, entries, logSession, recentNotes }) {
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const volumePreview =
    form.weight && form.reps && form.sets
      ? Math.round(parseFloat(form.weight) * parseInt(form.reps || 0, 10) * parseInt(form.sets || 0, 10))
      : 0;

  return (
    <div className="flex flex-col gap-4">
      <GuidedSession entries={entries} logSession={logSession} />

      <button
        onClick={() => setShowQuickAdd((v) => !v)}
        style={{ color: "#8B939B" }}
        className="flex items-center gap-1.5 text-xs uppercase tracking-wide"
      >
        {showQuickAdd ? <ChevronUpIcon size={14} /> : <ChevronDownIcon size={14} />}
        Quick add (off-program exercise)
      </button>

      {showQuickAdd && (
      <Card>
        <form onSubmit={addEntry} className="flex flex-col gap-3">
          <div>
            <label style={{ color: "#8B939B" }} className="text-xs uppercase tracking-wide">Exercise</label>
            <input
              list="exercise-options"
              value={form.exercise}
              onChange={(e) => setForm((f) => ({ ...f, exercise: e.target.value }))}
              placeholder="e.g. Barbell Bench Press"
              style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0" }}
              className="w-full mt-1 rounded px-3 py-2 text-sm outline-none focus:border-[#C9A227]"
              required
            />
            <datalist id="exercise-options">
              {COMMON_EXERCISES.map((ex) => <option key={ex} value={ex} />)}
            </datalist>
          </div>

          <div>
            <label style={{ color: "#8B939B" }} className="text-xs uppercase tracking-wide">Muscle group</label>
            <select
              value={form.muscleGroup}
              onChange={(e) => setForm((f) => ({ ...f, muscleGroup: e.target.value }))}
              style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0" }}
              className="w-full mt-1 rounded px-3 py-2 text-sm outline-none focus:border-[#C9A227]"
            >
              {MUSCLE_GROUPS.map((mg) => <option key={mg} value={mg}>{mg}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[
              { key: "weight", label: "Weight" },
              { key: "reps", label: "Reps" },
              { key: "sets", label: "Sets" },
              { key: "rir", label: "RIR" },
            ].map(({ key, label }) => (
              <div key={key}>
                <label style={{ color: "#8B939B" }} className="text-xs uppercase tracking-wide">{label}</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={form[key]}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                  style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0", fontFamily: "'JetBrains Mono', monospace" }}
                  className="w-full mt-1 rounded px-2 py-2 text-sm outline-none focus:border-[#C9A227]"
                  required={key !== "rir"}
                />
              </div>
            ))}
          </div>

          <div>
            <label style={{ color: "#8B939B" }} className="text-xs uppercase tracking-wide">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0" }}
              className="w-full mt-1 rounded px-3 py-2 text-sm outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span style={{ color: "#8B939B", fontFamily: "'JetBrains Mono', monospace" }} className="text-xs">
              Volume: <span style={{ color: "#C9A227" }}>{volumePreview.toLocaleString()} lb</span>
            </span>
            <button
              type="submit"
              style={{ background: "#C9A227", color: "#14171A" }}
              className="flex items-center gap-1.5 px-4 py-2 rounded text-sm font-semibold"
            >
              <PlusIcon size={15} /> Add set
            </button>
          </div>
        </form>
      </Card>
      )}

      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 style={{ color: "#8B939B" }} className="text-xs uppercase tracking-wide">Recent entries</h2>
        </div>
        {recentEntries.length === 0 && (
          <Card><p style={{ color: "#8B939B" }} className="text-sm">No sets logged yet. Add your first one above.</p></Card>
        )}
        <div className="flex flex-col gap-2">
          {recentEntries.map((en) =>
            editingId === en.id ? (
              <EntryEditForm
                key={en.id}
                entry={en}
                onCancel={() => setEditingId(null)}
                onSave={(updated) => { updateEntry(en.id, updated); setEditingId(null); }}
              />
            ) : (
              <div key={en.id} style={{ background: "#1B1F23", border: "1px solid #2C3238", borderRadius: 8 }} className="p-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{en.exercise}</p>
                  <p style={{ color: "#8B939B" }} className="text-xs mt-0.5">
                    {en.muscleGroup} · {en.date}{en.dayType ? ` · ${en.dayType} day` : ""}{en.swappedFrom ? ` · swapped from ${en.swappedFrom}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#4A7A8C" }} className="text-sm">
                    {en.sets.map((st) => `${st.weight}×${st.reps}`).join(", ")}
                  </span>
                  <button onClick={() => setEditingId(en.id)} style={{ color: "#8B939B" }}>
                    <PencilIcon size={14} />
                  </button>
                  <button onClick={() => deleteEntry(en.id)} style={{ color: "#8B939B" }}>
                    <Trash2Icon size={15} />
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {recentNotes && recentNotes.length > 0 && (
        <div>
          <h2 style={{ color: "#8B939B" }} className="text-xs uppercase tracking-wide mb-2">Recovery log</h2>
          <div className="flex flex-col gap-2">
            {recentNotes.map((n) => (
              <div key={n.id} style={{ background: "#1B1F23", border: "1px solid #2C3238", borderRadius: 8 }} className="p-3">
                <div className="flex items-center justify-between">
                  <span style={{ color: "#8B939B" }} className="text-xs">{n.date}{n.dayType ? ` · ${n.dayType}` : ""}</span>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#4A7A8C" }} className="text-xs">
                    {n.sleep != null ? `Sleep ${n.sleep}` : ""}{n.energy != null ? ` · Energy ${n.energy}` : ""}{n.soreness != null ? ` · Soreness ${n.soreness}` : ""}
                  </span>
                </div>
                {n.note && <p className="text-sm mt-1">{n.note}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function EntryEditForm({ entry, onCancel, onSave }) {
  const [exercise, setExercise] = useState(entry.exercise);
  const [muscleGroup, setMuscleGroup] = useState(entry.muscleGroup);
  const [date, setDate] = useState(entry.date);
  const [sets, setSets] = useState(entry.sets.map((s) => ({ weight: String(s.weight), reps: String(s.reps) })));

  function updateRow(idx, field, value) {
    setSets((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
  }
  function addRow() {
    setSets((prev) => [...prev, { weight: "", reps: "" }]);
  }
  function removeRow(idx) {
    setSets((prev) => prev.filter((_, i) => i !== idx));
  }
  function save() {
    const cleaned = sets.filter((s) => s.weight !== "" && s.reps !== "").map((s) => ({ weight: parseFloat(s.weight), reps: parseInt(s.reps, 10) }));
    if (cleaned.length === 0 || !exercise.trim()) return;
    onSave({ exercise: exercise.trim(), muscleGroup, date, sets: cleaned });
  }

  return (
    <div style={{ background: "#1B1F23", border: "1px solid #C9A227", borderRadius: 8 }} className="p-3 flex flex-col gap-2">
      <input
        value={exercise}
        onChange={(e) => setExercise(e.target.value)}
        style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0" }}
        className="w-full rounded px-2 py-1.5 text-sm outline-none focus:border-[#C9A227]"
      />
      <div className="flex gap-2">
        <select
          value={muscleGroup}
          onChange={(e) => setMuscleGroup(e.target.value)}
          style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0" }}
          className="flex-1 rounded px-2 py-1.5 text-sm outline-none focus:border-[#C9A227]"
        >
          {MUSCLE_GROUPS.map((mg) => <option key={mg} value={mg}>{mg}</option>)}
        </select>
        <input
          type="date" value={date} onChange={(e) => setDate(e.target.value)}
          style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0" }}
          className="rounded px-2 py-1.5 text-sm outline-none focus:border-[#C9A227]"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        {sets.map((s, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <span style={{ color: "#8B939B", width: 16 }} className="text-xs">{idx + 1}</span>
            <input
              type="number" step="any" min="0" value={s.weight}
              onChange={(e) => updateRow(idx, "weight", e.target.value)}
              style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0", fontFamily: "'JetBrains Mono', monospace" }}
              className="w-20 rounded px-2 py-1.5 text-sm outline-none focus:border-[#C9A227]"
            />
            <span style={{ color: "#8B939B" }} className="text-xs">×</span>
            <input
              type="number" min="0" value={s.reps}
              onChange={(e) => updateRow(idx, "reps", e.target.value)}
              style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0", fontFamily: "'JetBrains Mono', monospace" }}
              className="w-20 rounded px-2 py-1.5 text-sm outline-none focus:border-[#C9A227]"
            />
            {sets.length > 1 && (
              <button onClick={() => removeRow(idx)} style={{ color: "#8B939B" }}><MinusIcon size={13} /></button>
            )}
          </div>
        ))}
        <button onClick={addRow} style={{ color: "#4A7A8C" }} className="flex items-center gap-1 text-xs w-fit">
          <PlusIcon size={12} /> Add set
        </button>
      </div>
      <div className="flex items-center justify-end gap-2 mt-1">
        <button onClick={onCancel} style={{ color: "#8B939B" }} className="flex items-center gap-1 text-xs px-2 py-1">
          <XIcon size={13} /> Cancel
        </button>
        <button onClick={save} style={{ background: "#C9A227", color: "#14171A" }} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded font-semibold">
          <CheckIcon size={13} /> Save
        </button>
      </div>
    </div>
  );
}

function DashboardTab({ stats, recoveryTrend }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <StatCard icon={TrendingUpIcon} label="Week volume" value={`${Math.round(stats.weekVolume).toLocaleString()}`} unit="lb" />
        <StatCard icon={CalendarIcon} label="Week sets" value={stats.weekSets} unit="sets" />
        <StatCard icon={FlameIcon} label="Day streak" value={stats.streak} unit="days" />
      </div>

      <Card>
        <h2 style={{ fontFamily: "'Oswald', sans-serif" }} className="text-sm uppercase tracking-wide mb-3">Volume over time</h2>
        {stats.volumeSeries.length > 1 ? (
          <LineChartSVG data={stats.volumeSeries} xKey="date" height={180} series={[{ key: "volume", color: "#C9A227" }]} />
        ) : (
          <p style={{ color: "#8B939B" }} className="text-sm">Log a few sessions to see your trend.</p>
        )}
      </Card>

      <Card>
        <h2 style={{ fontFamily: "'Oswald', sans-serif" }} className="text-sm uppercase tracking-wide mb-1">This week vs. volume landmarks</h2>
        <p style={{ color: "#8B939B" }} className="text-xs mb-3">Weekly sets per muscle group against research-derived MEV–MAV–MRV zones.</p>
        <div className="flex flex-col gap-3">
          {MUSCLE_GROUPS.map((mg) => (
            <LandmarkGauge key={mg} muscleGroup={mg} sets={stats.setsByMuscle[mg]} />
          ))}
        </div>
      </Card>

      <MuscleTrendChart weeklyByMuscle={stats.weeklyByMuscle} />

      {recoveryTrend && recoveryTrend.length > 1 && (
        <Card>
          <h2 style={{ fontFamily: "'Oswald', sans-serif" }} className="text-sm uppercase tracking-wide mb-3">Sleep, energy & soreness</h2>
          <LineChartSVG
            data={recoveryTrend}
            xKey="date"
            height={160}
            series={[
              { key: "sleep", color: "#4A7A8C" },
              { key: "energy", color: "#6B9B6E" },
              { key: "soreness", color: "#B5533C" },
            ]}
          />
          <div className="flex gap-3 mt-2">
            <span style={{ color: "#4A7A8C" }} className="text-xs">— Sleep</span>
            <span style={{ color: "#6B9B6E" }} className="text-xs">— Energy</span>
            <span style={{ color: "#B5533C" }} className="text-xs">— Soreness</span>
          </div>
        </Card>
      )}

      {stats.swapHistory && stats.swapHistory.length > 0 && (
        <Card>
          <h2 style={{ fontFamily: "'Oswald', sans-serif" }} className="text-sm uppercase tracking-wide mb-3">Exercise swaps</h2>
          <div className="flex flex-col gap-2">
            {stats.swapHistory.map((s, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span>{s.from} → <span style={{ color: "#C9A227" }}>{s.to}</span></span>
                <span style={{ color: "#8B939B", fontFamily: "'JetBrains Mono', monospace" }} className="text-xs">{s.count}× · last {s.lastDate}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {Object.keys(stats.bestByExercise).length > 0 && (
        <Card>
          <h2 style={{ fontFamily: "'Oswald', sans-serif" }} className="text-sm uppercase tracking-wide mb-3">Estimated 1RM (Epley)</h2>
          <div className="flex flex-col gap-2">
            {Object.entries(stats.bestByExercise).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([ex, val]) => (
              <div key={ex} className="flex items-center justify-between text-sm">
                <span>{ex}</span>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#4A7A8C" }}>{Math.round(val)} lb</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function MuscleTrendChart({ weeklyByMuscle }) {
  const [muscle, setMuscle] = useState("Chest");
  const l = LANDMARKS[muscle];
  const data = weeklyByMuscle[muscle];
  const hasData = data.some((d) => d.sets > 0);

  return (
    <Card>
      <div className="flex items-center justify-between mb-3">
        <h2 style={{ fontFamily: "'Oswald', sans-serif" }} className="text-sm uppercase tracking-wide">Weekly sets trend</h2>
        <select
          value={muscle}
          onChange={(e) => setMuscle(e.target.value)}
          style={{ background: "#14171A", border: "1px solid #2C3238", color: "#E8E6E0" }}
          className="rounded px-2 py-1 text-xs outline-none focus:border-[#C9A227]"
        >
          {MUSCLE_GROUPS.map((mg) => <option key={mg} value={mg}>{mg}</option>)}
        </select>
      </div>
      {hasData ? (
        <BarChartSVG
          data={data}
          xKey="week"
          dataKey="sets"
          height={180}
          refLines={[
            { value: l.mev, color: "#6B9B6E", label: "MEV" },
            { value: l.mrv, color: "#B5533C", label: "MRV" },
          ]}
        />
      ) : (
        <p style={{ color: "#8B939B" }} className="text-sm">No {muscle.toLowerCase()} sets logged in the last 12 weeks yet.</p>
      )}
    </Card>
  );
}

function StatCard({ icon: StatIcon, label, value, unit }) {
  return (
    <Card style={{ padding: 12 }}>
      <StatIcon size={14} color="#C9A227" />
      <p style={{ fontFamily: "'JetBrains Mono', monospace" }} className="text-lg font-semibold mt-1.5">{value}</p>
      <p style={{ color: "#8B939B" }} className="text-xs">{label}</p>
    </Card>
  );
}

function LandmarkGauge({ muscleGroup, sets }) {
  const l = LANDMARKS[muscleGroup];
  const scaleMax = l.mrv * 1.3;
  const zone = zoneForSets(muscleGroup, sets);
  const pct = (v) => Math.min(100, (v / scaleMax) * 100);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium">{muscleGroup}</span>
        <span style={{ color: zone.color, fontFamily: "'JetBrains Mono', monospace" }} className="text-xs">
          {sets} sets · {zone.label}
        </span>
      </div>
      <div style={{ background: "#14171A", borderRadius: 4, height: 8, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", left: `${pct(l.mev)}%`, width: `${pct(l.mavHigh) - pct(l.mev)}%`, top: 0, bottom: 0, background: "#2C3D2D" }} />
        <div style={{ position: "absolute", left: `${pct(l.mavHigh)}%`, width: `${pct(l.mrv) - pct(l.mavHigh)}%`, top: 0, bottom: 0, background: "#3A3324" }} />
        <div style={{ position: "absolute", left: 0, width: `${Math.min(pct(sets), 100)}%`, top: 0, bottom: 0, background: zone.color, opacity: 0.9 }} />
      </div>
    </div>
  );
}

function ResearchTab() {
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <h2 style={{ fontFamily: "'Oswald', sans-serif" }} className="text-sm uppercase tracking-wide mb-2">How this app reads your data</h2>
        <p style={{ color: "#8B939B" }} className="text-sm leading-relaxed">
          The dashboard compares your weekly set count per muscle group against MV, MEV, MAV, and MRV —
          the volume landmarks used across dose-response hypertrophy research (notably Schoenfeld's
          meta-analyses and Renaissance Periodization's applied framework). Below MEV you're likely
          maintaining, not growing. Between MEV and MRV is the productive zone. Past MRV, added sets
          tend to cost more recovery than they return in growth.
        </p>
      </Card>

      <Card>
        <h2 style={{ fontFamily: "'Oswald', sans-serif" }} className="text-sm uppercase tracking-wide mb-2">Key findings this app leans on</h2>
        <ul style={{ color: "#8B939B" }} className="text-sm leading-relaxed flex flex-col gap-2 list-disc pl-4">
          <li>The dose-response curve between weekly sets and hypertrophy is logarithmic: the first ~10 sets per muscle per week drive most of the growth, with diminishing returns from 10–20 and a plateau or decline beyond that.</li>
          <li>At least ~10 weekly hard sets per muscle group is a common threshold cited to reliably maximize growth in trained lifters, though well-recovered individuals can benefit from more.</li>
          <li>Splitting weekly volume across 2–3 sessions per muscle tends to outperform concentrating it in one session ("bro-split") at equal total volume.</li>
          <li>Training within roughly 0–4 reps in reserve (RIR) on most sets is associated with better hypertrophy outcomes than very submaximal effort.</li>
          <li>Effective rep ranges for hypertrophy are broad — roughly 5–30 reps per set — as long as sets are taken close to failure; load matters less than proximity to failure and total volume.</li>
        </ul>
      </Card>

      <Card>
        <h2 style={{ fontFamily: "'Oswald', sans-serif" }} className="text-sm uppercase tracking-wide mb-2">Reference volume landmarks (sets/week)</h2>
        <div className="flex flex-col gap-1">
          <div style={{ color: "#8B939B" }} className="grid grid-cols-5 text-xs pb-1 border-b">
            <span>Muscle</span><span>MV</span><span>MEV</span><span>MAV</span><span>MRV</span>
          </div>
          {MUSCLE_GROUPS.map((mg) => {
            const l = LANDMARKS[mg];
            return (
              <div key={mg} style={{ fontFamily: "'JetBrains Mono', monospace", borderColor: "#2C3238" }} className="grid grid-cols-5 text-xs py-1 border-b border-[#2C3238]">
                <span style={{ fontFamily: "'Inter', sans-serif" }}>{mg}</span>
                <span>{l.mv}</span><span>{l.mev}</span><span>{l.mavLow}–{l.mavHigh}</span><span>{l.mrv}</span>
              </div>
            );
          })}
        </div>
      </Card>

      <p style={{ color: "#8B939B" }} className="text-xs leading-relaxed px-1">
        These are population averages, not personalized prescriptions — individual recovery capacity,
        training age, and genetics shift these numbers meaningfully. This isn't medical or coaching advice;
        treat it as a reference point for adjusting your own programming over time.
      </p>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<TrainingLog />);
