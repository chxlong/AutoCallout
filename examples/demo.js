import { renderBoard } from "./board.js";

const get = id => document.getElementById(id);
const drawing = get("drawing");
const angle = get("angle");
const language = get("language");
let locale = navigator.language.startsWith("zh") ? "zh" : "en";
let frame = 0;
let drag;

function draw() {
  frame = 0;
  const width = Math.round(drawing.clientWidth);
  const height = Math.max(260, Math.round(width * 0.54));
  const svg = renderBoard(width, height, Number(angle.value), locale);
  if (svg === null) {
    drawing.textContent = locale === "en" ? "More space needed." : "空间不足，请扩大窗口。";
  } else {
    // This example uses fixed labels. Escape any user text in a custom renderer.
    drawing.innerHTML = svg;
  }
  get("value").value = angle.value + "°";
}

function update() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function translate() {
  const en = locale === "en";
  document.documentElement.lang = en ? "en" : "zh-CN";
  language.lang = en ? "zh-CN" : "en";
  language.textContent = en ? "中文" : "English";
  get("title").textContent = en ? "Circuit board" : "电路板标注";
  get("description").textContent = en
    ? "Drag the board or move the slider to rotate it."
    : "左右拖动电路板或调节滑块，查看标签如何自动避让。";
  get("caption").textContent = en ? "Rotation" : "旋转角度";
  get("reset").textContent = en ? "Reset" : "重置";
  document.title = "AutoCallout.js · " + get("title").textContent;
  update();
}

language.onclick = () => {
  locale = locale === "en" ? "zh" : "en";
  translate();
};
angle.oninput = update;
get("reset").onclick = () => {
  angle.value = angle.defaultValue;
  update();
};
drawing.onpointerdown = event => {
  if (event.button !== 0 || !event.isPrimary) return;
  drawing.setPointerCapture(event.pointerId);
  drag = { start: event.clientX, angle: Number(angle.value), id: event.pointerId };
};
drawing.onpointermove = event => {
  if (drag?.id !== event.pointerId) return;
  const delta = (event.clientX - drag.start) * 360 / drawing.clientWidth;
  angle.value = ((Math.round(drag.angle + delta) % 360) + 360) % 360;
  update();
};
drawing.onlostpointercapture = () => { drag = undefined; };
new ResizeObserver(update).observe(drawing);
translate();
