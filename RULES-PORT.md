# 二维规则的复用范围

使用本机 infi-sim-github-live 的工作目录。此前检出的提交为 316be00，本次同步保留工作区的本地版本。本次保留这些更新，用[原始文件校验值](rules2d/upstream-sha256.json)标明所用版本。原工程未改动。副本在 rules2d 下，离线运行和构建都不依赖旧目录。

| 二维模块 | 三维版实际调用 |
|---|---|
| combat.js、friendly-fire.js | 主武器 B 与 SD 分配校验、射入近战和补击资格。三维射界在调用分配校验之前独立验证 |
| joint-movement.js | 逐人首段可选动作、长技能占用整令和第二段资格 |
| awareness.js、equipment.js | 谨慎移动资格和压制解除，三维射线和区域另按本场地形判断 |
| engine.js | 双方拼骰、暴击、底座间距、矩形相交。医疗枪还使用其三维射线、俯卧高度、3 mm 可见区域采样及其他模型遮挡 |
| states.js | 受伤、休克、昏迷、遥控存在、选择不怕疼以及救助后的生命状态 |
| support-actions.js | 医生目标要求、接触检测、WIP、Cube 与指挥令可否重掷、救治的成功和失败 |
| extra-actions.js | 医疗包模式和受援资格、射程、命中、是否需要 PH、恢复与阵亡 |
| skills.js | 医疗枪修正与特殊骰，迷彩、发现、再迷彩与重启 |
| movement.js、terrain-rules.js | 爬墙路径、跳跃预算与轨迹、挂墙及落脚验证。三维适配器会旋转坐标系 |
| hacking.js、saves.js | 直连、己方与敌方中继器、防火墙、黑客设备、程序、BTS 过保与状态 |
| hidden-placement.js | 记录点被占用时查找同一平面的合法现身点 |
| targetless.js | Pitcher 与烟雾手雷的射程、推测射击、模板、对抗和消散 |
| fireteams.js、fireteam-data.js | 编组、等级、控制区、反应多数、继任和回归 |
| recovery-resolution.js | 冻结施救前的受援目标，在同令惩罚前应用正面效果。重播读取当时的记录 |

逐项核对结果和当前未实现的部分见 0.14 对照表。

## 接口与本地修改

场景中每个单位都有关节、网格和 DOM 标签。[life.js](life.js) 只把纯数值属性、位置和状态转换为旧版规则对象，结算后再写回。STR 昏迷 II 在旧引擎中用负数区分，在三维界面依然显示 0。双移、剩余移动和沿途开火点由 [reaction.js](reaction.js) 记录。

[同步脚本](tools/sync-rules.mjs) 统一文件引用，增加旋转地形的局部坐标变换与单次视线计算缓存。旧版医疗包失败时若保留 NWI 标记可能漏判阵亡，三维副本先移除该标记再处理失败。原工程没有被写入。八组二维测试只调整模块路径。

[medical.js](medical.js) 负责三维适配、路线采样、AI 评分及把每个骰子的投掷者写入战报。旧版桌面流程可先宣告再量距。三维原型沿用行动预览，提前显示估算和可行方案，禁止选择超过射程的医疗枪点位。指挥令重掷采用预设上限，避免在动画播放途中改变结算。

[垂直移动](vertical.js)、[电子战](cyber.js)、[烟雾与迷彩](fieldcraft.js) 和[火力组](squads.js) 在同一命令内取样。[反应结算](reaction.js) 为每名观察者保留一次反应，分别判定目标、对抗与独立检定，结束时应用状态、伤害与队形变化。动画读取冻结的前后快照、各人路径、朝向、发现骰、攻击骰、烟区与中继器状态。具体限制见[操作说明](TACTICS.md)。

[视野](vision.js)调用旧版 front 判断前弧，结合 rayBox 与 rayCylinder 检查墙体、台阶和静止模型。普通射击检测 3 mm 见方的轮廓区域，采用有限采样。医疗枪使用旧版完整轮廓采样。友军拟态不会降低医疗枪命中，依据[拟态](https://infinitythewiki.com/Mimetism)只影响敌军的限制。

[楼梯](stairs.js)的可走曲面与 16 级实体阶梯分开计算，移动量使用斜面长度，遮挡使用实体盒。[中继器](repeaters.js)共享原有黑客程序和目标验证。各人路线由 [formation.js](formation.js) 独立计算，再在同一时间轴上交给反应和回放，保留队长站定时的组员路径。主程序和测试共用同一批源文件，固定骰序只在测试脚本的内存构建中注入。

## 验证

运行 `node --test tests2d/*.test.mjs` 验证导入的旧用例。运行 `node advanced-qa.cjs --games=64` 检查新战术完整对局，运行 `node trials.cjs` 回归原本的四人、十人基础场景，运行 `node rescue-qa.cjs` 检查最终离线网页。详见测试结果。再次导入可运行 `node tools/sync-rules.mjs ../infi-sim-github-live/dist`，会更新本地规则副本和六个测试文件。
