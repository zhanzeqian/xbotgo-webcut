# OpenCut Code Wiki

## 目录
- [1. 项目概览](#1-项目概览)
- [2. 仓库结构](#2-仓库结构)
- [3. 总体架构](#3-总体架构)
- [4. 主要模块与职责](#4-主要模块与职责)
- [5. 关键类与关键流程](#5-关键类与关键流程)
- [6. Rust / WASM 共享逻辑](#6-rust--wasm-共享逻辑)
- [7. 依赖关系与数据流](#7-依赖关系与数据流)
- [8. 构建、运行与部署](#8-构建运行与部署)
- [9. 常见入口与定位技巧](#9-常见入口与定位技巧)

## 1. 项目概览
OpenCut 是一个面向 Web / Desktop（以及未来移动端）的开源视频编辑器。仓库采用“多应用 UI 壳 + Rust 共享逻辑”的方向演进：`apps/*` 负责 UI、交互与平台相关部分，`rust/` 作为跨平台业务与算法的单一来源（见 [AGENTS.md](file:///Users/qian/Downloads/OpenCut-main/AGENTS.md)）。

本仓库当前包含：
- Web 端：Next.js App Router（[apps/web](file:///Users/qian/Downloads/OpenCut-main/apps/web)）
- Desktop 端：GPUI（Rust 原生，仍处于早期阶段，[apps/desktop](file:///Users/qian/Downloads/OpenCut-main/apps/desktop)）
- Rust Workspace：时间/帧率/时间码、GPU 渲染基础、效果与蒙版等（[rust](file:///Users/qian/Downloads/OpenCut-main/rust)）
- WASM 包：`opencut-wasm`，供 Web 端直接依赖（[rust/wasm](file:///Users/qian/Downloads/OpenCut-main/rust/wasm)）

## 2. 仓库结构
根目录是 Bun + Turborepo 的 monorepo（[package.json](file:///Users/qian/Downloads/OpenCut-main/package.json)、[turbo.json](file:///Users/qian/Downloads/OpenCut-main/turbo.json)）。

```
OpenCut-main/
  apps/
    web/            # Next.js Web App（UI、交互、渲染、存储等）
    desktop/        # GPUI Desktop App（Rust 原生，早期）
  rust/
    crates/
      bridge/       # #[export] 过程宏（WASM 导出桥接）
      time/         # MediaTime / FrameRate / Timecode 等基础时间模型
      gpu/          # wgpu 封装与 shader
      effects/      # 效果 pipeline（如 blur）
      masks/        # 蒙版/羽化 pipeline
    wasm/           # opencut-wasm（对外发布的 WASM 包）
  docker-compose.yml # 本地 db/redis 与 web 容器化
```

## 3. 总体架构
### 3.1 目标架构（方向）
仓库明确了迁移方向：平台无关逻辑集中到 `rust/`，`apps/*` 仅作为 UI 壳（见 [AGENTS.md](file:///Users/qian/Downloads/OpenCut-main/AGENTS.md)）。其中：
- Desktop 端直接依赖 Rust crates
- Web 端通过 `opencut-wasm`（WASM + TS 声明）使用 Rust 能力

### 3.2 现状架构（当前实现）
Web 端目前仍包含大量 TypeScript 逻辑（timeline、commands、renderer、storage 等），Rust/WASM 主要承担：
- 时间与帧率相关基础类型与函数（time crate）
- 基于 wgpu 的 GPU pipeline（effects/masks 等）供 Web 加速处理

```mermaid
flowchart LR
  subgraph Apps[apps/]
    Web[apps/web (Next.js)]
    Desktop[apps/desktop (GPUI)]
  end

  subgraph Rust[rust/]
    Time[rust/crates/time]
    GPU[rust/crates/gpu]
    Effects[rust/crates/effects]
    Masks[rust/crates/masks]
    Bridge[rust/crates/bridge]
    Wasm[rust/wasm (opencut-wasm)]
  end

  Web -->|npm dep: opencut-wasm| Wasm
  Wasm --> Time
  Wasm --> GPU
  Wasm --> Effects
  Wasm --> Masks
  Desktop --> Time
  Desktop --> GPU
  Desktop --> Effects
  Desktop --> Masks
  Bridge --> Wasm
```

## 4. 主要模块与职责
### 4.1 apps/web（Next.js）
- 路由与页面：`apps/web/src/app/*`（App Router），编辑器页面入口见 [page.tsx](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/app/editor/%5Bproject_id%5D/page.tsx)
- 组件：`apps/web/src/components/*`（含 editor 面板、通用 UI 组件）
- 编辑器核心：`apps/web/src/core/*`（EditorCore + managers）
- 领域逻辑：`apps/web/src/lib/*`（timeline、commands、animation、db/auth/effects/masks 等）
- 持久化存储：`apps/web/src/services/storage/*`（IndexedDB + OPFS + migrations）
- 渲染：`apps/web/src/services/renderer/*`（构建渲染树、Canvas 渲染、导出）

### 4.2 apps/desktop（GPUI）
当前 Desktop 端主要是最小可运行窗口示例（[main.rs](file:///Users/qian/Downloads/OpenCut-main/apps/desktop/src/main.rs)），用于验证 Rust 原生 UI 框架 GPUI 的基础集成。后续预计会逐步接入 `rust/` 下的共享逻辑。

### 4.3 rust/crates（共享 Rust 逻辑）
Workspace 成员见根 [Cargo.toml](file:///Users/qian/Downloads/OpenCut-main/Cargo.toml)。

- `bridge`：过程宏 `#[export]`，在 wasm feature 下将 `snake_case` Rust 函数导出为 `camelCase` 的 `wasm_bindgen` API，并强制“单 options struct 参数”风格（见 [bridge.rs](file:///Users/qian/Downloads/OpenCut-main/rust/crates/bridge/src/bridge.rs)）。
- `time`：时间刻度（ticks）、帧率（FrameRate）、时间码（timecode）相关核心模型与导出函数（见 [time.rs](file:///Users/qian/Downloads/OpenCut-main/rust/crates/time/src/time.rs)）。
- `gpu / effects / masks`：wgpu 基础与效果/蒙版 pipeline（主要在 WASM 场景下使用）。

### 4.4 rust/wasm（opencut-wasm 包）
对外发布的 WASM 包（crate 名 `opencut-wasm`，见 [rust/wasm/Cargo.toml](file:///Users/qian/Downloads/OpenCut-main/rust/wasm/Cargo.toml)），聚合导出：
- `time` crate 的所有导出（跨平台通用）
- `initializeGpu / applyEffectPasses / applyMaskFeather` 等 wasm32 专属 GPU API（见 [wasm.rs](file:///Users/qian/Downloads/OpenCut-main/rust/wasm/src/wasm.rs) 与其子模块）

## 5. 关键类与关键流程
### 5.1 编辑器核心聚合：EditorCore
[EditorCore](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/index.ts#L14-L71) 是 Web 编辑器的核心服务容器（单例），集中持有多个 manager，并负责初始化默认 effects/masks 注册。

主要成员（按初始化顺序）：
- `command: CommandManager`：命令执行与 undo/redo、reactors（[commands.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/commands.ts)）
- `timeline: TimelineManager`：轨道/元素编辑、preview overlay、关键帧/效果/蒙版操作等（[timeline-manager.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/timeline-manager.ts)）
- `playback: PlaybackManager`：播放状态、时间推进、seek、音量、帧对齐（[playback-manager.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/playback-manager.ts)）
- `scenes: ScenesManager`：scene 列表、切换、书签、scene tracks 更新（[scenes-manager.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/scenes-manager.ts)）
- `project: ProjectManager`：项目创建/加载/保存/导出入口、字体加载、storage migrations、缩略图生成（[project-manager.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/project-manager.ts)）
- `media: MediaManager`、`save: SaveManager`、`audio: AudioManager`、`selection: SelectionManager`：媒体资产、自动保存、音频、选区等（同目录其他文件）

React 使用入口是 [useEditor](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/hooks/use-editor.ts)：
- 内部用 `useSyncExternalStore` 订阅各 manager 的 `subscribe()`，从而实现 UI 与核心状态同步

### 5.2 命令系统：CommandManager + Commands
[CommandManager](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/commands.ts#L12-L154) 提供：
- `execute({ command })`：执行并入历史栈，支持 selection override、reactors、以及可选的 ripple 模式
- `undo()/redo()`：回滚/重做
- `registerReactor(fn)`：在命令执行后触发副作用（例如清理空 tracks 的 reactor 在 EditorCore 内注册）

Commands 分布在 `apps/web/src/lib/commands/*`，其中常见组织方式：
- `base-command.ts`：命令接口与抽象（建议从这里理解 Command 的基本契约）
- `timeline/*`：轨道、元素、效果、蒙版、关键帧等操作命令
- `scene/*`：scene 增删改、书签增删改等命令

### 5.3 Timeline 编辑：TimelineManager
[TimelineManager](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/timeline-manager.ts) 是“时间线编辑 API 聚合层”，将 UI 动作转换为 Commands：
- 结构编辑：`addTrack/removeTrack/insertElement/moveElement/splitElements/deleteElements/duplicateElements`
- 可视控制：`toggleTrackVisibility/toggleTrackMute/toggleElementsVisibility/toggleElementsMuted`
- 效果与蒙版：`addClipEffect/updateClipEffectParams/reorderClipEffects/removeMask/toggleMaskInverted`
- 关键帧：`upsertKeyframes/removeKeyframes/retimeKeyframe/updateKeyframeCurves` 等
- 时间相关：`getTotalDuration()`、`getLastFrameTime()`（内部调用 `opencut-wasm` 的 `lastFrameTime`）
- Preview overlay：`previewElements/commitPreview/discardPreview`，用于拖拽、调参等场景下的“非提交预览”

### 5.4 播放控制：PlaybackManager
[PlaybackManager](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/playback-manager.ts) 负责：
- 播放状态与时间推进（`requestAnimationFrame` 驱动）
- seek 与边界裁剪（对齐 timeline 总时长）
- 帧对齐：播放推进时用 `opencut-wasm` 的 `roundToFrame` 将时间刻度对齐到帧边界
- 事件派发：向 `window` 触发 `playback-update` / `playback-seek`（供 UI 或其他模块监听）

### 5.5 项目与持久化：ProjectManager + StorageService
[ProjectManager](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/project-manager.ts) 聚合“项目级流程”：
- 创建/加载/保存：通过 `storageService` 读写项目与媒体
- 数据迁移：加载前 `ensureStorageMigrations()`，基于 `CURRENT_PROJECT_VERSION` 与 migrations runner（[migrations/index.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/storage/migrations/index.ts)）
- 生成缩略图：用渲染树构建与 CanvasRenderer 生成预览帧并 `toDataURL`
- 导出：通过 `renderer.exportProject(...)` 进入渲染导出流程

[StorageService](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/storage/service.ts#L137-L626) 的实现要点：
- 项目元数据：IndexedDB（`video-editor-projects`）
- 媒体文件：OPFS（Origin Private File System）存储二进制文件 + IndexedDB 存 metadata（按 projectId 分库/分桶）
- 时间字段归一化：将旧版本浮点 seconds 或 ticks 统一到 tick 精度（见 `normalizeDurationTicks`）

### 5.6 渲染与导出：scene-builder / CanvasRenderer / SceneExporter
渲染核心是“构建渲染树 → Canvas 渲染 → 导出”：
- 构建渲染树：`buildScene(...)`（[scene-builder.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/renderer/scene-builder.ts)）
  - 将 timeline tracks/element 映射为 nodes（`VideoNode/ImageNode/TextNode/...`）
  - 处理背景（纯色或 blur background）
  - 处理 effect layer（`EffectLayerNode`）与元素 effects/masks
- Canvas 渲染器：`CanvasRenderer`（[canvas-renderer.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/renderer/canvas-renderer.ts)）
  - 优先使用 `OffscreenCanvas`，降级到 `HTMLCanvasElement`
  - 统一节点渲染入口：`node.render({ renderer, time })`
- 导出：`SceneExporter`（[scene-exporter.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/renderer/scene-exporter.ts)）
  - 使用 `mediabunny` 组装 MP4/WebM 输出
  - 每帧 `renderer.render(...)`，将 canvas 帧喂给编码器（视频），可选叠加 `AudioBufferSource`

## 6. Rust / WASM 共享逻辑
### 6.1 #[export] 宏约束与 JS 命名
[bridge::export](file:///Users/qian/Downloads/OpenCut-main/rust/crates/bridge/src/bridge.rs) 关键规则：
- 仅支持 `fn` 与 `const`
- 导出的函数必须只接受一个参数（一个 options struct），禁止多位置参数；该约束让 WASM API 更稳定、可扩展
- Rust `snake_case` 自动映射为 JS `camelCase`（例如 `round_to_frame` → `roundToFrame`）

### 6.2 time crate：MediaTime / FrameRate / Timecode
time crate 的 lib 文件是 [time.rs](file:///Users/qian/Downloads/OpenCut-main/rust/crates/time/src/time.rs)（Cargo 中 `lib.path` 指向该文件）。

核心类型与常量：
- `TICKS_PER_SECOND: i64 = 120_000`（[media_time.rs](file:///Users/qian/Downloads/OpenCut-main/rust/crates/time/src/media_time.rs#L9-L17)）
- `MediaTime(i64)`：以 tick 为单位的时间刻度类型，提供：
  - `from_seconds_f64 / to_seconds_f64`
  - `from_frame / to_frame_round / to_frame_floor`
  - `round_to_frame / floor_to_frame / last_frame_time / snapped_seek_time`
- `FrameRate { numerator, denominator }`：支持常见帧率常量、计算 `ticks_per_frame`（[frame_rate.rs](file:///Users/qian/Downloads/OpenCut-main/rust/crates/time/src/frame_rate.rs)）
- `TimeCodeFormat` + `format_timecode / parse_timecode / guess_timecode_format`（[timecode.rs](file:///Users/qian/Downloads/OpenCut-main/rust/crates/time/src/timecode.rs)）

在 Web 侧，这些 API 通过 `opencut-wasm` 包的 TS 定义直接使用（例如 [RendererManager](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/renderer-manager.ts#L8-L118) 中的 `formatTimecode`）。

### 6.3 WASM GPU API：initializeGpu / applyEffectPasses / applyMaskFeather
`opencut-wasm` 在 wasm32 下额外暴露 GPU 加速接口：
- `initializeGpu()`：初始化 wgpu context，并创建 effects/masks pipeline（[gpu.rs](file:///Users/qian/Downloads/OpenCut-main/rust/wasm/src/gpu.rs#L22-L57)）
- `applyEffectPasses(options)`：将输入 OffscreenCanvas 作为纹理，执行 effect passes 后输出 OffscreenCanvas（[effects.rs](file:///Users/qian/Downloads/OpenCut-main/rust/wasm/src/effects.rs#L35-L101)）
- `applyMaskFeather(options)`：执行 mask feather 处理（[masks.rs](file:///Users/qian/Downloads/OpenCut-main/rust/wasm/src/masks.rs#L19-L60)）

注意：这些 API 使用 `OffscreenCanvas`，通常要求在支持 OffscreenCanvas 的浏览器环境、并且需要先调用 `initializeGpu()`。

## 7. 依赖关系与数据流
### 7.1 关键依赖（工程层）
- 包管理与任务编排：Bun + Turborepo（[package.json](file:///Users/qian/Downloads/OpenCut-main/package.json)、[turbo.json](file:///Users/qian/Downloads/OpenCut-main/turbo.json)）
- Web UI：Next.js 16 + React 19（[apps/web/package.json](file:///Users/qian/Downloads/OpenCut-main/apps/web/package.json)）
- 导出编码：mediabunny（[scene-exporter.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/renderer/scene-exporter.ts#L3-L15)）
- 存储：IndexedDB + OPFS（[StorageService](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/storage/service.ts#L137-L626)）
- Rust/WASM 构建：wasm-pack（根脚本 `build:wasm`，见 [package.json](file:///Users/qian/Downloads/OpenCut-main/package.json#L8-L23)）

### 7.2 Web 编辑器数据流（从 UI 到导出）
```mermaid
sequenceDiagram
  participant UI as React UI
  participant Hook as useEditor()
  participant Core as EditorCore
  participant M as Managers
  participant Cmd as Commands
  participant Store as StorageService
  participant Rend as Renderer

  UI->>Hook: selector/editor read
  Hook->>Core: getInstance()
  UI->>M: timeline/project/scenes/... 调用
  M->>Cmd: commandManager.execute(command)
  Cmd-->>M: 修改 tracks/scenes/project
  M-->>UI: subscribe 通知刷新

  UI->>M: 保存/加载
  M->>Store: saveProject/loadProject + migrations

  UI->>M: 导出
  M->>Rend: buildScene -> SceneExporter -> buffer
```

### 7.3 Web 与 WASM 的边界
当前 Web 端对 `opencut-wasm` 的使用主要集中在：
- 时间/帧对齐与时间码展示：`roundToFrame / lastFrameTime / formatTimecode / mediaTimeToSeconds` 等（见 [PlaybackManager](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/playback-manager.ts)、[TimelineManager](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/timeline-manager.ts)、[SceneExporter](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/renderer/scene-exporter.ts)）
- GPU 加速效果/蒙版（取决于 Web 侧是否调用 `initializeGpu/applyEffectPasses/applyMaskFeather`）

## 8. 构建、运行与部署
### 8.1 前置依赖
来自根 [README.md](file:///Users/qian/Downloads/OpenCut-main/README.md#L50-L141)：
- Bun
- Docker + Docker Compose（可选，但建议用于本地 DB/Redis）
- Rust（仅 Desktop 或本地 WASM 开发需要）

### 8.2 Web 开发（推荐入口）
```bash
bun install
bun dev:web
```
默认访问：`http://localhost:3000`（见 [README.md](file:///Users/qian/Downloads/OpenCut-main/README.md#L79-L87)）。

### 8.3 本地 DB/Redis（可选）
```bash
docker compose up -d db redis serverless-redis-http
```
服务定义见 [docker-compose.yml](file:///Users/qian/Downloads/OpenCut-main/docker-compose.yml)。

### 8.4 WASM 本地开发（仅在修改 rust/wasm 或 rust/crates/* 时需要）
来自 [README.md](file:///Users/qian/Downloads/OpenCut-main/README.md#L96-L131) 与根脚本 [package.json](file:///Users/qian/Downloads/OpenCut-main/package.json#L8-L23)：
```bash
# repo root
bun run build:wasm

cd rust/wasm/pkg
bun link

cd ../../../apps/web
bun link opencut-wasm

# 回到 repo root，监听 rebuild
cd ../../..
bun dev:wasm
```

### 8.5 Desktop（可选）
见 [apps/desktop/README.md](file:///Users/qian/Downloads/OpenCut-main/apps/desktop/README.md)：
```bash
./script/setup-rust
./apps/desktop/script/setup
cargo run -p opencut-desktop
```

### 8.6 Docker 一键自托管（生产构建）
```bash
docker compose up -d
```
Web 容器端口映射为 `3100:3000`，访问 `http://localhost:3100`（见 [README.md](file:///Users/qian/Downloads/OpenCut-main/README.md#L133-L141)）。

注意：`docker-compose.yml` 中有 `BETTER_AUTH_SECRET` 等配置示例占位符，实际部署务必替换为安全值（见 [docker-compose.yml](file:///Users/qian/Downloads/OpenCut-main/docker-compose.yml#L62-L72)）。

## 9. 常见入口与定位技巧
- 编辑器页面入口：Next.js 路由 [editor/[project_id]/page.tsx](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/app/editor/%5Bproject_id%5D/page.tsx)
- 编辑器核心容器： [EditorCore](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/index.ts#L14-L71)
- Timeline 操作 API： [TimelineManager](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/timeline-manager.ts)
- 命令系统： [CommandManager](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/core/managers/commands.ts) 与 `apps/web/src/lib/commands/*`
- 场景构建与渲染： [scene-builder.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/renderer/scene-builder.ts)、[canvas-renderer.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/renderer/canvas-renderer.ts)
- 导出： [scene-exporter.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/renderer/scene-exporter.ts)
- 存储与迁移： [StorageService](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/storage/service.ts)、[migrations/index.ts](file:///Users/qian/Downloads/OpenCut-main/apps/web/src/services/storage/migrations/index.ts)
- Rust/WASM 导出约束： [bridge.rs](file:///Users/qian/Downloads/OpenCut-main/rust/crates/bridge/src/bridge.rs)
- 时间模型与函数： [time.rs](file:///Users/qian/Downloads/OpenCut-main/rust/crates/time/src/time.rs)、[media_time.rs](file:///Users/qian/Downloads/OpenCut-main/rust/crates/time/src/media_time.rs)、[timecode.rs](file:///Users/qian/Downloads/OpenCut-main/rust/crates/time/src/timecode.rs)

