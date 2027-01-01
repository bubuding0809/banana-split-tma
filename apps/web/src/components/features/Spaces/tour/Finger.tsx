/** Banana's finger. The tip is where its parent starts. */
const Finger = ({ isPressed }: { isPressed?: boolean }) => (
  <svg viewBox="0 0 48 60" data-pressed={isPressed || undefined}>
    <path
      d="M13 7c0-6 9-6 9 0v18c1-4 8-3 8 1 1-3 8-2 8 2 2-3 7-1 7 3v12c0 9-6 15-15 15h-3c-6 0-9-3-12-8L4 37c-3-5 3-9 7-5l2 3z"
      fill="#ffe135"
      stroke="#1c1606"
      strokeWidth="3"
      strokeLinejoin="round"
    />
  </svg>
);

export default Finger;
