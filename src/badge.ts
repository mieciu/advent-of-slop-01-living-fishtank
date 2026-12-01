class AdventBadge extends HTMLElement {
  connectedCallback(): void {
    const day = Number(this.getAttribute('day'));
    if (!Number.isInteger(day) || day < 1 || day > 24) throw new Error('Invalid Advent day');
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      a{display:inline-flex;align-items:center;gap:7px;text-decoration:none;color:#fff4db;font:600 12px/1.1 system-ui,sans-serif;letter-spacing:.01em;white-space:nowrap;padding:9px 0 9px 16px;border-left:1px solid #ffffff50}a:focus-visible{outline:2px solid #ffd08b}a:hover{text-decoration:underline}svg{width:15px;height:15px}@media(max-width:700px){a{padding-left:10px}span{display:none}}
    </style><a href="https://advent-of-slop.quesma.com/day/${day}/" aria-label="Advent of AI Slop, day ${day}" title="Advent of AI Slop · Day ${day}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="m12 2 5 7h-3l5 6h-4l5 5H4l5-5H5l5-6H7zM12 20v3"/></svg><span>Advent of AI Slop</span></a>`;
  }
}
customElements.define('advent-badge', AdventBadge);
