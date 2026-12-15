const paths = {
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
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d={paths[name]} />
    </svg>
  );
}
