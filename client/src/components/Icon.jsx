const paths = {
  more: "M5 12h.15m6.8 0h.15m6.8 0h.15",
  down: "m6 9 6 6 6-6",
  next: "m9 6 6 6-6 6",
  prev: "m15 6-6 6 6 6",
  filters: "M3 6h5m4 0h9M8 4v4m-5 4h10m4 0h4m-8-2v4M3 18h5m4 0h9m-13-2v4",
  edit: "m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4",
  trash: "M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7",
  flag: "M5 22V3m0 1c6-4 8 4 15 0v10c-6 4-9-4-15 0",
  print: "M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1",
  refresh: "M20 9a8.5 8.5 0 1 0 0 6M20 3v6h-6",
  list: "M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13",
  chevron: "M7 10l5-5 5 5m-10 4 5 5 5-5",
  bookmark: "M6 3h12v18l-6-4-6 4z",
  key: "M10 12a5 5 0 1 0 0 1h5v3h3v-3h3v-3H10",

  mail: "M3 5h18v14H3z M3 6l9 7 9-7",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3",
  eye: "M2 12Q12-4 22 12Q12 28 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  hidden: "M3 3l18 18M9 5q7-2 13 7l-3 4M6 6l-4 6q5 8 14 6M10 10a3 3 0 0 0 4 4",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  back: "M20 12H4m7-7-7 7 7 7",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 2.8Q12 12 12 14 M12 17v.1",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-1a8 6 0 0 1 16 0v1",
  student: "M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v6",
  teacher: "M3 3h18v13H3z M8 21l4-5 4 5M7 7h6M7 11h9",
  dashboard: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  exam: "M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4",
  plus: "M12 4v16M4 12h16",
  archive: "M2 4h20v4H2zM4 8v12h16V8M9 12h6",
  bank: "M3 4h4v16H3zM10 4v16M14 5l4-1 4 15-4 1z",
  logout: "M10 4H4v16h6M9 12h12m-5-5 5 5-5 5",
  history: "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2",
  copy: "M9 9h12v12H9zM15 6V3H3v12h3",
  check: "M4 12l5 5L20 6",
  activity: "M2 12h5l3-9 4 18 3-9h5",
  chart: "M5 19v-6m7 6V5m7 14V9",
  menu: "M3 5h18M3 12h18M3 19h18",
  close: "M5 5l14 14M19 5 5 19",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6",
};

export default function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={name === "more" ? 3.2 : 1.75} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d={paths[name]} />
    </svg>
  );
}
