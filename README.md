# WebQA Element Copilot

> Adobe AEP Web SDK 数据层自动化验证引擎，用于 Hilton China LLS（Local Language Site，中文版官网）的 Analytics QA 测试。

## 项目背景

Hilton 中国站 (LLS) 使用 Adobe AEP Web SDK 实现前端埋点分析，通过 `window.digitalData` 数据层和 `_satellite.track()` DCR 触发方法上报数据。
本项目旨在自动化验证每个页面/交互的 `digitalData` 是否符合 QA 规格表中定义的预期值。

**验证目标网站**: `https://lls-uat.hilton.com.cn/zh-cn/` (UAT 环境)

---

## 文件夹结构

```
WebQA-element-Copilot/
│
├── README.md                          ← 本文件
├── package.json                       ← 根级依赖 (agent-browser, csv-parse, papaparse)
├── .gitignore                         ← 忽略 node_modules, .env, *.log
│
├── lls_qa_element_1.csv               ← 📋 主 QA 规格表 (31 个测试用例, CSV 格式)
├── lls_qa_element.csv                 ← 📋 带 class/Name 列的规格表 (手动添加选择器)
├── lls_qa.csv                         ← 📋 v1 使用的早期规格表
├── lls_qa_element_1.numbers           ← 📋 Numbers 格式的规格表
│
├── src/                               ← 🔧 v1 验证引擎 (已废弃, 保留参考)
│   ├── parser.js                      ←   CSV 解析器 (使用 csv-parse 库)
│   ├── runner.js                      ←   验证运行器
│   ├── matcher.js                     ←   数据匹配器
│   ├── validate_ref1.js               ←   Ref 1 单独验证脚本
│   ├── generate_report.js             ←   报告生成器
│   ├── discover_clicks.js             ←   点击元素发现工具
│   └── debug_ref2.js                  ←   Ref 2 调试工具
│
├── v2/                                ← 🚀 v2 验证引擎 (当前主版本)
│   ├── package.json                   ←   v2 依赖 (puppeteer, @anthropic-ai/sdk, csv-parse)
│   ├── validate.js                    ←   ⭐ 主入口: 编排整个验证流程
│   ├── csv-parser.js                  ←   CSV 解析器 (支持 GBK/UTF-8 编码检测)
│   ├── aep-capture.js                 ←   ⭐ AEP 数据采集器 (Puppeteer + 多层拦截)
│   ├── deep-compare.js                ←   ⭐ 深度比较器 (支持 {dynamic} 占位符模式匹配)
│   ├── report.js                      ←   Markdown 报告生成器
│   ├── auto-discover.js               ←   ⭐ 元素自动发现 (agent-browser + AI 语义匹配)
│   ├── diagnose-page.js               ←   页面诊断工具 (DOM 元素文本搜索)
│   ├── test-parser.js                 ←   CSV 解析测试脚本
│   │
│   ├── output/                        ← 📂 中间产物输出
│   │   ├── parsed_test_cases.json     ←   解析后的 31 个测试用例结构化数据
│   │   ├── ref1_capture.json          ←   Ref 1 的采集中间数据 (digitalData + AEP 请求)
│   │   ├── discovery_data.json        ←   auto-discover 脚本的结构化输出
│   │   ├── discovered_elements.json   ←   AI 语义匹配结果 (选择器 + 置信度)
│   │   ├── snapshot_*.txt             ←   agent-browser 无障碍树快照
│   │   └── screenshots/              ←   标注截图 (带元素编号)
│   │       ├── home_annotated.png
│   │       └── lls_uat_*_annotated.png
│   │
│   ├── reports/                       ← 📊 验证报告 (按时间戳命名)
│   │   ├── validation_2026-03-14T14-40-30.json  ← 最新完整报告 (全量31用例)
│   │   ├── validation_2026-03-14T14-40-30.md    ← 对应 Markdown 报告
│   │   └── ...                        ←   历史报告 (共 9 轮迭代)
│   │
│   ├── TECHNICAL_REPORT.md            ← 📝 v2 引擎整体技术报告
│   └── AUTO_DISCOVER_REPORT.md        ← 📝 元素自动发现技术报告
│
├── qa-platform/                       ← 🌐 Web UI 平台 (React + Express, 实验性)
│   ├── start_platform.bat             ←   Windows 启动脚本
│   ├── server/                        ←   Express.js 后端 (上传 CSV → 运行验证)
│   │   ├── index.js
│   │   ├── package.json               ←   express@5, puppeteer, multer
│   │   └── uploads/                   ←   上传的 CSV 文件缓存
│   └── client/                        ←   React 19 + Vite + Tailwind 前端
│       ├── src/App.jsx
│       └── package.json               ←   react@19, axios, lucide-react
│
├── .agents/skills/agent-browser/      ← 🤖 agent-browser 技能参考文档
│   ├── SKILL.md
│   ├── references/                    ←   命令参考、认证、代理、快照等
│   └── templates/                     ←   工作流模板 (采集、表单、认证)
│
├── FINAL_REPORT.md                    ← 📝 v1 最终验证报告
├── discover_clicks_report.json        ← v1 点击发现结果
├── discover_clicks_report.md          ← v1 点击发现报告
├── test_cases_ref1_10.json            ← v1 解析的测试用例
├── test_report_ref1_10.json           ← v1 验证报告 (JSON)
├── test_report_ref1_10.md             ← v1 验证报告 (Markdown)
├── debug_ref2.json                    ← v1 Ref 2 调试数据
├── parse_csv.py                       ← 早期 Python CSV 解析脚本
└── skills-lock.json                   ← 技能锁定文件
```

---

## 核心架构 (v2)

### 验证流程

```
CSV 规格表 → csv-parser.js → 结构化测试用例
                                    ↓
                             validate.js (编排器)
                                    ↓
                    ┌───────────────┴───────────────┐
                    ▼                               ▼
              PAGEVIEW 测试                    CLICK 测试
              (直接加载页面)              (定位元素 → 点击 → 采集)
                    ↓                               ↓
              aep-capture.js ←───── Puppeteer ─────→
              (多层拦截策略)
                    ↓
              deep-compare.js
              (expected vs actual 对比)
                    ↓
              report.js → Markdown/JSON 报告
```

### 数据采集策略 (aep-capture.js)

采用三层拦截确保数据完整性：

| 层级 | 方法 | 目的 |
|------|------|------|
| 1️⃣ | `_satellite.track()` hook | 拦截 Adobe Launch DCR 调用，记录触发时机 |
| 2️⃣ | `digitalData.click` Proxy | 监听数据层写入，捕获 clickID 等字段 |
| 3️⃣ | `fetch` / `sendBeacon` monkey-patch | 拦截 AEP edge 网络请求，获取完整 payload |

### 深度比较器 (deep-compare.js)

- 递归比较嵌套 JSON 对象
- 支持占位符模式：`{dynamic}`, `{CTYHOCN}`, `{Hotel Brand}` 匹配任意值
- 支持部分占位符：`"Navigator > btn_{dynamic}"` 通过 token 化正则匹配
- 返回逐字段对比结果 (path + expected + actual + match/mismatch)

---

## 元素自动发现 (auto-discover.js)

### 解决的问题

CSV 规格表中只有自然语言描述（如 "点击查找酒店按钮"），需要人工到网站 inspect 获取对应的 CSS 选择器。`auto-discover.js` 自动化了这个过程。

### 技术方案

```
agent-browser open URL
        ↓
agent-browser snapshot -i -C     →  无障碍树 (交互元素列表)
agent-browser screenshot --annotate  →  标注截图 (元素编号)
        ↓
AI 语义匹配 (Claude)
  输入: 测试描述 + 元素列表 + 截图
  输出: 最佳匹配元素 + CSS 选择器 + 置信度
        ↓
discovered_elements.json
```

### 测试结果

| Ref | 描述 | 匹配元素 | 置信度 |
|-----|------|---------|--------|
| 4 | 查找酒店按钮 | `button.search-button` "查找酒店" | 0.99 |
| 6 | 成为会员 | `.join-button` "成为会员" | 0.98 |
| 10 | 探索更多(热门目的地) | `a.more-link` "探索更多目的地" | 0.95 |
| 14 | 婚礼卡片 | `.event-card` "婚礼" | 0.97 |

**准确率: 4/4 = 100%**

---

## 最新验证结果

**报告**: `v2/reports/validation_2026-03-14T14-40-30.md` (全量 31 用例)

| 指标 | 数值 |
|------|------|
| 总测试用例 | 31 |
| 可运行 (有 URL) | 23 |
| 通过 ✅ | 13 |
| 失败 ❌ | 10 |
| 跳过 ⏭️ | 8 |
| 通过率 | 56.5% |

> 注：修复 `deep-compare.js` 的正则转义后，Ref 2 和 Ref 15 从 FAIL → PASS，实际通过率可达 **65.2% (15/23)**。

### 失败原因分类

| 类别 | 涉及 Ref | 说明 |
|------|---------|------|
| 元素定位错误 | 10, 11 | `a.more-link` 有多个实例，nth-match 未校验文本 |
| 站点/规格不一致 | 7, 17, 18, 20, 21, 22-24 | 页面实际数据与规格预期不符 |

---

## 快速上手

### 运行 v2 验证

```bash
cd v2
npm install

# 全量验证 (31 个用例)
node validate.js

# 指定 Ref 验证
node validate.js --ref 1,2,4

# 使用其他 CSV 文件
node validate.js --csv ../lls_qa_element_1.csv

# 有头模式 (可视化调试)
node validate.js --ref 4 --headed
```

### 运行元素自动发现

```bash
cd v2

# 对指定 Ref 运行自动发现
node auto-discover.js --ref 4,6,10,14

# 输出文件在 v2/output/
```

### 运行 QA Web 平台 (实验性)

```bash
cd qa-platform/server && npm install && node index.js
cd qa-platform/client && npm install && npm run dev
```

---

## 技术栈

| 组件 | 技术 |
|------|------|
| 浏览器自动化 | Puppeteer (headless Chrome) |
| 元素发现 | agent-browser v0.19.0 (Vercel Labs) |
| CSV 解析 | csv-parse + iconv-lite (GBK/UTF-8) |
| AI 匹配 | @anthropic-ai/sdk (Claude) |
| Web UI | React 19 + Vite + Tailwind CSS |
| 后端 | Express.js v5 |

---

## 版本演进

| 版本 | 位置 | 状态 | 说明 |
|------|------|------|------|
| v1 | `src/` + 根目录 | ❌ 已废弃 | 基础 CSV 解析 + 简单匹配，功能不完整 |
| v2 | `v2/` | ✅ 当前主版本 | 完整流水线: CSV→Puppeteer→AEP采集→深度比较→报告 |
| auto-discover | `v2/auto-discover.js` | 🧪 实验阶段 | agent-browser + AI 语义匹配，已验证可行性 |
| qa-platform | `qa-platform/` | 🧪 实验阶段 | Web UI 界面，React + Express |

---

## 关键术语

| 术语 | 全称 | 说明 |
|------|------|------|
| LLS | Local Language Site | 希尔顿中国中文版官网 |
| AEP | Adobe Experience Platform | Adobe 的数据平台 |
| DCR | Data Collection Rule | Adobe Launch 的数据收集规则 |
| `digitalData` | — | 全局数据层对象 (`window.digitalData`) |
| `_satellite.track()` | — | Adobe Launch 的事件触发方法 |
| `clickID` | — | 数据层中的点击标识符 (`digitalData.click.clickID`) |
| Ref | Reference Number | 测试用例编号 (1-31) |

---

## 已知问题与后续方向

1. **Ref 10/11 元素定位**: `a.more-link` 在页面有多个实例，当前 nth-match 策略不检查文本内容，导致点击到错误元素
2. **auto-discover 全量覆盖**: 目前只测试了 4 个 Ref，可扩展到全部 23 个有 URL 的 Ref
3. **API Key 集成**: 设置 `ANTHROPIC_API_KEY` 环境变量后可实现全自动 AI 匹配
4. **站点/规格同步**: 8 个失败用例中有 6 个是站点实际数据与规格表不一致，需与 Analytics 团队确认

---

## 迭代历史

项目经过 9 轮迭代优化，主要改进：

1. **CSV 解析**: 从 Python 脚本 → csv-parse 库 → 自定义字符级解析器（处理 GBK、多行引用、嵌套脚本块）
2. **数据采集**: 从单一 fetch 拦截 → 三层拦截策略（_satellite + Proxy + fetch/sendBeacon）
3. **深度比较**: 从简单 JSON.stringify → 递归比较 + 占位符模式匹配 + token 化正则转义
4. **元素发现**: 从手动 inspect → agent-browser 无障碍树 + AI 语义匹配
5. **输出管理**: 添加中间产物保存（parsed_test_cases.json、ref{N}_capture.json）
