# AutoCallout.js

[简体中文](README.zh-CN.md) · ES modules · TypeScript declarations · MIT

Place labels around a 2D shape or a projected 3D model. Give AutoCallout.js the geometry, anchors and label sizes. It returns screen rectangles and straight leader lines that you can draw with SVG, Canvas or your own renderer. No runtime dependencies or DOM access.

![Five automatically placed labels on an example circuit board](docs/board.svg)

## Try it locally

Run these commands in the repository root with Node.js 20+ and npm. The examples work offline without an install step.

```sh
npm run example
npm run demo
```

The first command prints two placements. The second starts a local server. Open the address it prints, then drag the board or use the rotation slider. Switch between English and Chinese to see how different label widths affect placement. Press Ctrl+C in the terminal to stop the server.

- [Minimal example](examples/basic.js) uses screen coordinates.
- [Board layout](examples/board.js) projects the eight corners of each solid. The [SVG drawing](examples/drawing.js) handles the visual details separately.

## Use the library

Run this example from the repository root as an ES module. To use the library in a different project, run `npm install ../AutoCallout.js` from a sibling directory and change the import to `import { layoutCallouts } from "autocallout"`. Both paths use your local checkout.

```js
import { layoutCallouts } from "./src/index.js";

const boxes = layoutCallouts({
  width: 520,
  height: 320,
  parts: [{
    owners: ["port"],
    points: [
      { x: 160, y: 90 }, { x: 360, y: 90 },
      { x: 360, y: 230 }, { x: 160, y: 230 },
    ],
  }],
  labels: [
    { id: "port", anchor: { x: 178, y: 120 }, width: 76, height: 28 },
  ],
});

if (boxes === null) {
  console.log("Try fewer labels or a larger viewport.");
} else {
  for (const { id, x, y, leader } of boxes) {
    console.log(id, x, y, leader.start, leader.end);
  }
}
```

### Coordinate system

Use pixels relative to the top-left of the viewport. Positive x points right and positive y points down. Measure labels including their padding and borders. Only `parts[].points` pass through `project`. Supply each label's `anchor` in screen coordinates, projecting it yourself if needed. Keep the same coordinate system when drawing.

### `layoutCallouts(options)`

| Option | Meaning |
| --- | --- |
| `width`, `height` | Positive, finite viewport dimensions. |
| `parts` | Array of `{ owners, points, ring? }`. Each part has at least one owner ID and one vertex. Shared geometry can have multiple owners. Parts without matching labels still contribute to the outer silhouette. |
| `labels` | Array of `{ id, anchor, width, height, allowInside?, offset? }`. Every ID must be a unique nonempty string belonging to a part. `anchor` is `{ x, y }`. |
| `project` | Optional function mapping a vertex to `{ x, y }`. Defaults to identity for 2D points. |
| `obstacles` | Optional screen rectangles reserved for UI. Labels leave a 3 px gap and leaders cannot pass through them. |
| `markers` | Optional screen rectangles that labels must leave uncovered. Leaders may cross them. |
| `padding` | Nonnegative viewport margin. Defaults to 4 px. |

Rectangles use `{ x, y, width, height }`. By default, the solver takes the convex hull of each part's projected points. Set `ring: true` for an ordered polygon. The solver traces the outermost edges on each scanline, so holes in the silhouette are not candidate slots.

Use `allowInside: true` on a label to search near its anchor, allowing placement over the model. An optional `offset: { x, y }` gently favors a top-left position relative to the anchor. A previous placement makes a useful hint when rotating. It cannot lock a label to a side.

### Results and limits

The result is an array of `{ id, x, y, width, height, leader: { start, end } }` in the original label order. Draw each line from its anchor to the closest point on its box. Boxes keep a 2 px gap. The solver rejects crossing leaders and leaders passing through other labels. Touching endpoints and collinear segments may coincide.

Empty labels return `[]`. Invalid inputs throw `TypeError` or `RangeError`. A bounded search returns `null` when it finds no complete layout. It samples candidate slots, tries several label orders and limits backtracking. A solution can be missed. For dense scenes, reduce the number of labels or retry with smaller boxes. The caller handles camera clipping and visibility.

## Development

```sh
npm test
npm run preview
npm pack --dry-run
```

The tests exercise rotations, reserved areas, projected geometry and failed searches. The preview command regenerates the SVG above using the same code as the interactive demo.

[MIT license](LICENSE)
