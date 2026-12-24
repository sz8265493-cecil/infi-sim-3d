# Infinity 3D · 东港街区

非官方桌面战棋模拟器 · v0.20.0

在 48″ × 48″ 的立体港区中编组、部署和对战。可练习视线与掩体判定、手动反应（ARO）、火力分配、空降、医疗和协同行动。战报支持回放。本项目用于规则演练，实际比赛请以官方规则及裁判判定为准。

![玉京诡道的 3D 模型](v20-HacTao.png)

## 直接游玩

下载仓库并解压，在桌面版 Chrome 中双击打开根目录的 `index.html`。网页已包含运行时模型、军表和教学资源，可以离线使用。GitHub 的文件预览仅显示源代码。

也可以在项目目录运行 `python3 tools/serve.py`，再访问 [本机游戏](http://127.0.0.1:8714/)。macOS 安装 Python 3 后也可使用 [启动网页版.command](启动网页版.command)。在终端按 Ctrl+C 停止服务。

- 在军表中选玉京 B04 诡道，拖动检查武器和护甲。启动本机服务后可直接打开[模型预览](http://127.0.0.1:8714/?unit=131#its18)。
- 部署后用 WASD 移动，T 结束首段移动，U 选择武器，F 选择目标。使用模板武器时按回车查看覆盖区域。普通射击可用 B 分配火力。
- 在[协同空降练习](http://127.0.0.1:8714/?roster=air#its18)中，主动轮选 B05，再勾选 B10，为两人分别指定落点与朝向。

## 从源码构建

本版使用 Node.js 22、npm 和 Python 3。首次安装依赖需要访问 npm。完整浏览器测试还需安装桌面版 Google Chrome。

```sh
npm ci
npm run build
npm test
```

`npm run build` 从 `entry17.js`、`shell.html`、样式、模型和本地数据生成单文件网页。`npm run test:v20` 检查换枪、模板、协同空降和模型预览。`npm run package:offline` 打包工程并从压缩包单独提取网页，测试断网运行。

## 美术与规则

| 内容 | 文件 |
| --- | --- |
| 玉京诡道 | [Blender 源文件](v20-HacTao.blend) · [GLB](v20-HacTao.glb) · [建模脚本](tools/hac20.py) |
| 双人演示与装甲 | [双人场景](v16-pair.blend) · [装甲](v16-armor.blend) · [B03](v16-B03.glb) · [R01](v16-R01.glb) |
| 玉京与军事骑士团 | [20 个 GLB 模型](v11-glb/) · [配装核对表](MODEL-AUDIT.md) |
| 运行时造型 | [护甲](armor.js) · [头盔](helmet.js) · [装备](kit.js) · [街区](architecture.js) |
| 战斗与教学 | [战斗规则](rules2d/) · [规则用例](tests2d/) · [教学模块](faq-sim/) · [本版功能](验收清单-v20.md) |

游戏采用程序化建模和预制资源。目录中的 GLB 也供美术查看和编辑。已包含[独立 2D 项目](https://github.com/sz8265493-cecil/infi-sim)的规则与教学快照，构建、测试与游玩均可独立完成。只有更新上游规则时才需要运行 `tools/sync-rules.mjs`。

## 资料与许可

原项目的程序许可见 [LICENSES.txt](LICENSES.txt)，教学模块见 [LICENSE](faq-sim/LICENSE) 和 [第三方资料说明](faq-sim/THIRD_PARTY_NOTICES.md)。Infinity 名称、商标、军表、官方图标与相关设定属于 Corvus Belli 或各自权利人。程序许可不涵盖这些第三方资料。更多建模参考见 [SOURCES.md](SOURCES.md)。
