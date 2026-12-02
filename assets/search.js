"use strict";

function closeNav(menu) {
  menu.classList.remove("is-pinned");
  menu.open = false;
}

function pinnedMenus() {
  return document.querySelectorAll(".nav-menu.is-pinned");
}

for (const menu of document.querySelectorAll(".nav-menu")) {
  const summary = menu.querySelector("summary");
  if (!summary) continue;

  summary.addEventListener("click", (event) => {
    event.preventDefault();
    const pin = !menu.classList.contains("is-pinned");
    for (const other of pinnedMenus()) {
      if (other !== menu) closeNav(other);
    }
    menu.classList.toggle("is-pinned", pin);
    menu.open = pin || menu.matches(":hover");
  });

  menu.addEventListener("mouseenter", () => {
    menu.open = true;
  });

  menu.addEventListener("mouseleave", () => {
    if (!menu.classList.contains("is-pinned")) menu.open = false;
  });

  menu.addEventListener("focusin", () => {
    menu.open = true;
  });

  menu.addEventListener("focusout", (event) => {
    if (menu.contains(event.relatedTarget)) return;
    if (!menu.classList.contains("is-pinned")) menu.open = false;
  });
}

document.addEventListener("click", (event) => {
  for (const menu of pinnedMenus()) {
    if (!menu.contains(event.target)) closeNav(menu);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  for (const menu of pinnedMenus()) closeNav(menu);
});

const form = document.querySelector(".site-search");
const toggle = document.querySelector(".search-toggle");
const pop = document.querySelector(".search-pop");
const input = document.querySelector("#site-search");
const panel = document.querySelector("#search-results");

if (form && toggle && pop && input && panel) {
  const pages = [
    { title: "News", kind: "Page", href: "/news/", text: "news updates articles" },
    { title: "Upcoming events", kind: "Page", href: "/events/", text: "upcoming events" },
    { title: "Past events, recaps", kind: "Page", href: "/past-events/", text: "past events recaps" },
    { title: "PAPI", kind: "Page", href: "/papi/", text: "penn ai pedagogy initiative projects" },
    { title: "Other projects", kind: "Page", href: "/other-projects/", text: "projects" },
    { title: "Teacher-Inventor Fellowship", kind: "Page", href: "/teacher-inventor-fellowship/", text: "fellowship partner learn" },
    { title: "Mission and pillars", kind: "Page", href: "/mission/", text: "mission pillars about people first trust safety ethics literacy pedagogy innovation infrastructure" },
    { title: "People", kind: "Page", href: "/team/", text: "people team about" }
  ];

  let records = null;
  let loading = null;
  let timer = 0;

  function published(list) {
    return (Array.isArray(list) ? list : []).filter((item) => {
      return item && String(item.status || "published").trim().toLowerCase() !== "hidden";
    });
  }

  function loadJson(url) {
    return fetch(url, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : []))
      .then((data) => (Array.isArray(data) ? data : []))
      .catch(() => []);
  }

  function external(url) {
    return /^https?:\/\//i.test(String(url || ""));
  }

  function load() {
    if (records) return Promise.resolve(records);
    if (loading) return loading;
    loading = Promise.all([
      loadJson("/news.json"),
      loadJson("/papi.json"),
      loadJson("/other-projects.json"),
      loadJson("/events.json"),
      loadJson("/past-events.json"),
      loadJson("/team.json")
    ]).then(([news, papi, other, events, past, team]) => {
      records = pages.concat(
        published(news).filter((article) => article.title && article.slug).map((article) => ({
          title: article.title,
          kind: "News",
          href: `/news/${article.slug}/`,
          text: `${article.title} ${article.summary || ""} ${article.body || ""}`
        })),
        published(papi).filter((project) => project.title).map((project) => ({
          title: project.title,
          kind: "PAPI",
          href: external(project.live_link) ? project.live_link : "/papi/",
          text: `${project.title} ${project.description || ""}`
        })),
        published(other).filter((project) => project.title).map((project) => ({
          title: project.title,
          kind: "Project",
          href: external(project.live_link) ? project.live_link : "/other-projects/",
          text: `${project.title} ${project.description || ""}`
        })),
        published(events).filter((event) => event.title).map((event) => ({
          title: event.title,
          kind: "Upcoming event",
          href: external(event.link) ? event.link : "/events/",
          text: `${event.title} ${event.summary || ""} ${event.location || ""}`
        })),
        published(past).filter((event) => event.title).map((event) => ({
          title: event.title,
          kind: "Past event",
          href: external(event.link) ? event.link : "/past-events/",
          text: `${event.title} ${event.summary || ""} ${event.location || ""}`
        })),
        published(team).filter((person) => person.name).map((person) => ({
          title: person.name,
          kind: person.role || "People",
          href: "/team/",
          text: `${person.name} ${person.role || ""} ${person.focused_role || person.focus || ""}`
        }))
      );
      return records;
    });
    return loading;
  }

  function hide() {
    panel.hidden = true;
  }

  function closeSearch() {
    hide();
    pop.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }

  function openSearch() {
    pop.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    input.focus();
    load();
  }

  function show(matches) {
    panel.replaceChildren();
    panel.hidden = false;
    if (!matches.length) {
      const empty = document.createElement("p");
      empty.className = "search-empty";
      empty.textContent = "No matches";
      panel.append(empty);
      return;
    }
    for (const match of matches) {
      const link = document.createElement("a");
      link.href = match.href;
      if (external(match.href)) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      const title = document.createElement("span");
      title.textContent = match.title;
      const kind = document.createElement("small");
      kind.textContent = match.kind;
      link.append(title, kind);
      panel.append(link);
    }
  }

  function run(query) {
    if (query.length < 2) {
      hide();
      return;
    }
    load().then((items) => {
      if (input.value.trim() !== query) return;
      const needle = query.toLowerCase();
      const matches = items
        .map((item) => {
          const title = item.title.toLowerCase();
          const text = item.text.toLowerCase();
          const rank = title.includes(needle) ? 2 : (text.includes(needle) ? 1 : 0);
          return { item, rank };
        })
        .filter((entry) => entry.rank > 0)
        .sort((a, b) => b.rank - a.rank || a.item.title.localeCompare(b.item.title))
        .slice(0, 8)
        .map((entry) => entry.item);
      show(matches);
    });
  }

  input.setAttribute("aria-controls", "search-results");
  toggle.addEventListener("click", () => {
    if (pop.hidden) openSearch();
    else closeSearch();
  });
  input.addEventListener("focus", () => load());
  input.addEventListener("input", () => {
    window.clearTimeout(timer);
    const query = input.value.trim();
    timer = window.setTimeout(() => run(query), 150);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    run(input.value.trim());
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeSearch();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !pop.hidden) closeSearch();
  });
  document.addEventListener("click", (event) => {
    if (!form.contains(event.target)) closeSearch();
  });
}
