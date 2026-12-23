// Giriş ve panel sayfalarındaki çizim: gün batımında kampüse bakan çalışma masası.
export function Sahne() {
  return (
    <svg className="sahne" viewBox="0 0 640 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="gok" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e8573a" />
          <stop offset="1" stopColor="#ffc95e" />
        </linearGradient>
        <clipPath id="cam"><path d="M140 520V250a180 180 0 0 1 360 0v270z" /></clipPath>
      </defs>

      <rect width="640" height="760" fill="#0b5c63" />
      <path d="M0 0h640v760H470L560 250 420 60z" fill="#094e54" />

      <path d="M120 540V250a200 200 0 0 1 400 0v290z" fill="#073d42" />
      <g clipPath="url(#cam)">
        <rect x="140" y="60" width="360" height="460" fill="url(#gok)" />
        <circle className="gunes" cx="372" cy="300" r="62" fill="#fff0c2" />
        <g fill="none" stroke="#7d2418" strokeWidth="4" strokeLinecap="round">
          <path className="kus" d="M190 170q9-10 17 0 9-10 17 0" />
          <path className="kus" d="M150 215q7-8 13 0 7-8 13 0" />
        </g>
        <path d="M130 420q90-70 190-34t200-30v180H130z" fill="#e0633f" />
        <path d="M130 455q110-48 210-14t180-18v110H130z" fill="#b8432c" />
        {/* saat kulesi ve kubbeli bina */}
        <path d="M206 500V262l30-46 30 46v238z" fill="#6b2240" />
        <path d="M236 216l30 46v238h-30z" fill="#541730" />
        <circle cx="236" cy="292" r="19" fill="#ffe3a0" />
        <path d="M236 292v-11" stroke="#541730" strokeWidth="3.500" strokeLinecap="round" />
        <path className="yelkovan" d="M236 292v-15" stroke="#541730" strokeWidth="2.500" strokeLinecap="round" />
        <path d="M266 500v-92h52a46 46 0 0 1 92 0h46v92z" fill="#6b2240" />
        <path d="M364 362a46 46 0 0 1 46 46h46v92h-92z" fill="#541730" />
        <g fill="#ffc95e">
          <path d="M282 430h13v24h-13zM306 430h13v24h-13zM330 430h13v24h-13zM384 430h13v24h-13zM408 430h13v24h-13zM432 430h13v24h-13zM227 340h18v28h-18zM227 390h18v28h-18z" />
        </g>
        <path d="M130 520v-28q60-22 130-8t130-4 120 4v36z" fill="#3d1226" />
      </g>
      <g fill="none" stroke="#f4e6cf" strokeWidth="12">
        <path d="M140 520V250a180 180 0 0 1 360 0v270z" />
        <path d="M320 70v450M140 262h360" strokeWidth="8" />
      </g>
      <path d="M104 516h432v26H104z" fill="#f4e6cf" />
      <path d="M104 534h432v8H104z" fill="#d6c09a" />

      {/* masa */}
      <path d="M0 650h640v110H0z" fill="#94240f" />
      <path d="M0 650h640v16H0z" fill="#c93a22" />

      {/* kitaplar */}
      <path d="M52 612h200v38H52z" fill="#2b4fc7" /><path d="M52 612h26v38H52z" fill="#1b3591" /><path d="M100 626h92v9h-92z" fill="#a9bbff" />
      <path d="M70 572h166v40H70z" fill="#ffc24b" /><path d="M70 572h24v40H70z" fill="#e09a12" /><path d="M112 588h64v9h-64z" fill="#7a4d00" />
      <path d="M44 538h186v34H44z" fill="#7a2e5d" /><path d="M44 538h26v34H44z" fill="#551b3f" /><path d="M88 550h104v9H88z" fill="#f0b8d6" />
      <path d="M92 538l70-22 76 14-68 22z" fill="#fffaf0" /><path d="M170 552l68-22v6l-68 22z" fill="#d6c09a" />

      {/* fincan */}
      <g fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round">
        <path className="buhar" d="M326 580q-12-14 0-28t0-28" />
        <path className="buhar" d="M350 580q-12-14 0-28t0-28" />
      </g>
      <path d="M302 594h72v32a26 26 0 0 1-26 26h-20a26 26 0 0 1-26-26z" fill="#fffaf0" />
      <path d="M346 594h28v32a26 26 0 0 1-26 26h-10q10-24 8-58z" fill="#e2d2b2" />
      <path d="M374 602h8a13 13 0 0 1 0 26h-9" fill="none" stroke="#e2d2b2" strokeWidth="7" />

      {/* lamba */}
      <path d="M452 384l-84 266h232L536 384z" fill="#ffe9ad" opacity=".2" />
      <path d="M560 640L584 470 508 366" fill="none" stroke="#142130" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="584" cy="470" r="11" fill="#374c64" />
      <path d="M520 636h84q10 0 10 14H510q0-14 10-14z" fill="#142130" />
      <path d="M494 336a48 48 0 0 1 44 50h-90a46 46 0 0 1 46-50z" fill="#ffc24b" />
      <path d="M494 336a48 48 0 0 1 44 50h-34q4-30-10-50z" fill="#e09a12" />
      <path d="M470 386h48a24 14 0 0 1-48 0z" fill="#fff6d8" />
    </svg>
  )
}
