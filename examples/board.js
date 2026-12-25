import { layoutCallouts } from "../src/index.js";
import { drawBoard } from "./drawing.js";

// The solver sees only eight corners per solid. Traces, pins and markings
// are drawing details and need not be part of the layout calculation.
const parts = [
  { id: "cpu", en: "Processor", zh: "主控芯片", box: [-23, 2, 60, 60, 6] },
  { id: "ram", en: "Memory", zh: "内存", box: [62, 21, 46, 34, 5] },
  { id: "rf", en: "Radio", zh: "无线模块", box: [87, -51, 66, 44, 6] },
  { id: "usb", en: "Power", zh: "电源接口", box: [-120, 37, 38, 34, 12] },
  { id: "io", en: "GPIO pins", zh: "扩展排针", box: [-48, -71, 138, 17, 9] },
];

function corners({ id, box: [x, y, w, h, z] }) {
  const points = [];
  for (const dx of [-w / 2, w / 2]) {
    for (const dy of [-h / 2, h / 2]) {
      points.push([x + dx, y + dy, 0], [x + dx, y + dy, z]);
    }
  }
  return { owners: [id], points };
}

const geometry = [{ id: "pcb", box: [0, 0, 282, 184, -5] }, ...parts].map(corners);

export function layoutBoard(width, height, degrees, language = "en") {
  const angle = degrees * Math.PI / 180;
  const compact = width < 480;
  const scale = Math.min((width - (compact ? 148 : 196)) / 338, (height - 82) / 231);
  const u = Math.cos(angle) * scale;
  const v = Math.sin(angle) * scale;
  const project = ([x, y, z]) => ({
    x: width / 2 + x * u - y * v,
    y: height / 2 + (x * v + y * u) * 0.66 - z * scale * 0.75,
  });

  const fontSize = compact ? 12 : 14;
  const names = parts.map(part => language === "zh" ? part.zh : part.en);
  const labels = parts.map(({ id, box: [x, y, , , z] }, i) => ({
    id,
    anchor: project([x, y, z]),
    width: Math.ceil(names[i].length * fontSize * (language === "zh" ? 1 : 0.60)) + 20,
    height: fontSize + 16,
  }));
  const layout = layoutCallouts({ width, height, parts: geometry, project, labels });
  return { width, height, layout, project, names, fontSize };
}

export function renderBoard(width, height, degrees, language) {
  const scene = layoutBoard(width, height, degrees, language);
  const { layout, names, project, fontSize } = scene;
  const drawing = drawBoard(parts, project);
  if (!layout) return null;

  const callouts = layout.map(({ x, y, width: w, height: h, leader }, i) => {
    const { start, end } = leader;
    const path = `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
    return `<g>
      <path d="${path}" stroke="white" stroke-width="3.5"/>
      <path d="${path}" stroke="#20334c" stroke-width="1.4"/>
      <circle cx="${start.x}" cy="${start.y}" r="4.3" fill="#1477fb" stroke="white" stroke-width="1.8"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="white" stroke="#becddc"/>
      <text x="${x + w / 2}" y="${y + h / 2}" dy=".35em" font-family="system-ui, sans-serif"
        font-size="${fontSize}" font-weight="600" text-anchor="middle" fill="#182e46">${names[i]}</text>
    </g>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 ${width} ${height}">
    <title>${names.join(" · ")}</title>
    <defs>
      <pattern id="grid" patternUnits="userSpaceOnUse" width="16" height="16">
        <circle cx="1" cy="1" r="0.9" fill="#cddae7"/>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="#f4f8fc"/>
    <rect width="100%" height="100%" fill="url(#grid)"/>
    ${drawing}
    ${callouts.join("")}
  </svg>`;
}
