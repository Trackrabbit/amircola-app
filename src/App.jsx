import { useEffect, useMemo, useState } from "react";
import { api } from "./api";

const SESSION_KEY = "amircola_session_v1";

const todayISO = () => new Date().toISOString().split("T")[0];

const todayWeekday = () =>
  new Date().toLocaleDateString("en-US", { weekday: "long" });

const LAUNDRY_SCHEDULE = {
  "3A": "Sunday",
  "1A": "Monday",
  "1B": "Monday",
  "2C": "Tuesday",
  "4A": "Thursday",
  "4B": "Thursday",
  "2A": "Friday",
  "2B": "Friday",
  "4C": "Saturday",
  "4D": "Saturday",
};

const getLaundryDay = (roomBed) => {
  if (!roomBed) return null;
  return LAUNDRY_SCHEDULE[roomBed.toUpperCase()] || null;
};

const canManage = (role) =>
  role === "house manager" || role === "administrator";

const formatResidentOption = (r) => {
  const parts = [];
  if (r.role === "administrator") parts.push("(Administrator)");
  if (r.room_bed) parts.push(`(${r.room_bed})`);
  return `${r.name}${parts.length ? ` ${parts.join(" ")}` : ""}`;
};

// Dynamic tasks that automatically appear on specific days of the week
const DYNAMIC_TASKS_BY_DAY = {
  Tuesday: [
    {
      id: "dynamic-trash-out",
      title: "Take trash cans to the street",
      isDynamic: true,
    },
  ],
  Wednesday: [
    {
      id: "dynamic-trash-in",
      title: "Bring trash cans in from the street",
      isDynamic: true,
    },
  ],
};

// Tasks that can be logged multiple times per day by the same or different residents
const REPEATABLE_TASKS = new Set([
  "take out kitchen & bathroom trash (as needed)",
  "wipe down kitchen counters & stove",
  "sweep & mop common areas",
  "clean common areas",
  "clean bathtub",
  "clean appliances after use (coffee pot, air fryer)",
  "wipe down dining table & kitchen counters",
  "empty bedroom trash (as needed)",
]);

const isRepeatableTask = (title) =>
  REPEATABLE_TASKS.has(String(title || "").trim().toLowerCase());

// Community Guidelines
const COMMUNITY_GUIDELINES = [
  {
    title: "Cleanliness & House Chores",
    rules: [
      "Members must clean all common areas immediately after use.",
      "Bathtubs must be cleaned after each use.",
      "All appliances (e.g., coffee pots, air fryers) must be cleaned after each use.",
      "Dining tables and kitchen counters must be wiped down after every meal.",
      "Chore rotations are posted weekly, and all members must participate.",
      "Missing a chore means swapping or covering another member’s next task.",
      "Consistent failure to complete chores may result in termination of membership after warnings.",
      "Communal items (e.g., toilet paper, cleaning supplies) that are stocked must be shared and split evenly.",
    ],
  },
  {
    title: "Common Areas",
    rules: [
      "Label all personal food and pantry items.",
      "Respect shared furniture and spaces.",
      "Sleeping is not permitted on couches or in common areas. Use your assigned bed/room only.",
      "Do not use another member’s food or kitchen items without permission.",
      "Kitchen use must be respectful and allow equal access for all.",
      "Members must be appropriately dressed in common areas at all times (shirts and bottoms required).",
    ],
  },
  {
    title: "Bedrooms",
    rules: [
      "Members must wear underwear or appropriate sleepwear while sleeping.",
      "Any food kept in bedrooms must be stored in sealed containers to prevent pests.",
      "Sweep or vacuum immediately after eating in your room.",
      "Keep noise levels reasonable; avoid loud music, TV, or calls late at night or early in the morning.",
      "No incense, candles, or devices that create strong odors or fire hazards.",
      "Keep personal items organized and avoid clutter or safety hazards.",
      "Remove trash from your room regularly and place it in designated bins.",
      "Do not paint, drill holes, or alter your bedroom without permission.",
      "Empty beds are not for storage. You may not use another bed without approval.",
      "Do not enter another member’s bedroom without permission.",
    ],
  },
  {
    title: "Bathrooms",
    rules: [
      "Bathrooms must remain clean at all times.",
      "Paper towels are not to be used in place of toilet paper.",
      "Bathroom doors must remain closed while in use.",
    ],
  },
  {
    title: "Respect & Conduct",
    rules: [
      "No romantic or flirtatious behavior is allowed between members or with staff. Violation will result in immediate termination of membership.",
      "Political discussions and opinions should be kept private to avoid conflict.",
      "All members are expected to maintain a respectful and inclusive environment.",
    ],
  },
  {
    title: "Internet Use",
    rules: [
      "Illegal content is strictly prohibited.",
      "VPN use on house Wi-Fi is not allowed.",
    ],
  },
  {
    title: "Quiet Hours",
    rules: [
      "Quiet hours are 10:00 PM – 6:00 AM.",
      "No loud music, disruptive noise, or activities that disturb others during this time.",
    ],
  },
  {
    title: "Appliances",
    rules: [
      "Laundry machines may only be used on assigned laundry days.",
      "Bedding must be washed weekly.",
      "Use all appliances with care and report malfunctions to the Program Director immediately.",
    ],
  },
  {
    title: "Damages & Liability",
    rules: [
      "Members are financially responsible for any damages caused by violating house rules.",
    ],
  },
  {
    title: "Cameras & Thermostat",
    critical: true,
    rules: [
      "Tampering with security cameras or the thermostat is strictly prohibited. Any violation will result in immediate termination of membership.",
    ],
  },
  {
    title: "Guests",
    critical: true,
    rules: [
      "No guests are allowed on the premises.",
      "Social workers may visit only with 48 hours prior approval and must remain in designated common areas.",
      "Guests are never allowed in bedrooms.",
      "No overnight guests are permitted.",
      "Violations will result in immediate termination of membership.",
    ],
  },
  {
    title: "Alcohol, Drugs, and Substances – Immediate Termination",
    critical: true,
    rules: [
      "Alcohol and illegal drugs are prohibited.",
      "Smoking/vaping is permitted only in the designated outdoor area.",
      "Illegal activity of any kind is not tolerated.",
      "Medications must be for personal use only. Do not share prescriptions or over-the-counter medications.",
    ],
  },
  {
    title: "Smoke Area",
    rules: [
      "Smoking is permitted only in the designated outdoor area at the back of the home.",
      "Cigarette butts must be disposed of properly — not thrown in the yard.",
    ],
  },
  {
    title: "House Meetings & Events",
    rules: [
      "Attendance at house meetings and events is mandatory, unless prior approval is given by the Program Director.",
    ],
  },
  {
    title: "General Rules",
    rules: [
      "Do not allow unrecognized individuals into the home. If unsure, call the Program Coordinator before granting access.",
      "Program rules are subject to change, and members will be notified of updates.",
    ],
  },
];

// DeKalb County compliance & reentry contacts
const DEKALB_RESOURCES = [
  {
    name: "DeKalb Sheriff's Office – Sex Offender Unit (SORT)",
    description:
      "Registration and address verification. Mon–Fri, 8:00 AM – 4:30 PM.",
    phones: [
      { label: "Daytime", number: "404-298-8397" },
      { label: "Night / After-hours", number: "404-298-8200" },
    ],
  },
  {
    name: "DeKalb County State Court Probation Department",
    description:
      "556 N. McDonough St., Decatur, GA 30030. Mon–Fri, 8:00 AM – 5:00 PM (Court & Intake Only).",
    phones: [{ label: "Main Office", number: "404-371-2822" }],
  },
  {
    name: "Georgia Dept. of Community Supervision (DCS) – DeKalb",
    description:
      "Felony probation/parole supervision. Mon–Fri, 8:00 AM – 5:00 PM.",
    phones: [{ label: "Primary", number: "678-783-4337" }],
  },
  {
    name: "DeKalb County Sheriff's Office Headquarters",
    description:
      "4415 Memorial Dr., Decatur, GA 30032. Mon–Fri, 8:30 AM – 4:30 PM.",
    phones: [{ label: "Main Line", number: "404-298-8111" }],
  },
];

// Job search tips and reentry employment programs
const JOB_TIPS = [
  "Lead with reliability and skills—have a clear 2-sentence explanation ready if asked about your background.",
  "Bring two forms of ID, Social Security card, and proof of address to interviews and staffing agencies.",
  "Focus first on second-chance friendly sectors: warehouses, logistics, food service, landscaping, construction, and facilities.",
  "Follow up within 24–48 hours after applying or interviewing; showing up consistently stands out.",
  "Keep your phone voicemail professional and check messages daily so you never miss a callback.",
];

const JOB_RESOURCES = [
  {
    name: "Adecco Staffing",
    description:
      "Nationwide staffing and temp-to-hire agency with warehouse, logistics, administrative, and light industrial placements.",
    phone: null,
    url: "https://www.adeccousa.com",
    // Paste Adecco's og:image URL here if you want a banner shown at the top of the card
    image: "https://www.adecco.com/en-us/-/media/project/adecco/r1/on_page/adecco-og-900x500/adecco-og-900x500_0011_gettyimages-2203403089.jpg",
  },
  {
    name: "Center for Employment Opportunities (CEO) – Atlanta",
    description:
      "Paid transitional work, job readiness, and placement for justice-impacted individuals. 261 Joseph E. Lowery Blvd, Atlanta, GA 30314. Mon–Fri, 8:30 AM – 4:30 PM.",
    phone: "404-689-6579",
    url: "https://www.ceoworks.org/locations/atlanta",
  },
  {
    name: "Atlanta Center for Self-Sufficiency (Atlanta Enterprise Center)",
    description:
      "Employment readiness training, barrier-removal workshops, computer training, and job placement assistance.",
    phone: "404-874-8001",
    url: "http://www.atlantacss.org/",
  },
  {
    name: "Georgia Dept. of Labor – TOPPSTEP Program",
    description:
      "Job preparation and search assistance for individuals under community supervision. Call your local DOL Career Center and ask for the TOPPSTEP coordinator.",
    phone: null,
    url: "https://dol.georgia.gov/",
  },
  {
    name: "Goodwill of North Georgia Career Services",
    description:
      "Free career centers, resume help, computers, and job training across metro Atlanta.",
    phone: null,
    url: "https://goodwillng.org/",
  },
];

export default function App() {
  const [session, setSession] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  });

  const [residents, setResidents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [submittingTask, setSubmittingTask] = useState("");

  // Login & forced PIN change state
  const [selectedResidentId, setSelectedResidentId] = useState("");
  const [pin, setPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");

  // App UI state
  const [tab, setTab] = useState("tasks"); // tasks | history | guidelines | resources | jobs | manager
  const [customTask, setCustomTask] = useState("");
  const [historyFilter, setHistoryFilter] = useState("");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newResidentName, setNewResidentName] = useState("");
  const [newResidentRole, setNewResidentRole] = useState("resident");
  const [newResidentRoomBed, setNewResidentRoomBed] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [resData, taskData, histData] = await Promise.all([
        api.getResidents(),
        api.getTasks({ include_inactive: 1 }),
        api.getHistory({ limit: 200 }),
      ]);
      setResidents(resData.residents || []);
      setTasks(taskData.tasks || []);
      setHistory(histData.history || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    if (!selectedResidentId || pin.length !== 4) {
      setError("Select your name and enter your 4-digit PIN.");
      return;
    }
    try {
      const data = await api.login(selectedResidentId, pin);
      setSession(data.resident);
      localStorage.setItem(SESSION_KEY, JSON.stringify(data.resident));
      setPin("");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleChangePin = async (e) => {
    e.preventDefault();
    setError("");
    if (newPin.length !== 4 || confirmPin.length !== 4) {
      setError("Enter and confirm a 4-digit PIN.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("PINs do not match.");
      return;
    }
    try {
      await api.changePin(session.id, newPin);
      const updatedSession = { ...session, must_change_pin: 0 };
      setSession(updatedSession);
      localStorage.setItem(SESSION_KEY, JSON.stringify(updatedSession));
      setNewPin("");
      setConfirmPin("");
      showToast("Your new PIN has been saved.");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResetPin = async (resident) => {
    const defaultPin = canManage(resident.role) ? "0000" : "1234";
    if (
      !window.confirm(
        `Reset ${resident.name}'s PIN back to default (${defaultPin})? They will be prompted to create a new PIN on next login.`
      )
    ) {
      return;
    }
    setError("");
    try {
      await api.resetPin(resident.id);
      showToast(`Reset ${resident.name}'s PIN to ${defaultPin}`);
      const resData = await api.getResidents();
      setResidents(resData.residents || []);
      if (session && session.id === resident.id) {
        const updatedSession = { ...session, must_change_pin: 1 };
        setSession(updatedSession);
        localStorage.setItem(SESSION_KEY, JSON.stringify(updatedSession));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLogout = () => {
    setSession(null);
    localStorage.removeItem(SESSION_KEY);
    setNewPin("");
    setConfirmPin("");
    setTab("tasks");
  };

  const activeTasks = useMemo(
    () => tasks.filter((t) => Number(t.active) === 1),
    [tasks]
  );

  const inactiveTasks = useMemo(
    () => tasks.filter((t) => Number(t.active) !== 1),
    [tasks]
  );

  const myDoneTodayItems = useMemo(() => {
    if (!session) return [];
    const today = todayISO();
    return history.filter(
      (h) =>
        h.completed_date === today &&
        Number(h.resident_id) === Number(session.id)
    );
  }, [history, session]);

  const myDoneTodayTitles = useMemo(() => {
    return new Set(myDoneTodayItems.map((h) => h.task_title.toLowerCase()));
  }, [myDoneTodayItems]);

  const todoTasksToday = useMemo(() => {
    const weekday = todayWeekday();
    const dynamicToday = DYNAMIC_TASKS_BY_DAY[weekday] || [];
    const combined = [...dynamicToday, ...activeTasks];
    return combined.filter(
      (task) =>
        isRepeatableTask(task.title) ||
        !myDoneTodayTitles.has(task.title.toLowerCase())
    );
  }, [activeTasks, myDoneTodayTitles]);

  const handleComplete = async (title) => {
    const cleanTitle = title.trim();
    if (!session || !cleanTitle || submittingTask) return;

    const key = cleanTitle.toLowerCase();
    const repeatable = isRepeatableTask(cleanTitle);

    if (!repeatable && myDoneTodayTitles.has(key)) {
      showToast(`"${cleanTitle}" is already in Completed Today`);
      return;
    }

    setError("");
    setSubmittingTask(key);
    try {
      await api.completeTask({
        resident_id: session.id,
        task_title: cleanTitle,
        completed_date: todayISO(),
      });
      setCustomTask("");
      showToast(
        repeatable
          ? `Logged again: ${cleanTitle}`
          : `Moved to Completed: ${cleanTitle}`
      );
      const histData = await api.getHistory({ limit: 200 });
      setHistory(histData.history || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingTask("");
    }
  };

  const handleMoveOutOfHistory = async (item) => {
    if (item.completed_date !== todayISO()) return;

    const confirmed = window.confirm(
      `Move "${item.task_title}" out of today's history and back to your active task list?`
    );
    if (!confirmed) return;

    setError("");
    try {
      await api.uncompleteTask({
        id: item.id,
        resident_id: item.resident_id,
        task_title: item.task_title,
        completed_date: item.completed_date,
      });
      showToast(`Removed from today's history: ${item.task_title}`);
      const histData = await api.getHistory({ limit: 200 });
      setHistory(histData.history || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddHardcodedTask = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setError("");
    try {
      await api.addTask(newTaskTitle.trim());
      setNewTaskTitle("");
      showToast("Added house task");
      const taskData = await api.getTasks({ include_inactive: 1 });
      setTasks(taskData.tasks || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleTaskActive = async (task) => {
    const isActive = Number(task.active) === 1;
    const actionLabel = isActive ? "Deactivate" : "Reactivate";
    if (
      isActive &&
      !window.confirm(
        `Deactivate "${task.title}"? It will be hidden from the daily list while keeping all past history.`
      )
    ) {
      return;
    }
    setError("");
    try {
      await api.updateTask(task.id, { active: isActive ? 0 : 1 });
      showToast(`${actionLabel}d: ${task.title}`);
      const taskData = await api.getTasks({ include_inactive: 1 });
      setTasks(taskData.tasks || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddResident = async (e) => {
    e.preventDefault();
    if (!newResidentName.trim()) {
      setError("Resident name is required.");
      return;
    }
    setError("");
    try {
      const created = await api.addResident({
        name: newResidentName.trim(),
        role: newResidentRole,
        room_bed: newResidentRoomBed || null,
      });
      setNewResidentName("");
      setNewResidentRoomBed("");
      showToast(`Added ${created.name} (default PIN: ${created.default_pin})`);
      const resData = await api.getResidents();
      setResidents(resData.residents || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateRoomBed = async (resident, roomBedValue) => {
    setError("");
    try {
      const cleanVal = roomBedValue || null;
      await api.updateResident(resident.id, { room_bed: cleanVal });
      showToast(
        cleanVal
          ? `Assigned ${resident.name} to ${cleanVal}`
          : `Cleared room for ${resident.name}`
      );
      const resData = await api.getResidents();
      setResidents(resData.residents || []);
      if (session && session.id === resident.id) {
        const updatedSession = { ...session, room_bed: cleanVal };
        setSession(updatedSession);
        localStorage.setItem(SESSION_KEY, JSON.stringify(updatedSession));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteResident = async (resident) => {
    if (resident.id === session.id) {
      setError("You cannot remove the account you are currently signed in with.");
      return;
    }
    if (
      !window.confirm(
        `Remove ${resident.name} from the house roster? Their past task history will be kept.`
      )
    ) {
      return;
    }
    setError("");
    try {
      await api.deleteResident(resident.id);
      showToast(`Removed ${resident.name}`);
      const resData = await api.getResidents();
      setResidents(resData.residents || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const filteredHistory = useMemo(() => {
    if (!session) return [];
    if (!canManage(session.role)) {
      return history.filter(
        (h) => Number(h.resident_id) === Number(session.id)
      );
    }
    if (!historyFilter) return history;
    return history.filter((h) => String(h.resident_id) === historyFilter);
  }, [history, historyFilter, session]);

  // ── Login Screen ──────────────────────────────────────────────
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">
                AmirCola New Beginnings
              </h1>
              <p className="text-xs text-slate-400">
                Ellenwood Household Tracker
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 px-3 py-2 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Who is signing in?
              </label>
              <select
                value={selectedResidentId}
                onChange={(e) => setSelectedResidentId(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-3 text-sm focus:outline-none focus:border-emerald-500"
              >
                <option value="">
                  {loading ? "Loading residents..." : "Select your name"}
                </option>
                {residents.map((r) => (
                  <option key={r.id} value={r.id}>
                    {formatResidentOption(r)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                4-Digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-3 text-center tracking-[0.5em] text-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-slate-950 font-semibold py-3 text-sm transition"
            >
              Sign In
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ── Force PIN Change Screen ───────────────────────────────────
  if (Number(session.must_change_pin) === 1) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div>
            <h1 className="text-lg font-semibold leading-tight">
              Set Your New PIN
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Hi {session.name}, please create a personal 4-digit PIN before
              continuing.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 px-3 py-2 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleChangePin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                New 4-Digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="••••"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-3 text-center tracking-[0.5em] text-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Confirm New PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="••••"
                value={confirmPin}
                onChange={(e) =>
                  setConfirmPin(e.target.value.replace(/\D/g, ""))
                }
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-3 text-center tracking-[0.5em] text-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-3 text-sm transition"
            >
              Save New PIN
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full rounded-xl border border-slate-800 text-slate-400 hover:text-slate-200 py-2.5 text-xs"
            >
              Sign Out
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ── Main App ──────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      <header className="sticky top-0 z-10 bg-slate-950/90 backdrop-blur border-b border-slate-800">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-base font-semibold leading-tight">
              AmirCola New Beginnings
            </h1>
            <p className="text-xs text-slate-400">
              Signed in as {session.name}
              {session.room_bed ? ` · ${session.room_bed}` : ""}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="text-xs text-slate-400 hover:text-slate-200 border border-slate-800 rounded-lg px-2.5 py-1.5"
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {toast && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-3 py-2 text-sm">
            {toast}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 px-3 py-2 text-sm">
            {error}
          </div>
        )}

        {/* ── Tasks Tab ── */}
        {tab === "tasks" && (
          <div className="space-y-4">
            {session.room_bed && (() => {
              const washDay = getLaundryDay(session.room_bed);
              const isToday = washDay === todayWeekday();
              return (
                <div
                  className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                    isToday
                      ? "bg-amber-500/15 border-amber-500/40"
                      : "bg-slate-900 border-slate-800"
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Room & Bed {session.room_bed} · Wash Day
                    </p>
                    <p className="text-base font-semibold mt-0.5">
                      {washDay || "Not scheduled"}
                      {isToday && (
                        <span className="ml-2 text-xs font-medium text-amber-300">
                          (Today)
                        </span>
                      )}
                    </p>
                  </div>
                  <div
                    className={`w-10 h-10 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 ${
                      isToday ? "text-amber-400" : "text-emerald-400"
                    }`}
                  >
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <rect x="4" y="3" width="16" height="18" rx="2" />
                      <circle cx="12" cy="13" r="4" />
                      <path strokeLinecap="round" d="M8 7h2m4 0h2" />
                    </svg>
                  </div>
                </div>
              );
            })()}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleComplete(customTask);
              }}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex gap-2"
            >
              <input
                type="text"
                value={customTask}
                onChange={(e) => setCustomTask(e.target.value)}
                placeholder="Log a custom task (e.g. Changed porch bulb)"
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={Boolean(submittingTask) || !customTask.trim()}
                className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-semibold px-4 py-2.5 text-sm whitespace-nowrap"
              >
                Log
              </button>
            </form>

            {/* To Do Today */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  House Tasks · {todayWeekday()} ({todayISO()})
                </h2>
                <span className="text-xs text-slate-500">
                  {todoTasksToday.length} left
                </span>
              </div>

              {todoTasksToday.map((task) => {
                const key = task.title.toLowerCase();
                const isSubmitting = submittingTask === key;
                return (
                  <button
                    key={task.id}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleComplete(task.title)}
                    className={`w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-3 transition ${
                      isSubmitting
                        ? "bg-slate-900 border-slate-700 opacity-70 cursor-wait"
                        : task.isDynamic
                        ? "bg-amber-500/10 border-amber-500/30 hover:border-amber-400/50 active:scale-[0.99]"
                        : "bg-slate-900 border-slate-800 hover:border-slate-700 active:scale-[0.99]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium">{task.title}</span>
                        {task.isDynamic && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            {todayWeekday()} Task
                          </span>
                        )}
                        {isRepeatableTask(task.title) && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                            Repeatable
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center border border-slate-700 text-slate-500">
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="m5 13 4 4L19 7"
                        />
                      </svg>
                    </span>
                  </button>
                );
              })}

              {todoTasksToday.length === 0 && (
                <p className="text-center text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl py-4">
                  All tasks for today are complete!
                </p>
              )}
            </div>

            {/* Completed Today */}
            {myDoneTodayItems.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    Completed Today ({myDoneTodayItems.length})
                  </h2>
                  <span className="text-[11px] text-slate-500">
                    Undo in History
                  </span>
                </div>

                {myDoneTodayItems.map((item) => (
                  <div
                    key={item.id}
                    className="w-full rounded-2xl border bg-emerald-500/10 border-emerald-500/30 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-emerald-100 line-through decoration-emerald-400/60">
                        {item.task_title}
                      </p>
                      <p className="text-xs text-emerald-400/80 mt-0.5">
                        Completed today
                      </p>
                    </div>
                    <span className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center bg-emerald-500 border border-emerald-500 text-slate-950">
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="m5 13 4 4L19 7"
                        />
                      </svg>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── History Tab ── */}
        {tab === "history" && (
          <div className="space-y-3">
            {canManage(session.role) && (
              <select
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
              >
                <option value="">All Residents</option>
                {residents.map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {r.name}
                    {r.role === "administrator" ? " (Administrator)" : ""}
                  </option>
                ))}
              </select>
            )}

            <p className="text-xs text-slate-400 px-1">
              Tap a task from today ({todayISO()}) to move it out of history and
              back to your active list.
            </p>

            <div className="space-y-2">
              {filteredHistory.map((item) => {
                const isToday = item.completed_date === todayISO();
                if (isToday) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleMoveOutOfHistory(item)}
                      className="w-full text-left bg-slate-900 border border-emerald-500/30 hover:border-amber-400/50 rounded-2xl p-3.5 flex items-start justify-between gap-3 transition active:scale-[0.99]"
                    >
                      <div>
                        <p className="text-sm font-medium">{item.task_title}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {item.resident_name} ·{" "}
                          <span className="text-amber-300">
                            Tap to move out of history
                          </span>
                        </p>
                      </div>
                      <span className="text-xs text-emerald-400 whitespace-nowrap font-medium">
                        Today
                      </span>
                    </button>
                  );
                }

                return (
                  <div
                    key={item.id}
                    className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-3.5 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-300">
                        {item.task_title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {item.resident_name}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500 whitespace-nowrap">
                      {item.completed_date}
                    </span>
                  </div>
                );
              })}
              {filteredHistory.length === 0 && (
                <p className="text-center text-sm text-slate-500 py-8">
                  No tasks logged yet.
                </p>
              )}
            </div>
          </div>
        )}

        {/* ── Community Guidelines Tab ── */}
        {tab === "guidelines" && (
          <div className="space-y-3">
            <div className="px-1">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Community Guidelines
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                AmirCola New Beginnings Second Chance, LLC
              </p>
            </div>

            {COMMUNITY_GUIDELINES.map((section) => (
              <div
                key={section.title}
                className={`rounded-2xl border p-4 space-y-2.5 ${
                  section.critical
                    ? "bg-rose-500/10 border-rose-500/30"
                    : "bg-slate-900 border-slate-800"
                }`}
              >
                <h3
                  className={`text-sm font-semibold ${
                    section.critical ? "text-rose-300" : "text-slate-100"
                  }`}
                >
                  {section.title}
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc list-inside">
                  {section.rules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* ── DeKalb County Resources Tab ── */}
        {tab === "resources" && (
          <div className="space-y-3">
            <div className="px-1">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                DeKalb County Compliance & Reentry Contacts
              </h2>
            </div>

            {DEKALB_RESOURCES.map((item) => (
              <div
                key={item.name}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5"
              >
                <div>
                  <h3 className="text-sm font-semibold">{item.name}</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    {item.description}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.phones.map((p) => (
                    <a
                      key={p.number}
                      href={`tel:${p.number.replace(/[^0-9]/g, "")}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2 hover:bg-emerald-500/20 transition"
                    >
                      <svg
                        className="w-3.5 h-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z"
                        />
                      </svg>
                      {p.label}: {p.number}
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Job Search Tab ── */}
        {tab === "jobs" && (
          <div className="space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-semibold">Quick Job Search Tips</h2>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed list-disc list-inside">
                {JOB_TIPS.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">
                Metro Atlanta Reentry Employment Programs
              </h2>
              {JOB_RESOURCES.map((item) => (
                <div
                  key={item.name}
                  className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden"
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-32 object-cover border-b border-slate-800"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <div className="p-4 space-y-2.5">
                    <div>
                      <h3 className="text-sm font-semibold">{item.name}</h3>
                      <p className="text-xs text-slate-400 mt-1">
                        {item.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {item.phone && (
                        <a
                          href={`tel:${item.phone.replace(/[^0-9]/g, "")}`}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2 hover:bg-emerald-500/20 transition"
                        >
                          Call {item.phone}
                        </a>
                      )}
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 hover:border-slate-500 transition"
                        >
                          Visit Website
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── House Manager / Administrator Tab ── */}
        {tab === "manager" && canManage(session.role) && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddHardcodedTask}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
            >
              <h2 className="text-sm font-semibold">Add House Task</h2>
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="e.g. Empty dishwasher"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 text-sm"
              >
                Add Task
              </button>
            </form>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  Active House Tasks ({activeTasks.length})
                </h2>
              </div>
              <div className="space-y-2">
                {activeTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5"
                  >
                    <p className="text-sm font-medium">{t.title}</p>
                    <button
                      type="button"
                      onClick={() => handleToggleTaskActive(t)}
                      className="shrink-0 text-xs font-medium text-amber-300 hover:text-amber-200 border border-amber-500/30 bg-amber-500/10 rounded-lg px-2.5 py-1.5"
                    >
                      Deactivate
                    </button>
                  </div>
                ))}
                {activeTasks.length === 0 && (
                  <p className="text-xs text-slate-500">
                    No active house tasks.
                  </p>
                )}
              </div>
            </div>

            {inactiveTasks.length > 0 && (
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h2 className="text-sm font-semibold text-slate-400">
                  Inactive Tasks ({inactiveTasks.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Deactivated tasks are hidden from the daily list but keep all
                  past history.
                </p>
                <div className="space-y-2">
                  {inactiveTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 bg-slate-950/70 border border-slate-800/80 rounded-xl px-3 py-2.5"
                    >
                      <p className="text-sm text-slate-400 line-through">
                        {t.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleToggleTaskActive(t)}
                        className="shrink-0 text-xs font-medium text-emerald-300 hover:text-emerald-200 border border-emerald-500/30 bg-emerald-500/10 rounded-lg px-2.5 py-1.5"
                      >
                        Reactivate
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={handleAddResident}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
            >
              <h2 className="text-sm font-semibold">Add Resident</h2>
              <input
                type="text"
                value={newResidentName}
                onChange={(e) => setNewResidentName(e.target.value)}
                placeholder="Resident name"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
              />
              <select
                value={newResidentRole}
                onChange={(e) => setNewResidentRole(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
              >
                <option value="resident">Resident (default PIN: 1234)</option>
                <option value="house manager">
                  House Manager (default PIN: 0000)
                </option>
                <option value="administrator">
                  Administrator (default PIN: 0000)
                </option>
              </select>
              <select
                value={newResidentRoomBed}
                onChange={(e) => setNewResidentRoomBed(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
              >
                <option value="">Assign Room & Bed (optional)</option>
                {Object.entries(LAUNDRY_SCHEDULE).map(([code, day]) => (
                  <option key={code} value={code}>
                    {code} — {day}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 text-sm"
              >
                Save Resident
              </button>
            </form>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-semibold">Manage Residents</h2>
              <div className="space-y-2">
                {residents.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{r.name}</p>
                      <p className="text-xs text-slate-400 capitalize">
                        {r.role}
                        {r.room_bed
                          ? ` · ${r.room_bed} (${getLaundryDay(r.room_bed) || "Unscheduled"})`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <select
                        value={r.room_bed || ""}
                        onChange={(e) => handleUpdateRoomBed(r, e.target.value)}
                        aria-label={`Room and bed for ${r.name}`}
                        className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">No Room</option>
                        {Object.entries(LAUNDRY_SCHEDULE).map(([code, day]) => (
                          <option key={code} value={code}>
                            {code} ({day.slice(0, 3)})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleResetPin(r)}
                        className="text-xs font-medium text-amber-300 hover:text-amber-200 border border-amber-500/30 bg-amber-500/10 rounded-lg px-2.5 py-1.5"
                      >
                        Reset PIN
                      </button>
                      {r.id !== session.id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteResident(r)}
                          className="text-xs font-medium text-rose-400 hover:text-rose-300 border border-rose-500/30 bg-rose-500/10 rounded-lg px-2.5 py-1.5"
                        >
                          Remove
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 px-1">You</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Mobile Navigation */}
      <nav className="fixed bottom-0 inset-x-0 bg-slate-900/95 backdrop-blur border-t border-slate-800">
        <div className="max-w-lg mx-auto flex overflow-x-auto">
          {[
            { id: "tasks", label: "Tasks" },
            { id: "history", label: "History" },
            { id: "guidelines", label: "Guidelines" },
            { id: "resources", label: "Resources" },
            { id: "jobs", label: "Jobs" },
            ...(canManage(session.role)
              ? [{ id: "manager", label: "Manager" }]
              : []),
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex-1 min-w-[68px] py-3.5 px-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
                tab === item.id
                  ? "text-emerald-400"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}