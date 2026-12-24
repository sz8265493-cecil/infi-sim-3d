# 港区街景参考与素材使用范围

整理日期为 2026 年 12 月 18 日。这份说明区分公开条款和项目参与者的说法，其中 0.9 和 0.10 的说明记录的是早期版本。当前 0.20.0 附带的教学模块含有第三方图标和资料，来源及权利归属见[第三方资料说明](faq-sim/THIRD_PARTY_NOTICES.md)。

## 0.10 的兵表与造型

本地浏览器正常打开 [Infinity Army](https://infinityuniverse.com/army/infinity) 的玉京、泛大洋和军事骑士团列表。2026 年 12 月 18 日三个数据响应给出同一版本 7.26351.308。metadata.json 将 Military Orders 的 103 关联到 PanOceania 的 101。实际选兵使用 201 与 103。详细编号和游戏内数值见 [兵表](ROSTERS.md)。

借助 tools/army.py 从正式页面加载的三个响应中抽取选定配置、武器模式与修正。生成的 army-data.json 保存原始响应摘要和选中内容。脚本拒绝已停用选项、包含随从或多兵模的配置，并检查点数、中尉、常规令和 S2。只打包游戏所用的条目。

本版两边分别建模。骑士团的胸甲、肩盾、腰部护具、枪械和面甲单独设计。参考本地资料库中 CB 官方商店的医院骑士、圣地亚哥骑士、条顿骑士涂装照片。玉京配合轻装与重装的战术服、分段护甲，另为多克比制作机械躯干和光学头。模型是原型的原创网格。未下载或嵌入 TTS 扫描件。0.10 的人物建模没有使用官方商品照片作为贴图。

状态判定依据 [昏迷](https://infinitythewiki.com/Unconscious_State)、[不怕疼](https://infinitythewiki.com/No_Wound_Incapacitation)、[遥控存在](https://infinitythewiki.com/Remote_Presence)、[休克弹](https://infinitythewiki.com/Shock_Ammunition)和[免疫](https://infinitythewiki.com/Immunity)。当前实现范围见 [规则移植说明](RULES-PORT.md)。

## 0.9 的人物参考

查阅了 [CB 玉京阵营页](https://infinityuniverse.com/en/factions/yu-jing/vanilla)、[无敌军页面](https://infinityuniverse.com/human-sphere/factions/yu-jing/invincible)及[公开媒体资料中的美术设定](https://drive.google.com/drive/folders/1YIKunAjVgcP5hywELhAwXXkc6m8EbF96)。近景比对了本地资料库里的豹部队 N5 公开设定页、盗匪 CodeOne 设定页和上级无敌军商品照片。没有查阅整本付费画集。

建模重点是缩小头身比中的头部、使肩甲和胸甲分层、让前臂自然托住护木，并用窄目镜、侧向传感器、布料、背负装备和磨损区分轻重装。头盔、护甲、枪械和披挂由 helmet.js、armor.js 和 kit.js 建模，finish.js 处理光照与表面细节。没有打包官方原图、官方雕刻件或 TTS 文件。

## 对战画面

Corvus Belli 与 Vanguard Tactics 的 [Shindenbutai vs Next Wave，约 6 分 48 秒](https://www.youtube.com/watch?v=zeUX9z3Lcpc&t=408s) 中，俯视图有斜向道路、直角路口、分散的屋顶设备和街巷间的小型掩体。随后的近景显示出多层模块楼、竖招、红色门面、低矮通风机组与工业感地面。[同场 B 站转载](https://www.bilibili.com/video/BV1bnWhzCEMs/) 可供定位。

本地场景把这些视觉元素用于自建的港口街区。楼群坐标、商业招牌、比例、铺装、屋顶、货运车辆和港外城市均为程序生成。视频画面、官方贴图与创意工坊文件未放入游戏。棋盘与规则属于简化原型。

## 数字资产

| 线索 | 可以确认的内容 | 仍需区分的范围 |
|---|---|---|
| [Infinity 官网法律声明](https://infinityuniverse.com/legal-notice)第二部分、[CB 公司西语声明](https://corvusbelli.com/es/aviso-legal) | 关于网站上的设计、标志、文字、图形等，条款写明无论用途，复制、使用、分发等需预先取得书面授权。明确允许直接链接到网页内容。 | 这些是网站使用条款。它们没有单独回答每个兵表数值、游戏机制或第三方扫描件的归属。 |
| [官方论坛的 ITS 截图讨论，第 6 楼](https://forum.corvusbelli.com/threads/screen-grabs-from-its-document.38706/) | 2020 年玩家转述，CB 回复其关于文章引用的咨询时，允许在无营利情形下使用官网与社交平台免费材料。 | 只有玩家转述，缺少原始邮件和移植游戏的适用说明。 |
| [InfinityDB 的授权声明](https://infinitydb.tsudao.com/about) | 项目称 CB 明确允许 InfinityDB 使用和再分发其使用的图形资源，并说明这些资源与其 MIT 代码分开。 | 未见该许可自动转授给其他游戏。 |
| [TTS 讨论，第 11 楼](https://forum.corvusbelli.com/threads/playing-defiance-on-tabletop-simulator.41085/) | 社群参与者说 CB 的 Bostria 曾向他们提供地形和模型用于游戏。 | 没有看到允许从 TTS 导出至独立项目的公开授权文本。 |
| [CB 新闻资料页](https://corvusbelli.com/es/sala-de-prensa/recursos-multimedia)与 [Infinity 资源库](https://experience.corvusbelli.com/en/infinity/resources) | 前者提供媒体资料。后者的 Other 分类含 25 周年场景 STL，包内 4 项为展示底座的整体和分件。 | 没找到玉京各单位可复用的官方兵模库。 |
