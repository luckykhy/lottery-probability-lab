# 彩票中奖概率算法提高

一个独立的双色球数学分析项目，同时可作为 **KhyAiHub 外部工具扩展**调用，不需要修改 KhyAiHub 核心代码。

## 数学边界

独立随机开奖下，任何选号算法都不能提高**单注中奖概率**。本项目不预测开奖，也不提供投注建议。

它实现的是可验证的**组合覆盖优化**：在固定注数预算下，减少不同注对同一目标开奖结果的重复覆盖，从而提高“至少一注命中指定目标模式”的组合概率。头奖概率仍等于不同注数除以总组合数。

默认目标事件为“恰好 3 红 + 1 蓝”。优化只针对该目标事件，不自动等价于总体中奖率或期望收益提高。

## 已实现

- 双色球精确组合数与各奖级概率。
- 总中奖概率、单注期望收益、RTP 与庄家优势。
- 固定种子的候选注生成与去重。
- 贪心集合覆盖优化，输出随机基线、覆盖率差值和选中注。
- 蒙特卡洛配对模拟、目标命中率差异与 95% 置信区间。
- 零依赖 CLI。
- KhyAiHub 外部工具扩展，包含三个只读工具。

## 快速开始

需要 Node.js 20 或更高版本，无第三方依赖。

```powershell
# 精确概率与期望收益
node extension/khy-lottery-analysis/cli.js analyze

# 100 注预算下的组合覆盖优化
node extension/khy-lottery-analysis/cli.js optimize --tickets 100 --candidates 5000 --seed 20261202

# 20,000 期蒙特卡洛对照
node extension/khy-lottery-analysis/cli.js simulate --tickets 100 --candidates 5000 --draws 20000 --seed 20261202

# 自定义奖金假设，单位为元
node extension/khy-lottery-analysis/cli.js analyze --prizes '{"1":5000000,"2":200000,"3":3000,"4":200,"5":10,"6":5}'
```

所有命令输出 JSON。奖金默认值只是显式假设，不代表官方当期奖金政策。

## 接入 KhyAiHub

扩展包位于：

```text
extension/khy-lottery-analysis/
```

KhyAiHub 通过已有 `khy.extension.json` 契约发现它。项目不 import 任何 KhyAiHub 内部模块。

### 安装到本机数据家

```powershell
node scripts/install-khy.js
```

默认安装到：

```text
D:\Portable\1-code\Khyaihub\works\data\khy\extensions\khy-lottery-analysis
```

可通过 `--data-home <路径>` 或 `KHY_DATA_HOME` 覆盖。安装器只复制项目扩展目录，不修改核心代码，也不改 `extensions_state.json`。

更新：

```powershell
node scripts/install-khy.js --force
```

卸载：

```powershell
node scripts/install-khy.js --uninstall
```

安装、更新或卸载后重启 KhyAiHub，以清除 resolver 目录缓存和 Node `require` 缓存。

### Khy 工具

| 工具 | 功能 |
|---|---|
| `LotteryAnalyze` | 精确概率、组合数、期望收益、RTP |
| `LotteryOptimize` | 固定预算组合覆盖优化 |
| `LotterySimulate` | 蒙特卡洛对照与置信区间 |

三个工具都是只读、低风险、可并发，不声明网络、子进程或数据库权限。

### 验证接入

```powershell
# 验证源码扩展
node scripts/verify-khy.js

# 验证已安装副本
node scripts/verify-khy.js --installed

# 同时检查 Claude direct adapter 的工具广告
node scripts/verify-khy.js --installed --check-adapter
```

验证脚本调用 KhyAiHub 现有的 `extensionRoots` 与 `pluginContribResolver`，不修改核心注册表。

## 测试

```powershell
node --test extension/khy-lottery-analysis/test/*.test.js
```

测试覆盖：

- 精确组合数、既约分数与组合排名。
- 各奖级组合数 1、15、162、7,695、137,475、1,043,640。
- 任意奖级组合数 1,188,988。
- 期望收益手算复核。
- 优化结果可复现、注号合法且不重复、固定种子下优于随机基线。
- 蒙特卡洛可复现性与配对置信区间。
- 安装、更新、卸载与错误目录保护。
- KhyAiHub 现有 resolver 的发现、广告、激活和执行。

## 已知限制

- 第一阶段只支持双色球。
- 贪心覆盖优化不保证全局最优。
- 目标事件改善不保证其他奖级、总体中奖率或期望收益改善。
- 蒙特卡洛结果是有限样本观察，不是证明。
- KhyAiHub 的 Codex direct adapter 当前有核心工具白名单；本项目不修改该白名单，因此新工具可能不出现在 Codex direct 的模型广告清单中。Claude direct 路径可通过 `--check-adapter` 验证。

## 文档

- [数学模型与边界](docs/MATH.md)
- KhyAiHub 契约参考：`../Khyaihub/docs/10_规范/其它规范/[DESIGN-TOOL-002] 拓展契约与核心边界规范.md`
