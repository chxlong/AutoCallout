# AutoCallout.js

[English](README.md) · ES 模块 · 自带 TypeScript 类型声明 · MIT

给二维图形或三维模型自动排布标签。传入几何轮廓、锚点和标签尺寸，就能得到每个标签的屏幕位置和引线端点。你可以用 SVG、Canvas 或自己的渲染器绘制结果。布局计算无需 DOM，也没有运行时依赖。

![电路板示例中的五个自动排布标签](docs/board.svg)

## 本地体验

使用 Node.js 20 或更高版本和 npm，在仓库根目录运行以下命令。无需安装依赖，可以离线使用。

```sh
npm run example
npm run demo
```

第一条命令打印两个标签的位置。第二条命令启动本地服务。打开终端显示的地址，拖动电路板或调节滑块即可旋转模型。切换中英文，可以看到标签宽度变化后如何重新排版。在终端按 Ctrl+C 停止服务。

- [最小示例](examples/basic.js)直接使用屏幕坐标。
- [电路板示例](examples/board.js)只投影每个部件的八个顶点。[SVG 绘制代码](examples/drawing.js)单独处理引脚、线路等细节。

## 接入项目

以下示例可在仓库根目录作为 ES 模块运行。要从同级目录的另一个项目使用本地源码，先执行 `npm install ../AutoCallout.js`，再将导入语句改为 `import { layoutCallouts } from "autocallout"`。这两种方式都使用本地文件。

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
  console.log("尝试减少标签数量或扩大视口。");
} else {
  for (const { id, x, y, leader } of boxes) {
    console.log(id, x, y, leader.start, leader.end);
  }
}
```

### 坐标约定

屏幕坐标以视口左上角为原点，单位为像素，向右为 x 正方向，向下为 y 正方向。标签尺寸需要包含内边距和边框。只有 `parts[].points` 会经过 `project` 投影。锚点 `anchor` 应直接传入屏幕坐标，三维锚点需要先自行投影。绘制时使用同一套坐标。

### `layoutCallouts(options)` 参数

| 参数 | 用法 |
| --- | --- |
| `width`、`height` | 视口宽高，均为有限正数。 |
| `parts` | 部件数组，每项为 `{ owners, points, ring? }`。每个部件至少有一个归属 ID 和一个顶点。同一部件可关联多个标签。未关联标签的部件也参与整体轮廓计算。 |
| `labels` | 标签数组，每项为 `{ id, anchor, width, height, allowInside?, offset? }`。ID 必须是唯一的非空字符串，且出现在至少一个部件的 `owners` 中。锚点格式为 `{ x, y }`。 |
| `project` | 可选。将任意顶点转换为 `{ x, y }` 的函数。默认直接使用传入的二维点。 |
| `obstacles` | 可选。为界面控件预留的矩形区域。标签与它们至少相隔 3 像素，引线也不能穿过。 |
| `markers` | 可选。需要保持可见的标记矩形。标签不能覆盖这些区域，引线允许经过。 |
| `padding` | 视口四周的留白，取非负数，默认 4 像素。 |

矩形统一使用 `{ x, y, width, height }`。默认对每个部件投影后的点集计算凸包。如果顶点已经按多边形边界排列，可设置 `ring: true`。算法沿每条扫描线记录最外侧边界，因此不会将轮廓内部的孔洞作为候选位置。

为单个标签设置 `allowInside: true` 后，算法会在锚点附近搜索，允许标签覆盖模型。`offset: { x, y }` 表示标签左上角相对锚点的偏移偏好。模型旋转时可传入上一次的布局偏移，算法会优先考虑相近的位置，但不保证标签始终留在同一侧。

### 返回值和限制

返回数组顺序与输入标签一致。每项为 `{ id, x, y, width, height, leader: { start, end } }`。引线从锚点连到标签框上的最近点。标签之间至少相隔 2 像素。算法会排除引线相互交叉或穿过其他标签的布局，允许端点相接或共线重合。

标签列表为空时返回 `[]`。输入无效时抛出 `TypeError` 或 `RangeError`。找不到完整布局时返回 `null`。算法对候选位置进行采样，尝试多种排列顺序，并限制回溯次数，可能错过可行解。场景过密时可减少标签或缩小标签后重试。相机裁剪与可见性判断由调用方处理。

## 开发与检查

```sh
npm test
npm run preview
npm pack --dry-run
```

测试覆盖模型旋转、预留区域、几何投影和无解场景。预览命令使用交互示例中的同一套代码重新生成文首的 SVG。

[MIT 许可证](LICENSE)
