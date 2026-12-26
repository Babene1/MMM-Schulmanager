/* Inoffizielle Schnittstelle, abgeleitet aus
 * github.com/MrIcemanLE/Schulmanager-homeassistant (MIT) */
const NodeHelper = require("node_helper");

const LOGIN = "https://login.schulmanager-online.de/api/login";
const CALLS = "https://login.schulmanager-online.de/api/calls";

async function post(url, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, {
    method: "POST", headers, body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res.json();
}

const iso = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()]
  .map((n) => String(n).padStart(2, "0")).join("-");

function findStudent(user, name) {
  let list = (user.associatedParents || []).map((p) => p && p.student).filter(Boolean);
  if (!list.length) list = [user.associatedStudent, ...(user.associatedStudents || [])].filter(Boolean);
  const hit = name
    ? list.find((s) => `${s.firstname} ${s.lastname}`.toLowerCase().includes(name.toLowerCase()))
    : list[0];
  if (!hit) throw new Error(`Kind nicht gefunden. Vorhanden: ${list.map((s) => s.firstname).join(", ") || "keines"}`);
  return hit;
}

function simplify(lesson, hours) {
  const actual = lesson.actualLesson || {};
  const original = (lesson.originalLessons || [])[0] || lesson.originalLesson || {};
  const cancelled = lesson.type === "cancelledLesson" || lesson.isCancelled === true;
  const src = cancelled || !lesson.actualLesson ? original : actual;
  const hour = lesson.classHour || {};
  const h = hours.get(hour.id) || {};
  const day = new Date(`${lesson.date}T12:00:00`).getDay();
  return {
    date: lesson.date,
    number: parseInt(hour.number, 10) || 0,
    from: ((h.fromByDay || [])[day] || h.from || "").slice(0, 5),
    until: ((h.untilByDay || [])[day] || h.until || "").slice(0, 5),
    subject: (src.subject && (src.subject.abbreviation || src.subject.name)) || src.subjectLabel || "?",
    room: (src.room && src.room.name) || "",
    teacher: (src.teachers || []).map((t) => t.abbreviation || t.lastname).join(", "),
    cancelled,
    changed: !cancelled && lesson.type !== "regularLesson",
    note: lesson.substitutionText || lesson.comment || ""
  };
}

module.exports = NodeHelper.create({
  start() { this.sessions = {}; },

  async login(id, config) {
    const user = config.username || process.env.SCHULMANAGER_USER;
    const password = config.password || process.env.SCHULMANAGER_PASSWORD;
    if (!user || !password) throw new Error("username / password fehlen");
    const data = await post(LOGIN, {
      emailOrUsername: user, password, mobileApp: false,
      userId: null, twoFactorCode: null, institutionId: config.institutionId
    });
    if (data.multipleAccounts) {
      throw new Error(`Mehrere Schulen, institutionId setzen: ${JSON.stringify(data.multipleAccounts)}`);
    }
    if (data.requireTwoFactorEmailCode || data.requireTOTP) throw new Error("Konto verlangt 2FA (nicht unterstützt)");
    if (!data.jwt) throw new Error("Login fehlgeschlagen");
    this.sessions[id] = { token: data.jwt, student: findStudent(data.user || {}, config.student) };
  },

  async load(id, config) {
    if (!this.sessions[id]) await this.login(id, config);
    const { token, student } = this.sessions[id];
    const end = new Date();
    end.setDate(end.getDate() + 20);
    const { results } = await post(CALLS, {
      bundleVersion: "0000000000",
      requests: [
        {
          moduleName: "schedules", endpointName: "get-actual-lessons",
          parameters: {
            student: {
              id: student.id, firstname: student.firstname, lastname: student.lastname,
              classId: student.classId, class: { id: student.classId }
            },
            start: iso(new Date()), end: iso(end)
          }
        },
        { moduleName: "schedules", endpointName: "get-class-hours" }
      ]
    }, token);
    if (!results || results[0].status !== 200) {
      throw Object.assign(new Error(`Stundenplan: Status ${results && results[0].status}`), { status: results && results[0].status });
    }
    const hours = new Map(((results[1] && results[1].data) || []).map((h) => [h.id, h]));
    return results[0].data.map((l) => simplify(l, hours))
      .sort((a, b) => a.date.localeCompare(b.date) || a.number - b.number);
  },

  async socketNotificationReceived(notification, { id, config }) {
    if (notification !== "SM_FETCH") return;
    const session = this.sessions[id];
    // nach falschem Passwort nicht weiter probieren (Kontosperre vermeiden)
    if (session && session.blocked) return;
    try {
      let lessons;
      try {
        lessons = await this.load(id, config);
      } catch (e) {
        if (e.status !== 401 || !this.sessions[id]) throw e;
        delete this.sessions[id]; // Token abgelaufen: einmal neu anmelden
        lessons = await this.load(id, config);
      }
      this.sendSocketNotification("SM_DATA", { id, lessons, name: this.sessions[id].student.firstname });
    } catch (e) {
      if (e.status === 401) this.sessions[id] = { blocked: true };
      console.error("[MMM-Schulmanager]", e.message);
      this.sendSocketNotification("SM_ERROR", { id, message: e.message });
    }
  }
});
