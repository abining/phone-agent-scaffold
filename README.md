# Phone Agent Scaffold（暂名）

一个可 fork 的安卓 Agent 脚手架：连接手机控制类 MCP server（如
[android-remote-control-mcp](https://github.com/danielealbano/android-remote-control-mcp)）
来操作手机，带 cc-switch 式的模型中转站/Provider 管理、可配置上下文，
以及手机上的脚本执行工作区（“手机上的 Codex”）。

## 定位：不做第二个全家桶

Operit / RikkaHub / Kelivo 已经把“手机端 Agent 全家桶”做完了。本项目只做
**轻量脚手架模板**，差异化在三处现有产品做得粗糙的地方：

1. **MCP 客户端体验**：手机控制 MCP 动辄 98 个工具，全塞给模型又贵又容易
   选错。脚手架做工具分组/按任务选子集、危险操作（发送、拨号、shell、删除、
   付款）审批门、执行日志、一键停止。核心逻辑已在 `core/tool-policy.ts`
   原型验证（8 个测试全过）。
2. **cc-switch 式 Provider 管理**：`ProviderProfile` = 名称、协议
   （OpenAI Chat/Responses、Anthropic、Gemini）、baseUrl、Keystore 加密存的
   key、模型列表（`/models` 拉取）、上下文窗口、视觉/工具能力、自定义 header。
   切换只改连接字段，不动 Agent 自己的提示词/Skills/工具配置
   （`core/provider.ts`）。
3. **上下文配置 + 脚本环境**：`AgentProfile` = 系统提示、Skills、压缩阈值、
   工具组、权限模式（observe / assist / autonomous），绑定 workspace。
   压缩策略见 `core/context.ts`：保留 system + 最近轮次，中间摘要，旧工具
   结果（屏幕树）优先截断。脚本环境分层：先内置 JS/shell 沙箱，再按需下载
   proot rootfs 跑 Python/Node/Git，不预装大包。

## 结构

```
core/                  平台无关核心逻辑（TS 原型 + 测试，移植 Kotlin 时 1:1 对照）
  tool-policy.ts       工具分组、风险分级、子集选择、审批门
  provider.ts          ProviderProfile 校验/切换、/models 解析
  context.ts           token 估算、压缩触发与切分
  core.test.ts         node --test core/core.test.ts（8/8）
app/                   Kotlin + Compose 原生安卓工程（M0 占位入口）
.github/workflows/     ci.yml（core 测试 + assembleDebug 出 APK artifact）
                       release.yml（打 v* tag 出 Release APK，签名待接 secrets）
```

## 路线图

- **M0（当前）**：骨架 + CI + core 逻辑原型。建仓后先 `gradle wrapper` 生成
  wrapper 并提交，CI 切 `./gradlew`。
- **M1**：MCP 客户端（streamable HTTP）连 ARC：工具列表拉取、分组展示、
  手动调用、执行日志。先不接模型，验证链路。
- **M2**：Provider 管理页（预设中转站、一键切换、连接测试、导入导出）+
  Agent loop（模型选工具 → 审批门 → 执行 → 回填），三种权限模式。
- **M3**：上下文工程：压缩、Skills 加载、workspace 文件浏览。
- **M4**：脚本环境：内置沙箱 → proot rootfs 按需下载。

## 协议说明

本项目 MIT。ARC 是 GPLv3，只作为**外部 MCP server** 通过协议连接，不 fork、
不包含其代码。Provider 的 key 只存 Android Keystore 加密区，配置文件里只有
引用，不落明文。
