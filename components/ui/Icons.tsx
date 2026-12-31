const PATHS = {
  back: "M15 5l-7 7 7 7",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 13l4 4L19 7",
  edit: "M4 20h4L19 9l-4-4L4 16z",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-5 15-5 16 0",
  sort: "M8 4v16M8 4L4 8M8 4l4 4M16 20V4M16 20l-4-4M16 20l4-4",
  up: "M6 14l6-6 6 6",
  down: "M6 10l6 6 6-6",
};

export default function Icon({ name, size = 20, strokeWidth = 2.2 }: {
  name: keyof typeof PATHS; size?: number; strokeWidth?: number;
}) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

export const iconButton =
  "w-11 h-11 flex-none rounded-full border border-line bg-card text-ink flex items-center justify-center active:scale-95";
