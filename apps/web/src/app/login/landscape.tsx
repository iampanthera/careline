export function Landscape() {
  return (
    <svg
      viewBox="0 0 700 400"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className="absolute inset-x-0 bottom-0 h-[43%] w-full overflow-visible"
    >
      <defs>
        <linearGradient id="glow" x2="0" y2="1">
          <stop stopColor="#ffeab5" />
          <stop offset="1" stopColor="#fff8d3" stopOpacity=".55" />
        </linearGradient>
        <linearGradient id="ridge" x2=".3" y2="1">
          <stop stopColor="#17817a" />
          <stop offset="1" stopColor="#0a5758" />
        </linearGradient>
        <g id="tree">
          <path
            d="M0 0l-5 -75 -12 7 7-26 -4 1 8-25 -3 2 8-36 7 30 -2-1 9 28 -5-2 9 30 -13-6z"
            fill="currentColor"
          />
        </g>
      </defs>
      <circle cx="499" cy="162" r="105" fill="url(#glow)" />
      <g fill="none" stroke="#e0ffec" strokeWidth="1" opacity=".25">
        {[125, 148, 172, 200, 232].map((r) => (
          <circle cx="499" cy="162" key={r} r={r} />
        ))}
      </g>
      <path d="M0 174Q70 159 155 212T345 190T480 184Q550 215 700 91V400H0" fill="#8dcbb2" />
      <path
        d="M0 110Q82 146 138 146C250 144 332 326 519 213Q627 139 700 151V400H0"
        fill="#51a796"
      />
      <path d="M0 260Q96 207 143 221C375 286 470 159 700 232V400H0" fill="#298c83" />
      <path d="M0 180 C179 192 207 267 354 294S590 210 700 212V400H0Z" fill="url(#ridge)" />
      <path d="M0 245Q130 226 260 302C388 375 547 250 700 260V400H0Z" fill="#0a5556" />
      <g color="#0a5556">
        <use href="#tree" transform="translate(80 287) scale(1.28)" />
        <use href="#tree" transform="translate(118 303) scale(.93)" />
        <use href="#tree" transform="translate(152 288) scale(.6)" />
      </g>
      <path d="M0 350C210 263 266 405 478 324Q620 259 700 310V400H0Z" fill="#073f45" />
      <g color="#073f45">
        {[1, 0.7, 1.12, 1.5, 0.9].map((s, i) => (
          <use key={s} href="#tree" transform={`translate(${557 + 32 * i} 352) scale(${s})`} />
        ))}
      </g>
      <path
        d="M250 93q10-2 15 5q3-9 16-10m21-25q7-1 11 4q3-7 12-7m-10 54q6-2 9 1q4-5 10-5"
        fill="none"
        stroke="#d3f5e3"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
