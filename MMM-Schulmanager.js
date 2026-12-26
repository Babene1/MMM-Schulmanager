Module.register("MMM-Schulmanager", {
  defaults: {
    username: "",          // E-Mail oder Benutzername
    password: "",
    student: "",           // Vorname des Kindes, leer = erstes Kind
    institutionId: null,   // nur bei mehreren Schulen
    days: 1,
    showTeacher: false
  },

  getStyles() { return ["MMM-Schulmanager.css"]; },

  start() {
    this.lessons = null;
    this.error = "";
    const fetchData = () => this.sendSocketNotification("SM_FETCH", { id: this.identifier, config: this.config });
    const run = () => {
      fetchData();
      setTimeout(run, this.nextDelay(new Date()));
    };
    run();
    setInterval(() => this.updateDom(), 60 * 1000);
  },

  // 6-8 Uhr alle 10 Minuten, sonst stündlich (und pünktlich um 6 Uhr)
  nextDelay(now) {
    const hour = now.getHours();
    if (hour >= 6 && hour < 8) return 10 * 60 * 1000;
    const six = new Date(now);
    six.setHours(6, 0, 0, 0);
    if (six <= now) six.setDate(six.getDate() + 1);
    return Math.min(60 * 60 * 1000, six - now);
  },

  socketNotificationReceived(notification, payload) {
    if (payload.id !== this.identifier) return;
    if (notification === "SM_DATA") { this.lessons = payload.lessons; this.studentName = payload.name; this.error = ""; }
    if (notification === "SM_ERROR") this.error = payload.message;
    this.updateDom();
  },

  el(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  },

  getDom() {
    const root = this.el("div", "sm small");
    if (this.error) root.appendChild(this.el("div", "xsmall dimmed", this.error));
    if (!this.lessons) {
      if (!this.error) root.appendChild(this.el("div", "dimmed", "Lade Stundenplan …"));
      return root;
    }
    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((n) => String(n).padStart(2, "0")).join("-");
    const time = now.toTimeString().slice(0, 5);
    let dates = [...new Set(this.lessons.map((l) => l.date))].filter((d) => d >= today);
    // heute ausblenden, wenn die letzte Stunde vorbei ist
    const todays = this.lessons.filter((l) => l.date === today);
    const held = todays.filter((l) => !l.cancelled); // Entfall am Ende = früher Schluss
    if (dates[0] === today && (held.length ? held : todays).every((l) => l.until && l.until <= time)) {
      dates = dates.slice(1);
    }
    if (!dates.length) root.appendChild(this.el("div", "dimmed", "Kein Unterricht in Sicht"));

    dates.slice(0, this.config.days).forEach((date) => {
      root.appendChild(this.el("div", "sm-day bright", new Date(`${date}T12:00:00`)
        .toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "2-digit" }) +
        (this.studentName ? ` – ${this.studentName}` : "")));
      const table = this.el("table", "");
      this.lessons.filter((l) => l.date === date).forEach((l) => {
        const row = this.el("tr", l.cancelled ? "sm-cancelled" : l.changed ? "sm-changed" : "");
        row.appendChild(this.el("td", "dimmed", `${l.number}.`));
        row.appendChild(this.el("td", "dimmed", l.from));
        row.appendChild(this.el("td", "sm-subject", l.subject));
        row.appendChild(this.el("td", "", l.room));
        if (this.config.showTeacher) row.appendChild(this.el("td", "", l.teacher));
        const info = l.cancelled ? "Entfall" : l.note || (l.changed ? "Änderung" : "");
        row.appendChild(this.el("td", "xsmall", info));
        table.appendChild(row);
      });
      root.appendChild(table);
    });
    return root;
  }
});
