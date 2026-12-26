Module.register("MMM-Schulmanager", {
  defaults: {
    username: "",          // E-Mail oder Benutzername
    password: "",
    student: "",           // Vorname des Kindes, leer = erstes Kind
    institutionId: null,   // nur bei mehreren Schulen
    days: 2,
    showTeacher: false,
    updateInterval: 45 * 60 * 1000
  },

  getStyles() { return ["MMM-Schulmanager.css"]; },

  start() {
    this.lessons = null;
    this.error = "";
    const fetchData = () => this.sendSocketNotification("SM_FETCH", { id: this.identifier, config: this.config });
    fetchData();
    setInterval(fetchData, Math.max(this.config.updateInterval, 15 * 60 * 1000));
    setInterval(() => this.updateDom(), 60 * 1000);
  },

  socketNotificationReceived(notification, payload) {
    if (payload.id !== this.identifier) return;
    if (notification === "SM_DATA") { this.lessons = payload.lessons; this.error = ""; }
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
    if (dates[0] === today && this.lessons.filter((l) => l.date === today).every((l) => l.until && l.until < time)) {
      dates = dates.slice(1);
    }
    if (!dates.length) root.appendChild(this.el("div", "dimmed", "Kein Unterricht in Sicht"));

    dates.slice(0, this.config.days).forEach((date) => {
      root.appendChild(this.el("div", "sm-day bright", new Date(`${date}T12:00:00`)
        .toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "2-digit" })));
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
