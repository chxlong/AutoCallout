// Pure SVG drawing shared by the browser demo and the README preview.
const gold = "#f7bc58";
const dark = "#18293c";
const edge = "#506579";
const metal = "#c6d6e1";

function repeat(count, draw) {
  return Array.from({ length: count }, (_, n) => draw(n)).join("");
}

function rect(x, y, w, h, color, radius = 1) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${color}"/>`;
}

function dot(x, y, radius, color) {
  return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}"/>`;
}

function translate(x, y, drawing) {
  return `<g transform="translate(${x} ${y})">${drawing}</g>`;
}

function surface() {
  let drawing = rect(-141, -92, 282, 184, "#12877f", 10);
  for (const x of [-128, 128]) {
    for (const y of [-79, 79]) drawing += dot(x, y, 6, gold) + dot(x, y, 3.8, dark);
  }
  drawing += repeat(7, i => `<g stroke="#65bcb0" stroke-width="1.1" fill="none">
    <path transform="translate(${i * 4} 0)" d="M-49 -21V-42l-10 -10v-18
      M-40 20v32l15 15h77l16 -16V28 M-108 45v-24l28 -28v-23l-17 -17v-22"/>
    <path transform="translate(${i * 4} ${i * 3})" d="M-17 -13v-14l24 -24h55"/>
    <path d="M0 ${i * 4 - 10}h18l16 16h16"/>
  </g>`);
  for (const [x, y, count] of [[-89, 63, 6], [80, 62, 5], [12, -13, 4], [-120, -19, 4], [23, -80, 3]]) {
    drawing += repeat(count, j => translate(x + 8 * j, y,
      rect(0, 0, 4, 10, metal) + rect(0, 3, 4, 4, dark)));
  }
  return drawing;
}

function details(id) {
  switch (id) {
    case "cpu":
      return dot(-23, -23, 2, metal) + rect(-19, -19, 38, 38, edge, 2);
    case "ram":
      return repeat(4, k => rect(-17 + k * 10, -10, 5, 20, edge));
    case "rf":
      return rect(-30, -19, 40, 38, metal, 2) + repeat(3, k => rect(14, -17 + k * 12, 13, 6, gold));
    case "usb":
      return rect(-16, -13, 4, 26, edge) + rect(9, -9, 4, 18, metal);
    case "io":
      return repeat(18, k => dot(-63 + k * 7.4, -3.7, 2.4, gold) + dot(-63 + k * 7.4, 3.7, 2.4, gold));
  }
}

export function drawBoard(parts, project) {
  const center = project([0, 0, 0]);
  const a = project([1, 0, 0]);
  const b = project([0, 1, 0]);
  const axes = [a.x - center.x, a.y - center.y, b.x - center.x, b.y - center.y];

  function layer(z, drawing) {
    const { x, y } = project([0, 0, z]);
    const matrix = [...axes, x, y].map(value => value.toFixed(5)).join(" ");
    return `<g transform="matrix(${matrix})">${drawing}</g>`;
  }

  let drawing = repeat(5, i => layer(i - 5, rect(-141, -92, 282, 184, "#095250", 10)));
  drawing += layer(0, surface());

  const depth = ({ box: [x, y] }) => project([x, y, 0]).y;
  for (const { id, box: [x, y, w, h, z] } of [...parts].sort((a, b) => depth(a) - depth(b))) {
    if (id === "cpu" || id === "ram") {
      const count = id === "cpu" ? 12 : 7;
      const pins = repeat(4, side => {
        const top = -(side % 2 ? w : h) / 2 - 4;
        const row = repeat(count, i => rect((i - (count - 1) / 2) * 4, top, 2, 6, metal));
        return `<g transform="rotate(${90 * side})">${row}</g>`;
      });
      drawing += layer(1, translate(x, y, pins));
    }
    const fill = id === "rf" || id === "usb" ? "#eff4fb" : dark;
    drawing += repeat(z, t => layer(t, rect(x - w / 2, y - h / 2, w, h, edge, 2)));
    drawing += layer(z, translate(x, y, rect(-w / 2, -h / 2, w, h, fill, 2) + details(id)));
  }
  return drawing;
}
