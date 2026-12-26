const $ = (id) => document.getElementById(id),
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
const paths = {
  dashboard: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  user: "M4 21v-2a8 6 0 0 1 16 0v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  bookmark: "M5 4q0-1 2-1h10q2 0 2 1v17l-7-5-7 5z",
  send: "M2 10L22 2l-8 20-4-8zM10 14L22 2",
  chat: "M21 11a9 8 0 0 1-12 8l-6 2 1-6A9 8 0 1 1 21 11Z M8 11h.2M12 11h.2M16 11h.2",
  copy: "M8 8h13v13H8zM5 16H3V3h13v2",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  filter: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
  export: "M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6",
  target: "M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l9-9M17 3v4h4",
  list: "M4 5h16v15H4zM8 3v4m8-4v4M4 10h16",
};
const icon = (k, n = 18) =>
  `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
let p,
  jobs = [],
  revision = 0,
  busy = false,
  legacy = null;
let session = sessionStorage.getItem("huntboard-session") || "";
const apiBase = window.HUNTBOARD_API_URL.replace(/\/$/, "");
const day = () =>
    new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
      new Date(),
    ),
  date = (d) =>
    new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
const stages = [
    "Shortlisted",
    "Preparing",
    "Applied",
    "Assessment",
    "Interview",
    "Offer",
    "Rejected",
    "Withdrawn",
  ],
  subs = [
    "Not submitted",
    "Pending confirmation",
    "Confirmed",
    "Blocked",
    "Failed",
  ],
  views = [
    "All jobs",
    "Shortlisted",
    "Submitted",
    "Interviews",
    "Duplicates",
    "Pending",
    "Blocked / failed",
  ];
let view = 0,
  report = false,
  visible = [],
  rd = day();
function link(s) {
  try {
    let u = new URL(s);
    if (!/^https?:$/.test(u.protocol)) return "";
    for (let k of [...u.searchParams.keys()])
      if (/^(utm_|ref$|trk$)/i.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    return (
      u.host.replace(/^www\./, "") +
      u.pathname.replace(/\/$/, "") +
      u.search +
      u.hash
    );
  } catch {
    return "";
  }
}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9+#]/g, "");
let byKey = new Map();
const keys = (j) =>
  [link(j.url), "c:" + norm(j.company) + "|" + norm(j.role)].filter(Boolean);
function indexJobs() {
  byKey.clear();
  for (const j of jobs)
    for (const key of keys(j)) {
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(j);
    }
}
const matches = (a) =>
  [...new Set(keys(a).flatMap((k) => byKey.get(k) || []))].filter(
    (b) => a.id !== b.id,
  );
const confirmed = (j) => j.sub === subs[2],
  dt = (j) => j.sent || j.added;
const opts = (arr, v) =>
  arr
    .map((a) => `<option ${v === a ? "selected" : ""}>${esc(a)}</option>`)
    .join("");
function go(r = false) {
  report = r;
  rd = day();
  view = 0;
  $("filters").hidden = true;
  draw();
}
function draw() {
  $("nav").innerHTML =
    `<div class=brand><svg width="35" height="35" viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#ed582b"/><path d="M8 26l7-16h5l-7 16zm9 0 7-16h5l-7 16z" fill="white"/></svg>Huntboard</div><button class="${report ? "" : "active"}" onclick="go()">${icon("dashboard")} Dashboard</button><button class="${report ? "active" : ""}" onclick="go(true)">${icon("list")} Reports</button><button class="push" onclick="profile()" aria-label="Edit profile"><span class=avatar>${esc(p.name.trim().slice(0, 1).toUpperCase())}</span><span class=username>${esc(p.name)}</span></button><button onclick="logout()">Sign out</button>`;
  $("title").textContent = report ? "Daily report" : "Job dashboard";
  $("today").innerHTML = report
    ? `<input aria-label="Report date" type=date max="${day()}" value="${rd}" onchange="rd=this.value||day();draw()"> · Activity by day (IST)`
    : new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }) +
      " · " +
      esc(p.role);
  let count = jobs.filter(
      (j) => confirmed(j) && j.sent === (report ? rd : day()),
    ).length,
    t = +p.target;
  $("progress").innerHTML =
    `<div class=line style="color:#91391b;font-weight:600">${icon("target", 21)} ${report ? "Daily" : "Today’s"} progress</div><div class=line style="margin-top:10px"><span class=big>${count}</span><b class=goal>/ ${t}</b><span style="margin-top:9px;font-size:14px">applications</span><b class=push>${Math.round((count * 100) / t)}%</b></div><div class=meter>${Array.from({ length: t }, (_, i) => '<i class="' + (i < count ? "done" : "") + '"></i>').join("")}</div><p>${count >= t ? "Daily goal reached" : t - count + " more to reach your daily goal"}</p>`;
  $("stats").hidden = report;
  $("stats").innerHTML = ["bookmark", "send", "chat", "copy"]
    .map(
      (k, i) =>
        `<button onclick="choose(${i + 1})"><span style="background:${["#efeaff", "#e4f0ff", "#def6eb", "#fff0d6"][i]};color:${["#7952cf", "#3175d6", "#16835b", "#bc7511"][i]}">${icon(k, 23)}</span><div><small>${views[i + 1]}</small><b>${jobs.filter((j) => test(j, i + 1)).length}</b></div></button>`,
    )
    .join("");
  $("toolsbar").innerHTML =
    `<label>${icon("search")}<input id=q placeholder="Search company or role" oninput="render()"></label><button class=push onclick="$('filters').hidden=!$('filters').hidden">${icon("filter")} Filters</button><button onclick="csv()">${icon("export")} Export CSV</button>`;
  $("filters").innerHTML =
    `<label>Location<select id=loc>${opts([...new Set(["All locations", ...p.locations.split(",").map((x) => x.trim()), ...jobs.map((j) => j.loc)].filter(Boolean))])}</select></label><label>Salary<select id=pay>${opts(["Any salary", "₹" + p.salary + " LPA and above", "Below target", "Undisclosed", "Target or undisclosed"])}</select></label><label>Stage<select id=stage>${opts(["All stages", ...stages])}</select></label><label>Submission<select id=sub>${opts(["Any status", ...subs])}</select></label><label ${report ? "hidden" : ""}>Submitted or added<input type=date id=when></label><button onclick="draw()">Reset filters</button>`;
  $("filters").onchange = render;
  render();
}
function test(j, i) {
  return [
    true,
    j.stage === stages[0],
    confirmed(j),
    j.stage === "Interview",
    matches(j).length > 0,
    j.sub === "Pending confirmation",
    ["Blocked", "Failed"].includes(j.sub),
  ][i];
}
function choose(i) {
  view = i;
  render();
}
const activity = (j) =>
  [
    j.added,
    j.sent,
    new Date(Date.parse(j.updated) + 19800000).toISOString().slice(0, 10),
  ].includes(rd);
function render() {
  $("summary").hidden = !report;
  if (report)
    $("summary").innerHTML = subs
      .map(
        (s) =>
          "<span>" +
          s +
          " <b>" +
          jobs.filter(
            (j) =>
              j.sub === s && (s === "Confirmed" ? j.sent === rd : activity(j)),
          ).length +
          "</b></span>",
      )
      .join("");
  $("tabs").innerHTML = report
    ? '<h2 style="padding:16px 0">Daily activity</h2>'
    : views
        .map(
          (a, i) =>
            `<button class="${i === view ? "active" : ""}" onclick="choose(${i})">${a}</button>`,
        )
        .join("");
  let l = $("loc").value,
    q = $("q").value.toLowerCase(),
    d = $("when").value;
  visible = jobs.filter(
    (j) =>
      (report ? activity(j) : test(j, view)) &&
      (j.company + " " + j.role).toLowerCase().includes(q) &&
      (!$("loc").selectedIndex ||
        j.loc === l ||
        (l === "Delhi NCR" &&
          /delhi|noida|gurugram|gurgaon|ghaziabad|faridabad/i.test(j.loc))) &&
      [
        true,
        j.pay !== "" && +j.pay >= +p.salary,
        j.pay !== "" && +j.pay < +p.salary,
        !j.pay,
        !j.pay || +j.pay >= +p.salary,
      ][$("pay").selectedIndex] &&
      (!$("stage").selectedIndex || j.stage === $("stage").value) &&
      (!$("sub").selectedIndex || j.sub === $("sub").value) &&
      (!d || dt(j) === d),
  );
  $("rows").innerHTML =
    "<table><thead><tr>" +
    [
      "Company & role",
      "Location",
      "Salary",
      "Stage",
      "Submission",
      "Date",
      "Link",
      "Notes",
    ]
      .map((x) => "<th>" + x + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    visible
      .map(
        (j, i) =>
          `<tr><td><button class=plain onclick="edit(visible[${i}])">${esc(j.company)} ✎</button><small>${esc(j.role)}</small>${matches(j).length ? '<small style="color:#b54817">Possible duplicate</small>' : ""}</td><td>${esc(j.loc)}</td><td>${j.pay ? "₹" + esc(j.pay) + " LPA" : "Undisclosed"}</td><td><span class=badge>${j.stage}</span></td><td>${j.sub}</td><td>${date(dt(j))}</td><td>${link(j.url) ? '<a target="_blank" rel="noopener noreferrer" href="' + esc(j.url) + '">Open</a>' : "—"}</td><td><button class=plain onclick="edit(visible[${i}])">${esc(j.notes.slice(0, 22) || "Add note")}</button></td></tr>`,
      )
      .join("") +
    "</tbody></table>" +
    (visible.length
      ? ""
      : `<div class=empty><svg width="75" height="58" viewBox="0 0 75 58"><path fill="#ffae78" d="M7 13q0-5 5-5h19l6 7h26v36H7Z"/><rect x="15" y="6" width="42" height="41" rx="4" fill="white" stroke="#f8c19a" transform="rotate(-8 35 30)"/><path fill="#ffd2ac" stroke="#ff994e" d="M7 51l5-27h57l-5 27q0 3-5 3H11Z"/><path stroke="#cb5825" stroke-width="2" d="M32 38h12m-6-6v12"/></svg><h2>${report ? "No matching activity" : jobs.length || view ? "No matching jobs" : "Your job tracker is empty"}</h2><p>${report ? "Select another day or adjust the filters." : jobs.length || view ? "Try another view or adjust your filters." : "Add your first job to start tracking applications."}</p>${report ? "" : '<button class=plain onclick="edit()">＋ Add job</button>'}</div>`);
}
function field(k, label, v = "", type = "text", attrs = "") {
  let a = 'name="' + k + '" ' + attrs;
  return `<label class="${type === "area" || k === "url" ? "wide" : ""}">${label}${Array.isArray(type) ? "<select " + a + ">" + opts(type, v) + "</select>" : type === "area" ? "<textarea " + a + ">" + esc(v) + "</textarea>" : "<input " + a + ' type="' + type + '" value="' + esc(v) + '">'}</label>`;
}

function openForm(title, body, action, del) {
  let f = $("form");
  f.innerHTML = `<div class=line><h2>${title}</h2><button type=button class="plain push" aria-label="Close" onclick="$('modal').close()">✕</button></div><div class=grid>${body}</div><div id=warning hidden class=warn></div><div class=line style="margin-top:18px">${del ? "<button type=button id=remove>Delete</button>" : ""}<button type=button class=push onclick="$('modal').close()">Cancel</button><button class=primary>Save ${title.includes("profile") ? "profile" : "job"}</button></div>`;
  if (del) $("remove").onclick = del;
  f.onsubmit = (e) => {
    e.preventDefault();
    action(Object.fromEntries(new FormData(f)));
  };
  $("modal").showModal();
  return f.elements;
}
function profile() {
  openForm(
    "My profile",
    Object.entries({
      name: "Name",
      email: "Email",
      role: "Target role",
      salary: "Minimum CTC (₹ LPA)",
      notice: "Notice period (days)",
      target: "Daily target",
      locations: "Preferred locations",
      other: "Other locations",
      resume: "Résumé version",
      education: "Education",
      experience: "Experience",
      skills: "Skills",
      projects: "Projects",
    })
      .map(([k, l]) =>
        field(
          k,
          l,
          p[k],
          ["salary", "notice", "target"].includes(k)
            ? "number"
            : k === "email"
              ? "email"
              : [
                    "locations",
                    "education",
                    "experience",
                    "skills",
                    "projects",
                  ].includes(k)
                ? "area"
                : "text",
          k === "target"
            ? "required min=1 max=20"
            : k === "salary"
              ? "required min=0 step=0.1"
              : k === "notice"
                ? "required min=0"
                : ["name", "role"].includes(k)
                  ? "required"
                  : "",
        ),
      )
      .join(""),
    (a) => {
      save({ action: "profile", p: a, revision });
    },
  );
}
function edit(j = {}) {
  let id = j.id || crypto.randomUUID();
  let f = openForm(
    j.id ? "Edit job" : "Add job",
    field(
      "company",
      "Company",
      j.company,
      "text",
      'required pattern=".*\\S.*"',
    ) +
      field("role", "Role", j.role, "text", 'required pattern=".*\\S.*"') +
      field("loc", "Location", j.loc, "text", "required list=places") +
      "<datalist id=places>" +
      opts(p.locations.split(",").map((a) => a.trim())) +
      "</datalist>" +
      field(
        "pay",
        "CTC (₹ LPA)",
        j.pay,
        "number",
        'min=0 step=any placeholder="Undisclosed"',
      ) +
      field("url", "Application link", j.url, "url", 'placeholder="https://"') +
      field("stage", "Application stage", j.stage, stages) +
      field("sub", "Submission status", j.sub, subs) +
      field(
        "added",
        "Date added",
        j.added || day(),
        "date",
        "required max=" + day(),
      ) +
      field("sent", "Submission date", j.sent, "date", "max=" + day()) +
      field("notes", "Notes", j.notes, "area"),
    (a) => {
      a.id = id;
      if (a.url && !link(a.url)) return alert("Use an HTTP or HTTPS link.");
      if (confirmed(a) && stages.indexOf(a.stage) < 2) a.stage = "Applied";
      if (
        !confirmed(a) &&
        ["Applied", "Assessment", "Interview", "Offer"].includes(a.stage)
      )
        return alert("Confirm submission or choose an earlier stage.");
      if (
        matches(a).length &&
        !confirm("Possible duplicate. Save this entry anyway?")
      )
        return;
      save({ action: "save", job: { ...a, revision: j.revision } });
    },
    j.id
      ? () => {
          if (confirm("Delete this job?")) {
            save({ action: "delete", id, revision: j.revision });
          }
        }
      : null,
  );
  function check() {
    let sent = subs.slice(1, 3).includes(f.sub.value);
    f.sent.disabled = !sent;
    f.sent.required = sent;
    if (sent && !f.sent.value) f.sent.value = day();
    let m = matches({ ...Object.fromEntries(new FormData($("form"))), id });
    $("warning").hidden = !m.length;
    $("warning").textContent =
      "Possible duplicate • " +
      m
        .map((a) => [a.company, a.role, a.loc, a.sub, date(dt(a))].join(" · "))
        .join(" / ");
  }
  $("form").oninput = check;
  check();
}
function csv() {
  let records = [
    [
      "Company",
      "Role",
      "Location",
      "CTC (LPA)",
      "Application link",
      "Stage",
      "Submission",
      "Added",
      "Submitted",
      "Notes",
      "Possible duplicate",
    ],
    ...visible.map((j) => [
      j.company,
      j.role,
      j.loc,
      j.pay || "Undisclosed",
      j.url,
      j.stage,
      j.sub,
      j.added,
      j.sent,
      j.notes,
      matches(j).length ? "Yes" : "No",
    ]),
  ];
  let a = document.createElement("a");
  a.download = "Huntboard-" + (report ? rd : day()) + ".csv";
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          records
            .map((r) =>
              r
                .map(
                  (x) =>
                    '"' +
                    String(x ?? "")
                      .replace(/^([=+@-])/, "'$1")
                      .replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv" },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function loginScreen(message = "") {
  session = "";
  sessionStorage.removeItem("huntboard-session");
  $("board").hidden = true;
  $("nav").innerHTML = "";
  $("sync").hidden = true;
  $("login").hidden = false;
  $("transfer").hidden = true;
  $("loginError").textContent = message;
}
function logout() {
  p = undefined;
  jobs = [];
  revision = 0;
  loginScreen();
}
$("loginForm").onsubmit = async (event) => {
  event.preventDefault();
  const button = $("loginForm").querySelector("button");
  button.disabled = true;
  $("loginError").textContent = "";
  try {
    const response = await fetch(apiBase + "/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: $("password").value }),
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Sign-in failed");
    session = data.token;
    sessionStorage.setItem("huntboard-session", session);
    $("password").value = "";
    $("login").hidden = true;
    $("sync").hidden = false;
    $("transfer").hidden = !Array.isArray(legacy?.jobs);
    await refresh();
  } catch (error) {
    $("loginError").textContent = error.message;
  } finally {
    button.disabled = false;
  }
};
async function api(body) {
  const headers = {
    Authorization: "Bearer " + session,
    "Content-Type": "application/json",
    "X-Huntboard": "1",
  };
  const response = await fetch(
    apiBase + "/api/board",
    body
      ? { method: "POST", headers, body: JSON.stringify(body) }
      : { headers, cache: "no-store" },
  );
  if (response.status === 401) {
    loginScreen("Session expired. Sign in again.");
    throw Error("Sign in again to continue.");
  }
  const state = await response.json();
  if (!response.ok) throw Error(state.error || "Could not sync");
  return state;
}
function notice(message, offline = false) {
  $("sync").className = offline ? "offline" : "";
  $("sync").innerHTML =
    esc(message) + ' <button onclick="refresh()">Refresh</button>';
}
function show(s) {
  const keep = ["q", "loc", "stage", "pay", "sub", "when"].map((k) => [
    k,
    $(k)?.value,
  ]);
  const different = revision !== s.revision || p === undefined;
  ({ jobs, revision, p } = s);
  indexJobs();
  $("board").hidden = false;
  draw();
  if (!different) {
    for (const [k, v] of keep)
      if (
        v !== undefined &&
        ($(k).tagName !== "SELECT" ||
          Array.from($(k).options).some((o) => o.value === v))
      )
        $(k).value = v;
    render();
  }
  notice(
    "Synced at " +
      new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      }) +
      " IST",
  );
}
async function refresh() {
  if (!session || busy || $("modal").open) return;
  busy = true;
  try {
    const s = await api();
    if (!$("modal").open) show(s);
  } catch (e) {
    notice("Sync unavailable. " + e.message, true);
  } finally {
    busy = false;
  }
}
async function save(body) {
  if (busy) return alert("Sync in progress. Save again in a moment.");
  busy = true;
  try {
    const s = await api(body);
    $("modal").close();
    show(s);
  } catch (e) {
    notice("Change unverified. Refresh before retrying.", true);
    alert(e.message);
  } finally {
    busy = false;
  }
}
async function migrate() {
  if (!legacy || busy) return;
  if (
    !confirm(
      "Import earlier jobs saved on this browser? Existing jobs and any edited online profile will be preserved.",
    )
  )
    return;
  busy = true;
  try {
    let s = await api();
    if (!s.revision && legacy.p)
      s = await api({ action: "profile", p: legacy.p, revision: 0 });
    let skipped = 0;
    for (const j of legacy.jobs) {
      if (s.jobs.some((x) => x.id === j.id)) continue;
      if (s.jobs.some((x) => keys(x).some((k) => keys(j).includes(k)))) {
        skipped++;
        continue;
      }
      s = await api({ action: "save", job: j });
    }
    show(s);
    if (!skipped) {
      localStorage.setItem("hunt1-imported", "yes");
      $("transfer").hidden = true;
    } else
      alert(
        skipped +
          " possible duplicates skipped. Your original browser data is still available.",
      );
  } catch (e) {
    notice("Import incomplete. " + e.message, true);
  } finally {
    busy = false;
  }
}
try {
  if (!localStorage.getItem("hunt1-imported"))
    legacy = JSON.parse(localStorage.getItem("hunt1"));
  if (session && Array.isArray(legacy?.jobs)) $("transfer").hidden = false;
} catch {}
if (session) refresh();
else loginScreen();
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
