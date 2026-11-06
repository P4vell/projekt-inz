import { useMemo, useState, type ReactNode } from "react";

type IconName =
  | "home"
  | "calendar"
  | "clock"
  | "users"
  | "sparkles"
  | "settings"
  | "search"
  | "bell"
  | "plus"
  | "chevron"
  | "arrow"
  | "check"
  | "video"
  | "link"
  | "more"
  | "x"
  | "menu"
  | "sun"
  | "moon"
  | "google"
  | "alert"
  | "copy"
  | "wand";

const paths: Record<IconName, ReactNode> = {
  home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5M9 21v-7h6v7" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.7M16 3.3a4 4 0 0 1 0 7.4" />
    </>
  ),
  sparkles: (
    <>
      <path d="m12 3 1.3 3.7L17 8l-3.7 1.3L12 13l-1.3-3.7L7 8l3.7-1.3L12 3ZM5 14l.8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8L5 14ZM19 13l.8 2.2 2.2.8-2.2.8L19 19l-.8-2.2L16 16l2.2-.8L19 13Z" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.6v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
  check: <path d="m5 12 4 4L19 6" />,
  video: (
    <>
      <rect x="3" y="6" width="13" height="12" rx="2" />
      <path d="m16 10 5-3v10l-5-3" />
    </>
  ),
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.1 1.1" />
      <path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.1-1.1" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
  x: <path d="m6 6 12 12M18 6 6 18" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5a8.5 8.5 0 1 0 12 12Z" />,
  google: (
    <path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.7 4.7 0 0 1-2 3v2.5h3.2c1.9-1.8 3-4.3 3-7.3ZM12 22c2.7 0 5-.9 6.6-2.4L15.4 17c-.9.6-2 .9-3.4.9a5.8 5.8 0 0 1-5.5-4H3.2v2.6A10 10 0 0 0 12 22ZM6.5 13.9a6 6 0 0 1 0-3.8V7.5H3.2A10 10 0 0 0 3.2 16l3.3-2.1ZM12 6.1c1.5 0 2.8.5 3.8 1.5l2.9-2.9A9.7 9.7 0 0 0 3.2 7.5l3.3 2.6A5.8 5.8 0 0 1 12 6.1Z" />
  ),
  alert: (
    <>
      <path d="M10.3 3.7 2.5 17.2A2 2 0 0 0 4.2 20h15.6a2 2 0 0 0 1.7-2.8L13.7 3.7a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </>
  ),
  wand: (
    <>
      <path d="m15 4 5 5L8 21H3v-5L15 4Z" />
      <path d="m13 6 5 5M6 3v3M4.5 4.5h3M19 16v4M17 18h4" />
    </>
  ),
};

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function Button({
  children,
  variant = "primary",
  size = "m",
  icon,
  onClick,
  disabled,
  className = "",
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "smart";
  size?: "s" | "m" | "l";
  icon?: IconName;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      className={`button button-${variant} button-${size} ${className}`}
      onClick={onClick}
      disabled={disabled}
    >
      {icon && <Icon name={icon} size={size === "s" ? 16 : 18} />}
      <span>{children}</span>
    </button>
  );
}

const nav = [
  { id: "start", label: "Pulpit", icon: "home" },
  { id: "kalendarz", label: "Kalendarz", icon: "calendar" },
  { id: "spotkania", label: "Spotkania", icon: "video" },
  { id: "typy", label: "Typy wydarzeń", icon: "link" },
  { id: "dostepnosc", label: "Dostępność", icon: "clock" },
  { id: "optymalizacja", label: "Inteligentne planowanie", icon: "sparkles" },
  { id: "integracje", label: "Integracje", icon: "google" },
  { id: "ustawienia", label: "Ustawienia", icon: "settings" },
] as const;

const week = [
  { day: "Pon.", date: "16", full: "poniedziałek, 16 listopada" },
  { day: "Wt.", date: "17", full: "wtorek, 17 listopada" },
  { day: "Śr.", date: "18", full: "środa, 18 listopada" },
  { day: "Czw.", date: "19", full: "czwartek, 19 listopada" },
  { day: "Pt.", date: "20", full: "piątek, 20 listopada" },
];

const events = [
  {
    day: 0,
    top: 16,
    height: 13,
    type: "busy",
    time: "08:00",
    title: "Skupienie",
    meta: "Kalendarz Google",
  },
  {
    day: 0,
    top: 48,
    height: 20,
    type: "own",
    time: "11:00",
    title: "Konsultacja • Julia",
    meta: "Google Meet",
  },
  {
    day: 1,
    top: 30,
    height: 13,
    type: "busy",
    time: "09:30",
    title: "Projekt Atlas",
    meta: "Zajęty",
  },
  {
    day: 1,
    top: 70,
    height: 16,
    type: "suggested",
    time: "13:30",
    title: "Optymalny termin",
    meta: "Wynik 94/100",
  },
  {
    day: 2,
    top: 22,
    height: 20,
    type: "own",
    time: "08:30",
    title: "Mentoring • Paweł",
    meta: "Google Meet",
  },
  {
    day: 2,
    top: 58,
    height: 13,
    type: "blocked",
    time: "12:30",
    title: "Przerwa",
    meta: "Czas skupienia",
  },
  {
    day: 3,
    top: 38,
    height: 13,
    type: "busy",
    time: "10:30",
    title: "Przegląd sprintu",
    meta: "Zajęty",
  },
  {
    day: 3,
    top: 78,
    height: 13,
    type: "own",
    time: "14:30",
    title: "Discovery call",
    meta: "Marek Wiśniewski",
  },
  {
    day: 4,
    top: 49,
    height: 16,
    type: "suggested",
    time: "11:00",
    title: "Optymalny termin",
    meta: "Wynik 91/100",
  },
];

function Sidebar({
  active,
  setActive,
  collapsed,
  setCollapsed,
}: {
  active: string;
  setActive: (id: string) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
}) {
  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="brand">
        <div className="brand-mark">
          <Icon name="calendar" size={20} />
        </div>
        <span>Termino</span>
      </div>
      <nav className="nav-list" aria-label="Główna nawigacja">
        {nav.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${active === item.id ? "active" : ""}`}
            onClick={() => setActive(item.id)}
            aria-current={active === item.id ? "page" : undefined}
          >
            <Icon name={item.icon as IconName} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <button className="nav-item" onClick={() => setActive("ustawienia")}>
          <Icon name="settings" />
          <span>Ustawienia</span>
        </button>
        <div className="profile-mini">
          <div className="avatar">AK</div>
          <div>
            <strong>Anna Kowalska</strong>
            <span>Plan Pro</span>
          </div>
          <Icon name="more" size={18} />
        </div>
        <button
          className="collapse-button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label="Zwiń nawigację"
        >
          <Icon name="chevron" size={18} />
          <span>Zwiń menu</span>
        </button>
      </div>
    </aside>
  );
}

function Topbar({
  onBooking,
  dark,
  setDark,
}: {
  onBooking: () => void;
  dark: boolean;
  setDark: (v: boolean) => void;
}) {
  return (
    <header className="topbar">
      <div className="mobile-brand">
        <div className="brand-mark">
          <Icon name="calendar" size={18} />
        </div>
        <strong>Termino</strong>
      </div>
      <label className="search">
        <Icon name="search" size={18} />
        <input aria-label="Szukaj" placeholder="Szukaj spotkania lub osoby…" />
        <kbd>⌘ K</kbd>
      </label>
      <div className="top-actions">
        <Button
          variant="secondary"
          size="s"
          icon="link"
          onClick={onBooking}
          className="preview-button"
        >
          Podgląd strony rezerwacji
        </Button>
        <button
          className="icon-button"
          onClick={() => setDark(!dark)}
          aria-label={dark ? "Włącz jasny motyw" : "Włącz ciemny motyw"}
        >
          <Icon name={dark ? "sun" : "moon"} />
        </button>
        <button className="icon-button notification" aria-label="Powiadomienia">
          <Icon name="bell" />
          <span />
        </button>
        <div className="avatar small">AK</div>
      </div>
    </header>
  );
}

function Stats() {
  const stats = [
    {
      label: "Spotkania w tym tygodniu",
      value: "8",
      note: "2 więcej niż tydzień temu",
      icon: "calendar",
    },
    {
      label: "Łączny czas spotkań",
      value: "5 h 30 min",
      note: "W limicie tygodniowym",
      icon: "clock",
    },
    {
      label: "Zaoszczędzony czas",
      value: "2 h 15 min",
      note: "Dzięki optymalizacji",
      icon: "sparkles",
      smart: true,
    },
  ];
  return (
    <div className="stats-grid">
      {stats.map((s) => (
        <article className="stat-card" key={s.label}>
          <div className={`stat-icon ${s.smart ? "smart" : ""}`}>
            <Icon name={s.icon as IconName} />
          </div>
          <div>
            <span>{s.label}</span>
            <strong>{s.value}</strong>
            <small className={s.smart ? "smart-text" : ""}>
              {s.smart && <Icon name="sparkles" size={13} />}
              {s.note}
            </small>
          </div>
        </article>
      ))}
    </div>
  );
}

function SmartPanel({ onAdd }: { onAdd: () => void }) {
  return (
    <section className="smart-panel">
      <div className="smart-heading">
        <div className="smart-icon">
          <Icon name="sparkles" />
        </div>
        <div>
          <span className="eyebrow">INTELIGENTNY PLAN DNIA</span>
          <h2>Najlepszy czas na spotkanie</h2>
        </div>
        <div className="score">
          <strong>94</strong>
          <span>/100</span>
        </div>
      </div>
      <p>
        Na podstawie Twojego kalendarza, preferencji i rytmu pracy ten termin najmniej zakłóci Twój
        dzień.
      </p>
      <div className="recommendation">
        <div className="date-tile">
          <span>WT.</span>
          <strong>17</strong>
          <small>LIS</small>
        </div>
        <div className="rec-info">
          <strong>Wtorek, 17 listopada</strong>
          <span>
            <Icon name="clock" size={16} /> 13:30–14:00 · Europe/Warsaw (CET)
          </span>
          <small>Pomiędzy blokami spotkań · 60 min do następnego wydarzenia</small>
        </div>
        <Button variant="smart" size="m" icon="plus" onClick={onAdd}>
          Dodaj spotkanie
        </Button>
      </div>
      <button className="text-link">
        Zobacz 3 inne polecane terminy <Icon name="arrow" size={16} />
      </button>
    </section>
  );
}

function WeekCalendar() {
  return (
    <section className="calendar-card">
      <div className="card-header">
        <div>
          <h2>Twój tydzień</h2>
          <p>16–20 listopada 2026</p>
        </div>
        <div className="calendar-actions">
          <div className="segmented">
            <button>‹</button>
            <button>Dziś</button>
            <button>›</button>
          </div>
          <Button variant="secondary" size="s" icon="calendar">
            Pełny kalendarz
          </Button>
        </div>
      </div>
      <div className="week-scroll">
        <div className="week-grid">
          <div className="timezone">CET</div>
          {week.map((d, i) => (
            <div className={`day-head ${i === 0 ? "today" : ""}`} key={d.day}>
              <span>{d.day}</span>
              <strong>{d.date}</strong>
            </div>
          ))}
          <div className="time-column">
            {["07:00", "09:00", "11:00", "13:00", "15:00", "17:00"].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          {week.map((d, day) => (
            <div className="day-column" key={d.date} aria-label={d.full}>
              {events
                .filter((e) => e.day === day)
                .map((e) => (
                  <button
                    key={e.time}
                    className={`calendar-event ${e.type}`}
                    style={{ top: `${e.top}%`, height: `${e.height}%` }}
                  >
                    <span>
                      {e.type === "suggested" && <Icon name="sparkles" size={12} />}
                      {e.time}
                    </span>
                    <strong>{e.title}</strong>
                    <small>{e.meta}</small>
                  </button>
                ))}
              {day === 0 && (
                <div className="now-line" style={{ top: "75%" }}>
                  <span>14:42</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="calendar-legend">
        <span>
          <i className="legend own" />
          Spotkanie Termino
        </span>
        <span>
          <i className="legend busy" />
          Zajęty w Google
        </span>
        <span>
          <i className="legend suggested" />
          Polecany termin
        </span>
      </div>
    </section>
  );
}

function Upcoming() {
  return (
    <aside className="upcoming-card">
      <div className="upcoming-head">
        <div>
          <h2>Nadchodzące</h2>
          <p>Dzisiaj, 16 listopada</p>
        </div>
        <button className="icon-button">
          <Icon name="more" />
        </button>
      </div>
      <div className="next-label">NASTĘPNE ZA 1 GODZ. 18 MIN</div>
      <div className="meeting-main">
        <div className="meeting-time">
          <strong>16:00</strong>
          <span>30 min</span>
        </div>
        <div className="meeting-details">
          <h3>Konsultacja wstępna</h3>
          <div className="person">
            <div className="avatar peach">PN</div>
            <span>Piotr Nowak</span>
          </div>
          <span>
            <Icon name="video" size={16} /> Google Meet
          </span>
        </div>
      </div>
      <div className="meeting-actions">
        <Button size="m" icon="video">
          Dołącz do spotkania
        </Button>
        <Button variant="secondary" size="m">
          Szczegóły
        </Button>
      </div>
      <div className="divider" />
      <div className="mini-meeting">
        <span>Jutro, 09:30</span>
        <strong>Mentoring biznesowy</strong>
        <small>z Julią Zielińską · 60 min</small>
      </div>
      <div className="mini-meeting">
        <span>Śr., 18 lis, 13:00</span>
        <strong>Konsultacja projektowa</strong>
        <small>z Tomaszem Wójcikiem · 45 min</small>
      </div>
      <button className="text-link">
        Wszystkie spotkania <Icon name="arrow" size={16} />
      </button>
    </aside>
  );
}

function Dashboard({ onAdd }: { onAdd: () => void }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="hello">Dzień dobry, Anno</span>
          <h1>Twój plan na dziś</h1>
          <p>Poniedziałek, 16 listopada 2026 · Masz dziś 3 spotkania.</p>
        </div>
        <Button size="m" icon="plus" onClick={onAdd}>
          Utwórz spotkanie
        </Button>
      </div>
      <Stats />
      <SmartPanel onAdd={onAdd} />
      <div className="dashboard-grid">
        <WeekCalendar />
        <Upcoming />
      </div>
    </>
  );
}

function PlaceholderPage({ id, onAdd }: { id: string; onAdd: () => void }) {
  const data: Record<string, { title: string; text: string; icon: IconName }> = {
    kalendarz: {
      title: "Kalendarz",
      text: "Zarządzaj tygodniem i zobacz wszystkie zsynchronizowane wydarzenia.",
      icon: "calendar",
    },
    spotkania: {
      title: "Spotkania",
      text: "Twórz typy spotkań i udostępniaj własne linki rezerwacji.",
      icon: "video",
    },
    dostepnosc: {
      title: "Dostępność",
      text: "Ustal godziny pracy, bufory i limity spotkań.",
      icon: "clock",
    },
    optymalizacja: {
      title: "Optymalizacja harmonogramu",
      text: "Dopasuj preferencje inteligentnego planowania do swojego rytmu pracy.",
      icon: "sparkles",
    },
    ustawienia: {
      title: "Ustawienia",
      text: "Zarządzaj kontem, integracjami i powiadomieniami.",
      icon: "settings",
    },
    typy: {
      title: "Typy wydarzeń",
      text: "Zarządzaj ofertą spotkań i publicznymi linkami.",
      icon: "link",
    },
    integracje: {
      title: "Integracje",
      text: "Połącz kalendarze i narzędzia do wideokonferencji.",
      icon: "google",
    },
  };
  const item = data[id] ?? data.kalendarz;
  if (id === "spotkania" || id === "typy")
    return <OrganizerListPage mode={id === "typy" ? "types" : "meetings"} onAdd={onAdd} />;
  if (id === "dostepnosc") return <AvailabilityPage />;
  if (id === "optymalizacja") return <OptimizationPage />;
  if (id === "integracje") return <IntegrationsPage />;
  if (id === "ustawienia") return <SettingsPage />;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="hello">TERMINO</span>
          <h1>{item.title}</h1>
          <p>{item.text}</p>
        </div>
        <Button icon="plus" onClick={onAdd}>
          Utwórz spotkanie
        </Button>
      </div>
      <div className="feature-page">
        <div className={`feature-icon ${id === "optymalizacja" ? "smart" : ""}`}>
          <Icon name={item.icon} size={28} />
        </div>
        <h2>
          {id === "optymalizacja"
            ? "Twój tydzień jest dobrze zbalansowany"
            : "Wszystko w jednym miejscu"}
        </h2>
        <p>
          {id === "optymalizacja"
            ? "Wynik harmonogramu 87/100. Możesz zyskać 45 minut czasu skupienia, grupując dwa spotkania we wtorek."
            : "Ta sekcja jest gotowa do dalszej konfiguracji. Najważniejsze dane z konta są już zsynchronizowane."}
        </p>
        <Button
          variant={id === "optymalizacja" ? "smart" : "primary"}
          icon={id === "optymalizacja" ? "wand" : item.icon}
        >
          {id === "optymalizacja" ? "Zoptymalizuj tydzień" : "Skonfiguruj teraz"}
        </Button>
      </div>
    </>
  );
}

function OrganizerListPage({ mode, onAdd }: { mode: "meetings" | "types"; onAdd: () => void }) {
  const rows =
    mode === "meetings"
      ? [
          ["Piotr Nowak", "Konsultacja wstępna", "Dziś, 16:00", "Potwierdzone"],
          ["Julia Zielińska", "Mentoring biznesowy", "Jutro, 09:30", "Oczekujące"],
          ["Tomasz Wójcik", "Konsultacja projektowa", "Śr., 18 lis, 13:00", "Potwierdzone"],
          ["Marek Wiśniewski", "Discovery call", "Czw., 19 lis, 14:30", "Przełożone"],
        ]
      : [
          ["Konsultacja wstępna", "30 min", "Google Meet", "Aktywny"],
          ["Mentoring biznesowy", "60 min", "Google Meet", "Aktywny"],
          ["Konsultacja projektowa", "45 min", "Telefon", "Aktywny"],
          ["Szybka rozmowa", "15 min", "Google Meet", "Wyłączony"],
        ];
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="hello">ZARZĄDZANIE</span>
          <h1>{mode === "meetings" ? "Spotkania" : "Typy wydarzeń"}</h1>
          <p>
            {mode === "meetings"
              ? "Zarządzaj rezerwacjami i uczestnikami."
              : "Konfiguruj ofertę i publiczne linki."}
          </p>
        </div>
        <Button icon="plus" onClick={onAdd}>
          {mode === "meetings" ? "Nowe spotkanie" : "Nowy typ wydarzenia"}
        </Button>
      </div>
      <section className="data-card">
        <div className="data-toolbar">
          <div className="tabs">
            {(mode === "meetings"
              ? ["Nadchodzące", "Oczekujące", "Przeszłe", "Anulowane"]
              : ["Aktywne", "Wszystkie"]
            ).map((tab, i) => (
              <button className={i === 0 ? "active" : ""} key={tab}>
                {tab}
              </button>
            ))}
          </div>
          <label className="search data-search">
            <Icon name="search" size={17} />
            <input placeholder="Szukaj…" />
          </label>
          <Button variant="secondary" size="s">
            Filtry
          </Button>
        </div>
        <div className={mode === "types" ? "event-type-grid" : "data-table"}>
          {rows.map((row, i) => (
            <article className={mode === "types" ? "event-type-card" : "data-row"} key={row[0]}>
              <div className={`row-avatar color-${i}`}>
                {mode === "meetings" ? row[0][0] : <Icon name="video" />}
              </div>
              <div className="row-main">
                <strong>{row[0]}</strong>
                <span>{row[1]}</span>
              </div>
              <span className="row-date">{row[2]}</span>
              <span
                className={`status status-${i === 1 ? "pending" : i === 3 ? "muted" : "success"}`}
              >
                {row[3]}
              </span>
              {mode === "types" && (
                <button className="copy-action">
                  <Icon name="copy" size={16} /> Kopiuj link
                </button>
              )}
              <button className="icon-button">
                <Icon name="more" />
              </button>
            </article>
          ))}
        </div>
        <div className="pagination">
          <span>Wyświetlono 4 z 24</span>
          <div className="segmented">
            <button>‹</button>
            <button>1</button>
            <button>›</button>
          </div>
        </div>
      </section>
    </>
  );
}

function AvailabilityPage() {
  const days = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"];
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="hello">HARMONOGRAMY</span>
          <h1>Dostępność</h1>
          <p>Ustal, kiedy można rezerwować spotkania.</p>
        </div>
        <Button icon="plus">Nowy harmonogram</Button>
      </div>
      <div className="settings-layout">
        <aside className="schedule-list">
          <span className="eyebrow">TWOJE HARMONOGRAMY</span>
          <button className="selected">
            <strong>Godziny pracy</strong>
            <small>Domyślny · 3 typy spotkań</small>
          </button>
          <button>
            <strong>Korepetycje wieczorne</strong>
            <small>2 typy spotkań</small>
          </button>
        </aside>
        <section className="settings-card">
          <div className="section-heading">
            <div>
              <h2>Godziny pracy</h2>
              <p>Europe/Warsaw (CET)</p>
            </div>
            <Button variant="secondary" size="s">
              Kopiuj godziny
            </Button>
          </div>
          <div className="hours-list">
            {days.map((day, i) => (
              <div className={`hours-row ${i > 4 ? "off" : ""}`} key={day}>
                <button className={`toggle ${i <= 4 ? "on" : ""}`}>
                  <i />
                </button>
                <strong>{day}</strong>
                {i <= 4 ? (
                  <>
                    <span>09:00</span>
                    <b>–</b>
                    <span>{i === 4 ? "15:00" : "17:00"}</span>
                    <button className="icon-button">
                      <Icon name="plus" size={17} />
                    </button>
                  </>
                ) : (
                  <small>Niedostępny</small>
                )}
              </div>
            ))}
          </div>
          <div className="section-heading overrides">
            <div>
              <h2>Wyjątki dat</h2>
              <p>Urlopy, dni wolne i niestandardowe godziny.</p>
            </div>
            <Button variant="secondary" size="s" icon="plus">
              Dodaj wyjątek
            </Button>
          </div>
          <div className="override-row">
            <Icon name="calendar" />
            <div>
              <strong>24–26 grudnia 2026</strong>
              <span>Urlop · Niedostępny</span>
            </div>
            <span className="status status-muted">Dzień wolny</span>
          </div>
        </section>
      </div>
    </>
  );
}

function OptimizationPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="hello smart-label">INTELIGENTNE PLANOWANIE</span>
          <h1>Zdrowszy rytm pracy</h1>
          <p>Optymalizuj spotkania, chroniąc czas na skupienie.</p>
        </div>
        <Button variant="smart" icon="wand">
          Zoptymalizuj tydzień
        </Button>
      </div>
      <div className="optimization-grid">
        <section className="score-card">
          <div className="gauge">
            <div>
              <strong>78</strong>
              <span>/100</span>
            </div>
          </div>
          <div>
            <span className="eyebrow">WYNIK HARMONOGRAMU</span>
            <h2>Dobry, ale możesz zyskać więcej skupienia</h2>
            <p>Największy potencjał poprawy: fragmentacja środy.</p>
          </div>
        </section>
        <section className="breakdown-card">
          {[
            ["Czas skupienia", "82%"],
            ["Bufory", "91%"],
            ["Fragmentacja", "64%"],
            ["Przeciążenie", "76%"],
          ].map((x) => (
            <div key={x[0]}>
              <span>{x[0]}</span>
              <div className="meter">
                <i style={{ width: x[1] }} />
              </div>
              <strong>{x[1]}</strong>
            </div>
          ))}
        </section>
      </div>
      <section className="heatmap-card">
        <div className="section-heading">
          <div>
            <h2>Obciążenie tygodnia</h2>
            <p>Im ciemniejsze pole, tym więcej spotkań.</p>
          </div>
          <span className="status smart-status">
            <Icon name="sparkles" size={14} /> Analiza na żywo
          </span>
        </div>
        <div className="heatmap">
          {week.map((d, day) => (
            <div key={d.day}>
              <strong>{d.day}</strong>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <i className={`heat-${(day + i * 2) % 5}`} key={i} />
              ))}
            </div>
          ))}
        </div>
      </section>
      <div className="recommendations">
        <div className="section-heading">
          <div>
            <h2>Rekomendacje</h2>
            <p>2 sposoby na spokojniejszy tydzień.</p>
          </div>
        </div>
        {[
          [
            "Przenieś 2 spotkania na wtorek",
            "Zyskasz 3 godziny nieprzerwanego czasu skupienia w środę.",
            "+12 pkt",
          ],
          ["Dodaj 15-minutowy bufor", "Unikniesz trzech spotkań bez przerwy w czwartek.", "+6 pkt"],
        ].map((x) => (
          <article className="recommendation-card" key={x[0]}>
            <div className="smart-icon">
              <Icon name="sparkles" />
            </div>
            <div>
              <h3>{x[0]}</h3>
              <p>{x[1]}</p>
              <span>{x[2]}</span>
            </div>
            <Button variant="smart" size="s">
              Zastosuj
            </Button>
            <Button variant="ghost" size="s">
              Odrzuć
            </Button>
          </article>
        ))}
      </div>
    </>
  );
}

function IntegrationsPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="hello">POŁĄCZENIA</span>
          <h1>Integracje</h1>
          <p>Połącz narzędzia, których używasz każdego dnia.</p>
        </div>
      </div>
      <section className="integration-main">
        <div className="integration-logo">
          <Icon name="google" size={28} />
        </div>
        <div className="integration-title">
          <h2>Google Calendar</h2>
          <p>anna.kowalska@gmail.com</p>
        </div>
        <span className="status status-success">
          <Icon name="check" size={14} /> Połączono
        </span>
        <div className="sync-line">
          <span>Zsynchronizowano 2 min temu</span>
          <Button variant="secondary" size="s">
            Synchronizuj teraz
          </Button>
        </div>
        {["Kalendarz główny", "Praca"].map((x, i) => (
          <div className="calendar-source" key={x}>
            <span className={`calendar-dot ${i ? "warning" : "primary"}`} />
            <div>
              <strong>{x}</strong>
              <small>Sprawdzaj konflikty {i ? "" : "· Zapisuj wydarzenia"}</small>
            </div>
            <button className="toggle on">
              <i />
            </button>
          </div>
        ))}
      </section>
      <h2 className="coming-title">Pozostałe integracje</h2>
      <div className="integration-grid">
        {["Outlook", "Apple Calendar", "Zoom", "Microsoft Teams", "Powiadomienia e-mail"].map(
          (name, i) => (
            <article key={name}>
              <div className="integration-logo">
                <Icon name={i < 2 ? "calendar" : i < 4 ? "video" : "bell"} />
              </div>
              <div>
                <strong>{name}</strong>
                <span>Rozszerz możliwości Termino</span>
              </div>
              <span className="status status-muted">Wkrótce</span>
            </article>
          ),
        )}
      </div>
    </>
  );
}

function SettingsPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="hello">KONTO</span>
          <h1>Ustawienia</h1>
          <p>Zarządzaj profilem i bezpieczeństwem.</p>
        </div>
        <Button>Zapisz zmiany</Button>
      </div>
      <section className="data-card">
        <div className="tabs settings-tabs">
          {["Profil", "Konto", "Bezpieczeństwo", "Strefa zagrożenia"].map((x, i) => (
            <button className={i === 0 ? "active" : ""} key={x}>
              {x}
            </button>
          ))}
        </div>
        <div className="profile-form">
          <div className="avatar host">AK</div>
          <Button variant="secondary" size="s">
            Zmień zdjęcie
          </Button>
          <label className="field">
            <span>Imię i nazwisko</span>
            <input defaultValue="Anna Kowalska" />
          </label>
          <label className="field">
            <span>Opis profilu</span>
            <input defaultValue="Pomagam małym firmom układać skuteczną strategię." />
          </label>
          <label className="field">
            <span>Publiczny link</span>
            <input defaultValue="termino.pl/anna-kowalska" />
          </label>
          <label className="field">
            <span>Strefa czasowa</span>
            <input defaultValue="Europe/Warsaw (CET)" />
          </label>
        </div>
      </section>
    </>
  );
}

function CreateModal({ onClose }: { onClose: () => void }) {
  const [selected, setSelected] = useState("13:30");
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="modal-head">
          <div className="smart-icon">
            <Icon name="wand" />
          </div>
          <div>
            <span className="eyebrow">NOWE SPOTKANIE</span>
            <h2 id="modal-title">Wybierz najlepszy termin</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Zamknij">
            <Icon name="x" />
          </button>
        </div>
        <div className="conflict-alert">
          <Icon name="alert" />
          <div>
            <strong>Wykryliśmy możliwy konflikt</strong>
            <span>
              Wybrany czas 13:00 koliduje z blokiem pracy głębokiej. Mamy lepsze propozycje.
            </span>
          </div>
        </div>
        <label className="field">
          <span>Tytuł spotkania</span>
          <input defaultValue="Konsultacja projektowa" />
        </label>
        <div className="field">
          <span>Polecane terminy</span>
          <div className="slot-list">
            {["13:30", "14:30", "Piątek, 11:00"].map((slot, i) => (
              <button
                key={slot}
                onClick={() => setSelected(slot)}
                className={`slot ${selected === slot ? "selected" : ""}`}
              >
                <Icon name="sparkles" size={16} />
                <span>
                  <strong>{slot}</strong>
                  <small>{i < 2 ? "wt., 17 listopada · 30 min" : "20 listopada · 30 min"}</small>
                </span>
                <b>{[94, 91, 88][i]}/100</b>
                {selected === slot && <Icon name="check" size={17} />}
              </button>
            ))}
          </div>
        </div>
        <div className="modal-footer">
          <Button variant="ghost" onClick={onClose}>
            Anuluj
          </Button>
          <Button icon="calendar" onClick={onClose}>
            Utwórz spotkanie
          </Button>
        </div>
      </div>
    </div>
  );
}

function PublicHeader({ onLogin, onStart }: { onLogin: () => void; onStart: () => void }) {
  return (
    <header className="public-header">
      <div className="brand">
        <div className="brand-mark">
          <Icon name="calendar" size={20} />
        </div>
        <span>Termino</span>
      </div>
      <nav>
        <button>Funkcje</button>
        <button>Jak to działa</button>
        <button>Dla kogo</button>
        <button>FAQ</button>
      </nav>
      <div>
        <Button variant="ghost" onClick={onLogin}>
          Zaloguj się
        </Button>
        <Button onClick={onStart}>Wypróbuj bezpłatnie</Button>
      </div>
    </header>
  );
}

function LandingPage({
  onLogin,
  onStart,
  onDemo,
}: {
  onLogin: () => void;
  onStart: () => void;
  onDemo: () => void;
}) {
  const [faq, setFaq] = useState(0);
  return (
    <div className="landing">
      <PublicHeader onLogin={onLogin} onStart={onStart} />
      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="hero-badge">
              <Icon name="sparkles" size={15} /> Inteligentniejsze planowanie spotkań
            </span>
            <h1>Umawiaj spotkania bez wymiany 10 maili</h1>
            <p>
              Udostępnij swój link, zsynchronizuj Google Calendar i pozwól Termino znaleźć najlepszy
              czas — bez konfliktów i chaosu.
            </p>
            <div className="hero-actions">
              <Button size="l" onClick={onStart}>
                Zacznij bezpłatnie <Icon name="arrow" />
              </Button>
              <Button size="l" variant="secondary" onClick={onDemo}>
                Zobacz, jak działa
              </Button>
            </div>
            <small>Bez karty płatniczej · Konfiguracja w 3 minuty</small>
          </div>
          <div className="product-shot">
            <div className="shot-top">
              <span />
              <span />
              <span />
              <strong>Twój tydzień</strong>
            </div>
            <div className="shot-body">
              <div className="shot-sidebar">
                {[1, 2, 3, 4].map((x) => (
                  <i key={x} />
                ))}
              </div>
              <div className="shot-calendar">
                {week.map((d, i) => (
                  <div key={d.day}>
                    <strong>{d.day}</strong>
                    <span className={i === 1 ? "smart-block" : ""}>
                      {i === 1 ? "Polecane 13:30" : i === 3 ? "Discovery call" : " "}
                    </span>
                    <span className={i === 0 ? "event-block" : ""}>
                      {i === 0 ? "Konsultacja" : " "}
                    </span>
                  </div>
                ))}
              </div>
              <div className="floating-score">
                <Icon name="sparkles" />
                <div>
                  <strong>94/100</strong>
                  <span>Optymalny termin</span>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="logo-line">
          <span>Stworzone dla tych, którzy cenią swój czas</span>
          <div>
            {["Freelancerzy", "Korepetytorzy", "Konsultanci", "Małe firmy", "Zespoły"].map((x) => (
              <strong key={x}>{x}</strong>
            ))}
          </div>
        </section>
        <section className="marketing-section">
          <div className="section-intro">
            <span className="hello">WSZYSTKO POD KONTROLĄ</span>
            <h2>Twój kalendarz pracuje za Ciebie</h2>
            <p>Mniej ręcznego planowania. Więcej czasu na pracę, która ma znaczenie.</p>
          </div>
          <div className="feature-grid">
            {[
              [
                "google",
                "Integracja z Google Calendar",
                "Dwukierunkowa synchronizacja automatycznie blokuje zajęte terminy.",
              ],
              [
                "alert",
                "Brak konfliktów",
                "Termino sprawdza wszystkie kalendarze, zanim potwierdzi rezerwację.",
              ],
              [
                "sparkles",
                "Inteligentne sugestie",
                "Algorytm wybiera terminy, które chronią Twój czas skupienia.",
              ],
            ].map((x, i) => (
              <article className={i === 2 ? "smart-feature" : ""} key={x[1]}>
                <div>
                  <Icon name={x[0] as IconName} />
                </div>
                <h3>{x[1]}</h3>
                <p>{x[2]}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="steps-section">
          <div className="section-intro">
            <span className="hello">PROSTE OD PIERWSZEGO KLIKU</span>
            <h2>Gotowe w trzy kroki</h2>
          </div>
          <div className="steps">
            {[
              ["01", "Połącz kalendarz", "Bezpiecznie połącz konto Google i wybierz kalendarze."],
              ["02", "Ustaw dostępność", "Określ godziny pracy, bufory i preferencje spotkań."],
              [
                "03",
                "Udostępnij link",
                "Klienci wybierają termin, a wydarzenie trafia do kalendarza.",
              ],
            ].map((x) => (
              <article key={x[0]}>
                <span>{x[0]}</span>
                <div className="step-icon">
                  <Icon name={x[0] === "01" ? "google" : x[0] === "02" ? "clock" : "link"} />
                </div>
                <h3>{x[1]}</h3>
                <p>{x[2]}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="faq-section">
          <div>
            <span className="hello">FAQ</span>
            <h2>Najczęstsze pytania</h2>
            <p>Wszystko, co warto wiedzieć przed pierwszą rezerwacją.</p>
          </div>
          <div className="faq-list">
            {[
              [
                "Czy Termino działa z Google Calendar?",
                "Tak. Synchronizacja jest dwukierunkowa i działa automatycznie w tle.",
              ],
              [
                "Czy zaproszone osoby muszą mieć konto?",
                "Nie. Rezerwacja odbywa się przez publiczny link, bez logowania.",
              ],
              [
                "Jak działają inteligentne sugestie?",
                "Analizujemy obciążenie, bufory i czas skupienia, aby wskazać najzdrowszy termin.",
              ],
              [
                "Czy mogę anulować plan w dowolnym momencie?",
                "Tak, bez okresu wypowiedzenia i ukrytych opłat.",
              ],
            ].map((x, i) => (
              <article key={x[0]}>
                <button onClick={() => setFaq(i)}>
                  <strong>{x[0]}</strong>
                  <span>{faq === i ? "−" : "+"}</span>
                </button>
                {faq === i && <p>{x[1]}</p>}
              </article>
            ))}
          </div>
        </section>
        <section className="final-cta">
          <div className="smart-icon">
            <Icon name="sparkles" />
          </div>
          <h2>Odzyskaj czas na ważną pracę</h2>
          <p>Dołącz do profesjonalistów, którzy planują spotkania spokojniej.</p>
          <Button size="l" onClick={onStart}>
            Utwórz bezpłatne konto <Icon name="arrow" />
          </Button>
        </section>
      </main>
      <footer className="public-footer">
        <div className="brand">
          <div className="brand-mark">
            <Icon name="calendar" />
          </div>
          <span>Termino</span>
        </div>
        <span>© 2026 Termino. Wszystkie prawa zastrzeżone.</span>
        <div>
          <button>Polityka prywatności</button>
          <button>Regulamin</button>
          <button>Kontakt</button>
        </div>
      </footer>
    </div>
  );
}

function AuthPage({
  mode,
  onMode,
  onSuccess,
  onBack,
}: {
  mode: "login" | "register" | "reset";
  onMode: (m: "login" | "register" | "reset") => void;
  onSuccess: () => void;
  onBack: () => void;
}) {
  const [sent, setSent] = useState(false);
  return (
    <div className="auth-page">
      <button className="auth-back" onClick={onBack}>
        ← Wróć na stronę główną
      </button>
      <div className="auth-brand">
        <div className="brand-mark">
          <Icon name="calendar" />
        </div>
        <strong>Termino</strong>
      </div>
      <section className="auth-card">
        {mode === "reset" && sent ? (
          <>
            <div className="success-icon">
              <Icon name="check" size={28} />
            </div>
            <h1>Sprawdź skrzynkę</h1>
            <p>Wysłaliśmy link do ustawienia nowego hasła na anna@firma.pl.</p>
            <Button className="auth-submit" onClick={() => onMode("login")}>
              Wróć do logowania
            </Button>
          </>
        ) : (
          <>
            <div className="auth-heading">
              <h1>
                {mode === "login"
                  ? "Witaj ponownie"
                  : mode === "register"
                    ? "Utwórz konto"
                    : "Zresetuj hasło"}
              </h1>
              <p>
                {mode === "login"
                  ? "Zaloguj się, aby zarządzać swoim kalendarzem."
                  : mode === "register"
                    ? "Zacznij planować spokojniej — bezpłatnie."
                    : "Podaj adres e-mail, a wyślemy Ci bezpieczny link."}
              </p>
            </div>
            {mode !== "reset" && (
              <>
                <Button
                  variant="secondary"
                  size="l"
                  icon="google"
                  className="google-button"
                  onClick={onSuccess}
                >
                  Kontynuuj przez Google
                </Button>
                <div className="auth-divider">
                  <span>lub użyj adresu e-mail</span>
                </div>
              </>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                mode === "reset" ? setSent(true) : onSuccess();
              }}
            >
              {mode === "register" && (
                <label className="field">
                  <span>Imię i nazwisko</span>
                  <input placeholder="Anna Kowalska" />
                </label>
              )}
              <label className="field">
                <span>Adres e-mail</span>
                <input type="email" placeholder="anna@firma.pl" />
              </label>
              {mode !== "reset" && (
                <label className="field">
                  <span>Hasło</span>
                  <input type="password" placeholder="Minimum 8 znaków" />
                  {mode === "register" && (
                    <div className="strength">
                      <i />
                      <i />
                      <i />
                      <i />
                      <span>Silne hasło</span>
                    </div>
                  )}
                </label>
              )}
              {mode === "login" && (
                <button type="button" className="forgot" onClick={() => onMode("reset")}>
                  Nie pamiętasz hasła?
                </button>
              )}
              {mode === "register" && (
                <label className="check-row">
                  <input type="checkbox" defaultChecked />
                  <span>Akceptuję Regulamin i Politykę prywatności.</span>
                </label>
              )}
              <Button size="l" className="auth-submit">
                {mode === "login"
                  ? "Zaloguj się"
                  : mode === "register"
                    ? "Utwórz konto"
                    : "Wyślij link"}
              </Button>
            </form>
            {mode !== "reset" && (
              <p className="auth-switch">
                {mode === "login" ? "Nie masz konta?" : "Masz już konto?"}{" "}
                <button onClick={() => onMode(mode === "login" ? "register" : "login")}>
                  {mode === "login" ? "Zarejestruj się" : "Zaloguj się"}
                </button>
              </p>
            )}
          </>
        )}
      </section>
      <small className="auth-legal">Chronimy Twoje dane zgodnie z RODO.</small>
    </div>
  );
}

function Onboarding({ onFinish }: { onFinish: () => void }) {
  const [step, setStep] = useState(1);
  return (
    <div className="onboarding">
      <header>
        <div className="brand">
          <div className="brand-mark">
            <Icon name="calendar" />
          </div>
          <span>Termino</span>
        </div>
        <button>Pomiń konfigurację</button>
      </header>
      <div className="progress-wrap">
        <div className="progress-label">
          <span>Krok {step} z 4</span>
          <span>
            {step === 1
              ? "Twój profil"
              : step === 2
                ? "Połącz kalendarz"
                : step === 3
                  ? "Dostępność"
                  : "Preferencje"}
          </span>
        </div>
        <div className="progress-bar">
          <i style={{ width: `${step * 25}%` }} />
        </div>
      </div>
      <main className="onboarding-card">
        {step === 1 && (
          <>
            <div className="onboarding-icon">
              <Icon name="users" />
            </div>
            <h1>Stwórz swój profil</h1>
            <p>Te informacje zobaczą osoby rezerwujące spotkanie.</p>
            <div className="avatar-upload">
              <div className="avatar host">AK</div>
              <Button variant="secondary" size="s">
                Dodaj zdjęcie
              </Button>
            </div>
            <label className="field">
              <span>Imię i nazwisko</span>
              <input defaultValue="Anna Kowalska" />
            </label>
            <label className="field">
              <span>Twój publiczny adres</span>
              <div className="input-prefix">
                <span>termino.pl/</span>
                <input defaultValue="anna-kowalska" />
                <Icon name="check" />
              </div>
              <small className="valid">Adres jest dostępny</small>
            </label>
          </>
        )}
        {step === 2 && (
          <>
            <div className="onboarding-icon google">
              <Icon name="google" />
            </div>
            <h1>Połącz Google Calendar</h1>
            <p>Automatycznie blokuj zajęte terminy i dodawaj nowe spotkania.</p>
            <div className="permission-list">
              {[
                ["calendar", "Sprawdzanie dostępności", "Widzimy tylko status zajęty/wolny."],
                ["plus", "Tworzenie wydarzeń", "Dodajemy potwierdzone rezerwacje."],
                ["check", "Pełna kontrola", "Możesz rozłączyć konto w każdej chwili."],
              ].map((x) => (
                <div key={x[1]}>
                  <Icon name={x[0] as IconName} />
                  <span>
                    <strong>{x[1]}</strong>
                    <small>{x[2]}</small>
                  </span>
                </div>
              ))}
            </div>
            <Button size="l" icon="google" className="auth-submit">
              Połącz konto Google
            </Button>
          </>
        )}
        {step === 3 && (
          <>
            <div className="onboarding-icon">
              <Icon name="clock" />
            </div>
            <h1>Kiedy pracujesz?</h1>
            <p>Ustaw godziny dostępności. Zawsze możesz je później zmienić.</p>
            <div className="timezone-line">
              <Icon name="google" />
              <div>
                <span>Strefa czasowa</span>
                <strong>Europe/Warsaw (CET)</strong>
              </div>
              <button>Zmień</button>
            </div>
            <div className="setup-hours">
              {["Pon.–Czw.", "Piątek", "Sob.–Niedz."].map((x, i) => (
                <div key={x}>
                  <strong>{x}</strong>
                  <span>
                    {i === 2 ? "Niedostępny" : i === 1 ? "09:00 — 15:00" : "09:00 — 17:00"}
                  </span>
                  <button className={`toggle ${i < 2 ? "on" : ""}`}>
                    <i />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
        {step === 4 && (
          <>
            <div className="onboarding-icon smart">
              <Icon name="sparkles" />
            </div>
            <h1>Dopasuj planowanie do siebie</h1>
            <p>Termino użyje tych preferencji, aby polecać najlepsze terminy.</p>
            <div className="preference-list">
              <div>
                <span>Preferowana pora spotkań</span>
                <div className="choice-chips">
                  <button>Rano</button>
                  <button className="selected">Po południu</button>
                  <button>Wieczorem</button>
                </div>
              </div>
              <div>
                <span>Maksymalna liczba spotkań dziennie</span>
                <div className="stepper">
                  <button>−</button>
                  <strong>4</strong>
                  <button>+</button>
                </div>
              </div>
              <div>
                <span>Bufor między spotkaniami</span>
                <strong>15 minut</strong>
              </div>
              <div>
                <span>Chroń bloki czasu skupienia</span>
                <button className="toggle on">
                  <i />
                </button>
              </div>
            </div>
          </>
        )}
        <div className="onboarding-actions">
          {step > 1 && (
            <Button variant="ghost" onClick={() => setStep(step - 1)}>
              Wstecz
            </Button>
          )}
          <Button onClick={() => (step < 4 ? setStep(step + 1) : onFinish())}>
            {step === 4 ? "Zakończ konfigurację" : "Dalej"} <Icon name="arrow" size={17} />
          </Button>
        </div>
      </main>
    </div>
  );
}

function BookingView({ onClose }: { onClose: () => void }) {
  const [day, setDay] = useState(1);
  const [time, setTime] = useState("13:30");
  const [step, setStep] = useState(1);
  const slots = ["09:00", "10:30", "13:30", "14:30", "16:00"];
  return (
    <div className="booking-page">
      <header className="booking-header">
        <div className="brand">
          <div className="brand-mark">
            <Icon name="calendar" size={20} />
          </div>
          <span>Termino</span>
        </div>
        <Button variant="ghost" icon="x" onClick={onClose}>
          Zamknij podgląd
        </Button>
      </header>
      <main className="booking-shell">
        <section className="host-panel">
          <div className="avatar host">AK</div>
          <span className="eyebrow">ANNA KOWALSKA</span>
          <h1>Konsultacja wstępna</h1>
          <p>
            30-minutowa rozmowa, podczas której poznam Twój projekt i zaproponuję kolejne kroki.
          </p>
          <ul>
            <li>
              <Icon name="clock" />
              30 minut
            </li>
            <li>
              <Icon name="video" />
              Google Meet
            </li>
            <li>
              <Icon name="google" />
              Europe/Warsaw (CET)
            </li>
          </ul>
          <div className="host-note">
            <Icon name="sparkles" />
            <span>Terminy oznaczone gwiazdką są najlepiej dopasowane do kalendarza Anny.</span>
          </div>
        </section>
        <section className="date-panel">
          {step === 3 ? (
            <div className="booking-success">
              <div className="success-icon">
                <Icon name="check" size={28} />
              </div>
              <span className="step">REZERWACJA POTWIERDZONA</span>
              <h2>Do zobaczenia!</h2>
              <p>Potwierdzenie i link do Google Meet wysłaliśmy na Twój adres e-mail.</p>
              <div className="meeting-summary">
                <strong>Wtorek, 17 listopada 2026</strong>
                <span>{time}–14:00 · Europe/Warsaw (CET)</span>
                <span>Konsultacja wstępna z Anną Kowalską</span>
              </div>
              <Button variant="secondary" size="l" icon="google">
                Dodaj do kalendarza Google
              </Button>
              <div className="success-links">
                <button>Przełóż spotkanie</button>
                <button>Anuluj spotkanie</button>
              </div>
            </div>
          ) : step === 2 ? (
            <div className="booking-form">
              <span className="step">KROK 2 Z 3</span>
              <h2>Podaj swoje dane</h2>
              <div className="chosen-slot">
                <Icon name="calendar" />
                <div>
                  <strong>Wtorek, 17 listopada · {time}</strong>
                  <span>30 min · Google Meet</span>
                </div>
                <button onClick={() => setStep(1)}>Zmień</button>
              </div>
              <label className="field">
                <span>Imię i nazwisko</span>
                <input placeholder="Piotr Nowak" />
              </label>
              <label className="field">
                <span>Adres e-mail</span>
                <input type="email" placeholder="piotr@firma.pl" />
              </label>
              <label className="field">
                <span>O czym chcesz porozmawiać?</span>
                <input placeholder="Krótko opisz temat spotkania" />
              </label>
              <label className="field">
                <span>
                  Dodatkowe uwagi <small>(opcjonalnie)</small>
                </span>
                <input placeholder="Wszystko, co warto wiedzieć" />
              </label>
              <Button size="l" className="continue-button" onClick={() => setStep(3)}>
                Potwierdź rezerwację
              </Button>
              <p className="privacy-note">
                Klikając przycisk, akceptujesz warunki rezerwacji i politykę prywatności.
              </p>
            </div>
          ) : (
            <>
              <div className="booking-title">
                <div>
                  <span className="step">KROK 1 Z 3</span>
                  <h2>Wybierz termin</h2>
                </div>
                <button className="timezone-button">
                  <Icon name="google" size={17} /> Europe/Warsaw
                </button>
              </div>
              <div className="mini-calendar-head">
                <button className="icon-button">‹</button>
                <strong>Listopad 2026</strong>
                <button className="icon-button">›</button>
              </div>
              <div className="date-strip">
                {week.map((d, i) => (
                  <button
                    key={d.date}
                    className={`${day === i ? "selected" : ""} ${i === 2 ? "disabled" : ""}`}
                    onClick={() => i !== 2 && setDay(i)}
                    disabled={i === 2}
                  >
                    <span>{d.day}</span>
                    <strong>{d.date}</strong>
                    {i === 1 && <i />}
                  </button>
                ))}
              </div>
              <div className="slot-heading">
                <strong>{week[day].full}</strong>
                <span>5 dostępnych terminów</span>
              </div>
              <div className="public-slots">
                {slots.map((s, i) => (
                  <button
                    key={s}
                    className={`${time === s ? "selected" : ""} ${i === 2 || i === 3 ? "suggested" : ""}`}
                    onClick={() => setTime(s)}
                  >
                    {(i === 2 || i === 3) && <Icon name="sparkles" size={16} />}
                    <span>{s}</span>
                    {time === s && <Icon name="check" size={17} />}
                  </button>
                ))}
              </div>
              <Button size="l" className="continue-button" icon="arrow" onClick={() => setStep(2)}>
                Dalej — podaj dane
              </Button>
            </>
          )}
        </section>
      </main>
      <footer className="booking-footer">
        <span>
          Obsługiwane przez <strong>Termino</strong>
        </span>
        <span>Polityka prywatności</span>
      </footer>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<"landing" | "auth" | "onboarding" | "app">("landing");
  const [authMode, setAuthMode] = useState<"login" | "register" | "reset">("login");
  const [active, setActive] = useState("start");
  const [collapsed, setCollapsed] = useState(false);
  const [modal, setModal] = useState(false);
  const [booking, setBooking] = useState(false);
  const [dark, setDark] = useState(false);
  const activeLabel = useMemo(
    () => nav.find((n) => n.id === active)?.label ?? "Ustawienia",
    [active],
  );

  if (booking) return <BookingView onClose={() => setBooking(false)} />;
  if (view === "landing")
    return (
      <LandingPage
        onLogin={() => {
          setAuthMode("login");
          setView("auth");
        }}
        onStart={() => {
          setAuthMode("register");
          setView("auth");
        }}
        onDemo={() => setBooking(true)}
      />
    );
  if (view === "auth")
    return (
      <AuthPage
        mode={authMode}
        onMode={setAuthMode}
        onSuccess={() => setView("onboarding")}
        onBack={() => setView("landing")}
      />
    );
  if (view === "onboarding") return <Onboarding onFinish={() => setView("app")} />;

  return (
    <div className={`app ${dark ? "dark" : ""}`}>
      <Sidebar
        active={active}
        setActive={setActive}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
      />
      <div className="app-frame">
        <Topbar onBooking={() => setBooking(true)} dark={dark} setDark={setDark} />
        <main className="content" aria-label={activeLabel}>
          {active === "start" ? (
            <Dashboard onAdd={() => setModal(true)} />
          ) : (
            <PlaceholderPage id={active} onAdd={() => setModal(true)} />
          )}
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Nawigacja mobilna">
        {nav.slice(0, 5).map((item) => (
          <button
            key={item.id}
            className={active === item.id ? "active" : ""}
            onClick={() => setActive(item.id)}
          >
            <Icon name={item.icon as IconName} />
            <span>{item.label === "Optymalizacja" ? "Smart" : item.label}</span>
          </button>
        ))}
      </nav>
      {modal && <CreateModal onClose={() => setModal(false)} />}
    </div>
  );
}
