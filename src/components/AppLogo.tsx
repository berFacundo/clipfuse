import { useId } from "react";

interface AppLogoProps {
  size?: number;
  className?: string;
}

export function AppLogo({ size = 36, className = "" }: AppLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `${uid}-bg`;
  const leftId = `${uid}-left`;
  const rightId = `${uid}-right`;
  const clipLeftId = `${uid}-clip-left`;
  const clipRightId = `${uid}-clip-right`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1024" y2="1024" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <linearGradient id={leftId} x1="150" y1="240" x2="620" y2="760" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id={rightId} x1="404" y1="264" x2="874" y2="784" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F472B6" />
          <stop offset="100%" stopColor="#FB923C" />
        </linearGradient>
        <clipPath id={clipLeftId}>
          <rect x="150" y="230" width="460" height="440" rx="108" />
        </clipPath>
        <clipPath id={clipRightId}>
          <rect x="414" y="354" width="460" height="440" rx="108" />
        </clipPath>
      </defs>

      <rect width="1024" height="1024" rx="224" fill={`url(#${bgId})`} />

      <rect x="150" y="230" width="460" height="440" rx="108" fill={`url(#${leftId})`} />
      <rect x="414" y="354" width="460" height="440" rx="108" fill={`url(#${rightId})`} />

      <g clipPath={`url(#${clipLeftId})`}>
        <rect
          x="414"
          y="354"
          width="460"
          height="440"
          rx="108"
          fill="#FFFFFF"
          fillOpacity="0.92"
        />
      </g>

      <g clipPath={`url(#${clipRightId})`}>
        <rect
          x="150"
          y="230"
          width="460"
          height="440"
          rx="108"
          fill="#FFFFFF"
          fillOpacity="0.22"
        />
      </g>
    </svg>
  );
}
