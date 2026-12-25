// Run with "npm run example" from the repository root.
import { layoutCallouts } from "../src/index.js";

const result = layoutCallouts({
  width: 520,
  height: 320,
  parts: [{
    owners: ["inlet", "outlet"],
    points: [
      { x: 160, y: 90 }, { x: 360, y: 90 },
      { x: 360, y: 230 }, { x: 160, y: 230 },
    ],
  }],
  labels: [
    { id: "inlet", anchor: { x: 178, y: 120 }, width: 76, height: 28 },
    { id: "outlet", anchor: { x: 342, y: 200 }, width: 84, height: 28 },
  ],
  obstacles: [{ x: 0, y: 0, width: 100, height: 60 }],
});

if (result === null) {
  console.log("No layout found. Try fewer or smaller labels.");
} else {
  console.log(JSON.stringify(result, null, 2));
}
