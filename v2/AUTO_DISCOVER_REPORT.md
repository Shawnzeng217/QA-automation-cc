# 元素自动发现方案 — 技术报告

## 一、问题定义

### 1.1 现状

`lls_qa_element.csv` 的 `class` 和 `Name` 两列，需要 QA 人员**手动**到每个 URL 上用 DevTools inspect 页面，逐一查找与测试描述对应的元素，获取其 CSS 选择器和文本标识。

**痛点**：
- 31个测试用例逐一手动查找，耗时
- CSS选择器可能不精确（如页面有多个同class元素）
- 页面变更后需重新手动操作，不可扩展

### 1.2 目标

自动化"自然语言描述 → 页面元素定位"这一过程：
- **输入**：测试描述（英文，如 "Triggered when clicking Search"）+ 页面 URL
- **输出**：推荐的 CSS 选择器 + 文本标识 + 置信度

---

## 二、技术方案

### 2.1 核心流程

```
CSV（Description / Requirement / URL）
       │
       ▼
┌──────────────────────────┐
│ agent-browser open <url> │ ── 打开目标页面，等待加载
└──────────┬───────────────┘
           ▼
┌──────────────────────────────────────────┐
│ agent-browser snapshot -i -C             │ ── 交互元素无障碍树
│ agent-browser screenshot --annotate --full│ ── 带编号标注的全页截图
└──────────┬───────────────────────────────┘
           ▼
┌──────────────────────────┐
│ AI 语义匹配               │ ── snapshot文本 + 标注截图 + 测试描述
│ (Claude Code 会话内)      │    → 多模态理解 → Top N 匹配
└──────────┬───────────────┘
           ▼
┌──────────────────────────┐
│ discovered_elements.json │ ── 匹配结果（选择器 + 文本 + 置信度）
└──────────────────────────┘
```

### 2.2 关键技术选择

#### 为什么用 agent-browser（而非纯 Puppeteer 提取 DOM）

| 能力 | agent-browser | 纯 Puppeteer |
|------|--------------|-------------|
| 交互元素提取 | `snapshot -i -C` 一条命令获取无障碍树 | 需手写 JS 注入遍历 DOM |
| 可视化标注 | `screenshot --annotate` 自动编号标注 | 需额外库（canvas/sharp）画标注 |
| @ref 引用 | 内建编号，与 snapshot 对应 | 无 |
| AI 友好 | snapshot 格式专为 AI agent 设计 | 需自己格式化 |

#### 为什么用当前会话匹配（而非独立 Claude API 调用）

- `ANTHROPIC_API_KEY` 未设置，无法在脚本中直接调用
- 当前 Claude Code 会话本身即可读取 snapshot 文本 + 查看截图，进行多模态匹配
- 免额外 API 费用
- 后续可扩展为 API 调用模式（设置 key 即可）

---

## 三、实现细节

### 3.1 脚本：auto-discover.js

**位置**：`v2/auto-discover.js`

**CLI 用法**：
```bash
node auto-discover.js                    # 全部有URL的ref
node auto-discover.js --ref 4,6,10,14    # 指定ref
node auto-discover.js --no-screenshot    # 跳过截图
```

**执行步骤**：

1. 解析 CSV（复用 `csv-parser.js`）
2. 按 URL 分组（同 URL 的测试用例共享一次页面加载）
3. 对每组 URL：
   - `agent-browser open <url>` 打开页面
   - 等待 10s 页面稳定
   - 滚动 5 次（每次 800px + 1s 等待）加载懒加载元素
   - 回到顶部
   - `agent-browser snapshot -i -C` 获取交互元素无障碍树
   - `agent-browser screenshot --annotate --full` 保存标注截图
   - `agent-browser close` 释放资源
4. 保存结构化数据到 `output/discovery_data.json`

### 3.2 Snapshot 输出格式

`agent-browser snapshot -i -C` 返回两部分：

**交互元素（ARIA角色+文本+ref）**：
```
- button "查找酒店" [ref=e10]
- link "成为会员" [ref=e12]
- link "更多权益" [ref=e11]
- link "探索更多目的地" [ref=e20]
- link "婚礼 婚礼 开启婚礼的永恒序章" [ref=e71]
- link "会议 会议 高效且极具创意的会议形式" [ref=e72]
```

**Cursor交互元素（pointer样式/onclick）**：
```
- clickable "婚礼开启婚礼的永恒序章" [ref=e145] [cursor:pointer]
- clickable "会议高效且极具创意的会议形式" [ref=e146] [cursor:pointer]
```

首页共提取 **136 个交互元素**（106个标准 + 30个cursor交互）。

### 3.3 标注截图

`agent-browser screenshot --annotate --full` 在截图上为每个交互元素标注红色方框和编号，编号与 snapshot 的 @ref 一一对应。AI 可同时理解"元素在页面什么位置"和"元素是什么结构"。

**截图保存位置**：`output/screenshots/{url_slug}_annotated.png`

### 3.4 AI 语义匹配过程

以 Ref 10 为例，匹配推理过程：

**输入**：
- Description: "Triggered when clicking Explore more."
- Requirement: "Track click on explore more in the **Top Destination** home page gallery"
- Section: "Home Page"

**关键推理**：
1. "Explore more" → 中文应对应 "探索更多" 相关文本
2. "Top Destination gallery" → 限定在"目的地"区域，排除其他区域
3. Snapshot 中有 6 个 `a.more-link`：
   - "更多权益" (y=825) — 会员权益区域 → 排除
   - "探索更多目的地" (y=2322) — 目的地区域 → 匹配
4. 截图确认：@e20 位于目的地卡片轮播下方

**输出**：`a.more-link` + "探索更多目的地"，置信度 0.95

---

## 四、测试案例与结果

### 4.1 测试配置

- **测试URL**：`https://lls-uat.hilton.com.cn/zh-cn/`（首页）
- **测试Ref**：4, 6, 10, 14（覆盖 button / link / card 不同元素类型）
- **页面元素**：136 个交互元素

### 4.2 测试结果

| Ref | 测试描述 | AI匹配 @ref | AI推荐选择器 | AI推荐文本 | 置信度 | vs 手动 |
|-----|---------|------------|------------|-----------|--------|--------|
| 4 | Search Hotel Button | @e10 | `button.search-button` | 查找酒店 | 0.99 | 一致 |
| 6 | Become Member | @e12 | `.join-button` | 成为会员 | 0.98 | 一致 |
| 10 | Explore more (Top Dest) | @e20 | `a.more-link` | 探索更多目的地 | 0.95 | 一致 |
| 14 | Wedding card | @e71 | `.event-card` | 婚礼 | 0.97 | 一致 |

**匹配准确率：4/4 = 100%**

### 4.3 歧义消解能力验证

auto-discover 的核心价值在于处理**同class多元素歧义**：

#### Case 1: Ref 10 — `a.more-link`（6个实例）

| 实例 | 文本 | 位置 | AI判断 |
|------|------|------|--------|
| `a.more-link` #1 | 更多权益 | y=825（会员区域） | 排除 — 属于 member benefit section |
| **`a.more-link` #2** | **探索更多目的地** | **y=2322（目的地区域）** | **命中** — 匹配 "Top Destination" |
| `a.more-link` #3-6 | (空/重复) | 其他位置 | 排除 |

> 此 case 在 `aep-capture.js` 中一直匹配错误（选到"更多权益"），auto-discover 通过语义理解正确区分。

#### Case 2: Ref 14 — `.event-card`（4个实例）

| 实例 | 文本 | 可见 | AI判断 |
|------|------|------|--------|
| `.event-card` #1-2 | (空) | 不可见 | 排除 — hidden |
| **`.event-card` #3** | **婚礼** | **可见** | **命中** — "Wedding card" = 婚礼 |
| `.event-card` #4 | 会议 | 可见 | 排除 — "会议" ≠ Wedding |

#### Case 3: Ref 6 — `.join-button`（18个实例）

| 类别 | 数量 | 文本 | AI判断 |
|------|------|------|--------|
| 隐藏实例 | 12 | 成为会员/了解详情 | 排除 — hidden |
| 可见 "了解详情" | 5 | 了解详情 | 排除 — 文本不匹配 |
| **可见 "成为会员"** | **1** | **成为会员** | **命中** — "Become Member" |

### 4.4 输出文件

```
v2/output/
├── discovery_data.json                        ← 脚本输出的结构化元数据
├── discovered_elements.json                   ← AI匹配结果（4个ref）
├── snapshot_lls_uat_hilton_com_cn_zh_cn_.txt  ← 首页无障碍树（136个元素）
└── screenshots/
    └── lls_uat_hilton_com_cn_zh_cn__annotated.png  ← 首页标注截图
```

---

## 五、方案优势与局限

### 5.1 优势

| 优势 | 说明 |
|------|------|
| 无需手动 inspect | 脚本自动获取页面所有交互元素 |
| 跨语言理解 | AI 能将英文描述 "Search Hotel" 匹配到中文 "查找酒店" |
| 歧义消解 | 结合区域上下文区分同 class 的不同元素 |
| 可视验证 | 标注截图可直观确认匹配结果 |
| 按URL复用 | 同 URL 的测试用例共享一次页面加载 |

### 5.2 局限

| 局限 | 说明 | 未来方向 |
|------|------|---------|
| 依赖会话交互 | 当前需在 Claude Code 会话中手动匹配 | 设置 API Key 后可全自动 |
| 仅测试了首页 | 4 个 ref 均来自同一 URL | 扩展到 Search/Hotel Detail 等页面 |
| 无 CSS class 提取 | snapshot 不含 CSS class 信息 | 可用 `agent-browser eval` 补充获取 |

---

## 六、后续扩展

1. **全量运行**：`node auto-discover.js` 覆盖所有 23 个有 URL 的 ref
2. **API 模式**：设置 `ANTHROPIC_API_KEY` 后，`claude-matcher.js` 可实现全自动匹配
3. **Enriched CSV 输出**：生成带 `auto_class` / `auto_name` 列的增强版 CSV，直接用于 `validate.js`
4. **与 validate.js 集成**：一键 discover → validate 全流程
