import { writeFile } from "node:fs/promises";
import { renderBoard } from "../examples/board.js";

const svg = renderBoard(840, 414, 24, "en");
if (!svg) throw new Error("The README example could not be placed");
await writeFile(new URL("../docs/board.svg", import.meta.url), svg + "\n");
