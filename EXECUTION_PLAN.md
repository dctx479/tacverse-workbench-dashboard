# TacVerse Dashboard 执行计划与维护手册

日期：2026-11-24。交付与测试依据见REPAIR_REPORT.md。

## 1. 数据权威与边界

| 输入 | 用途 | 禁止的聚合方式 |
| --- | --- | --- |
| 三家公司246项任务汇总.xlsx | 246项基线、公司、原名、原编号、原文件/表/行 | 与277/274版本整体相加 |
| 星依智能/千觉-UMI视触觉平行夹爪数据采集任务规划.xlsx | 星依权威动作、物料、进度、VT编号；跳过空行和名称删除线 | 把113条直接作为113新增任务 |
| 274项任务本体核心标签总表-去重版.xlsx | 已复核同义组、个别任务标签与优先级 | 整表追加、把人员字段当供应方 |
| 博登5个一级场景50任务清单.xlsx | 对应既有规划的原始来源 | 同名归位球类重复计数 |
| TacVerse存量数据汇总表 | 配置/场景/数据名称/时长、词典、三份矩阵 | 小计重复求和；直接当HF仓库；补零Episodes/大小 |
| viewer HF/MS缓存 | 平台目录及缓存元数据 | HF父容器和子项叠加；MS虚拟ID当实际URL |
| DSH SQLite | 只读导出有效main源记录，补充来源 | 调用DSH应用连接迁移原库；重复追加博登任务 |

同名归一使用NFKC与空白规范化；只有已复核同义组可进一步合并。稳定ID使用规范名称或平台/配置身份的SHA-256摘要，不以Excel行号作为全局ID。

规划与数据保持独立实体。三方来源是任务的数组，跨公司规划仅有一个任务ID。存量数据身份为采集类型与短名组合；HF/MS身份为各平台仓库。所有映射必须引用有效ID并保持双向关系。

## 2. 数据生成链

```text
Excel基线/星依/本体/博登 ─┐
viewer缓存 → import_catalogs.py ─┤
DSH SQLite → import_dsh.py ──────┼→ build_snapshot.py → public/data/workbench.json
存量表/三份矩阵 ────────────────┘
                                               ↓
                                   校验 → Git评审 → 静态构建 → Pages
```

执行：

```powershell
python -m pip install -r scripts/requirements.txt
python scripts/import_catalogs.py
python scripts/import_dsh.py
npm run data:build
npm run test:data
```

默认路径来自本项目授权的Windows/WSL位置。跨机器执行必须显式传入源路径。缺少必需Excel时脚本失败，不能用空模板覆盖可用快照；JSON先写临时文件再原子替换。

初始导入可复用viewer缓存；后续`npm run data:refresh`直接请求HF目录与各库meta/info.json、ModelScope目标仓库目录与元数据，无需重新解析Excel。每份输入保留哈希；平台更新时间、元数据读取时间、刷新尝试状态分别保留，不将尝试时间冒充源修改时间。

存量表是HF/MS汇总视图，不是第三份平台数据。内部显示代码XR与稳定任务ID分开；英文名关联同名多模式/多平台记录。按“模式+英文名”分组，发布库优先，否则日期批次去重，镜像优先HF。汇总时长随目录和复核归类重算，平台缺失时沿用原表；原表2395.837074小时保存在reported_duration供核对。轨迹数/帧数未知时保留空值。拆分平台数据不能再简单相加。

源缓存中的folder父容器及其子集不参与普通仓库总量，以避免与独立发布仓库叠加。ModelScope链接使用hubRepoId与hubPath。统计缺失保持null/字段缺省，明确区分真实零与未知。

## 3. 关联与去重审核

自动关联依次使用已知任务别名、基线完整repo slug、存量短名与已知taccap-g1-/xtac-umi-g1-前缀精确关系。没有确定关系保留未关联；不使用相似度猜测供应方。

已知主英文名存在时，两种采集模式下的单字母后缀仓库（含日期批次）统一归类；未知主名、数字/版本号不自动删除。优先采用主发布库，否则各字母分库按来源去重后汇总，再无发布库时按原始分库名与日期去重。保留源ID/URL/原名；存量多行保持历史来源但汇总组只计一次。统一逻辑位于data-domain.mjs，源重建、平台刷新、面板、统计与导出共享；精确手工关联不自动扩展。

源进度与数据关联分开：星依原表完成标记可显示已完成，但存在仓库不自动证明完成目标。没有目标时长/轨迹数时，映射仅为已有关联，不能宣称完全覆盖。

本地开发版通过面板编辑任务、数据备注和关联，保存到`.cache/editor/draft.json`磁盘草稿，刷新与重启后保留。变更预览显示原值和草稿值，确认后写入`data/overrides/editor.json`与展示快照。正式静态版没有编辑入口，也不读取浏览器草稿。详细流程见LOCAL_EDITING.md。

面板确认的编辑默认在源聚合后重新应用，不会被重新导入冲掉。也可另行将导出的映射JSON保存在 `data/overrides/mappings.json`，执行：

```powershell
python scripts/build_snapshot.py --catalog data/catalogs/viewer.json --dsh data/catalogs/dsh.json --mappings data/overrides/mappings.json
npm run test:data
npm run test:editor
```

脚本拒绝未知/重复ID，按真实数据身份重建映射并标记manual。提交映射文件和生成快照，审阅diff中的任务关系与统计变化。

## 4. 前端契约

正式版统一读取schema_version=2的workbench.json。开发版从本机编辑服务取得已确认快照及磁盘草稿。snapshot.ts验证任务必需字段、嵌套标签、数据身份、引用、统计总数和矩阵维度。加载失败、格式不符或缺少文件时显示可重试错误，不返回模拟数据。

WorkbenchProvider为六个功能页面提供统一快照，开发模式共享磁盘草稿；正式模式始终只展示合并后的文件。名称/编号搜索涵盖别名与原始VT编号；来源筛选按数组会员判断。表格分页和排序、看板、任务详情、数据详情、CSV/JSON导出均使用标准模型。

任务编辑支持多个英文名、独立需求来源（需求方、文件/路径/URL、说明），保持三方采集方单独筛选。数据统计按带头显xtac-umi-g1与不带头显taccap-g1分组，可按平台拆分。ExcelJS在浏览器按需加载，生成真正XLSX；任务汇总与按来源统计两张表使用数值列、冻结表头、筛选及自动换行，正式静态版也可导出。

数据页同中文名聚合为一张卡片，保留多英文名和两种模式，统计与明细可下钻；Excel提供同名任务汇总及来源明细。需求方未填写时通过resolveDemandSources派生采集方默认值，明确值优先，不覆写原始空值。关联列表展示源名称、平台、模式、源链接与统计采用标记；汇总条目、发布库和批次保留各自稳定ID，不将它们无条件相加。

本体页面只读取原表分类，三份矩阵保留数值、○和空白。SVG三维投影按需加载，只显示真实非空组合，支持旋转、缩放与点选；不依赖WebGL、外部字体或几千Mesh。

所有功能页支持移动端，表格和矩阵在局部容器滚动；系统暗色偏好不会导致白底白字。列表/矩阵分页限制DOM规模，页面加载共享快照。

## 5. 验证与验收

```powershell
npm ci
npm run lint
npm run typecheck
npm run test:data
npx playwright install chromium
npm test
npm run build
```

数据验收：

- 246源有效行全部有可追溯任务来源；跨公司折叠衣服保留两方来源。
- stock每个有效行恰计入一次；reported_duration与原Excel一致；当前汇总使用平台发布库/日期去重口径；不计入合计行。
- 任务与数据ID唯一、映射和反向关系一致、统计数来自实际记录。
- 三个标签词典和全部矩阵格子精确匹配存量Excel；多值标签拆分为独立选项。
- HF/MS数量、已知时长、缺失大小、真实URL、缓存时间与源文件一致。
- DSH旧schema可读取且源数据库字节哈希不变。

浏览器验收：六页加载无未捕获JS异常；搜索、排序、分页、详情、来源/标签/配置筛选、导出、关联保存/刷新/清除、缺口联动、空态和失败重试可用；390px页面没有整体横向溢出；本体3D和三份矩阵可交互。

生产验收：使用项目Pages基础路径构建，在真实静态HTTP服务器上重跑浏览器测试；直达深层页面、刷新、站内链接、JSON请求与下载正常。HTTP200或单纯编译成功不能代替这些验证。

## 6. 部署

创建或指定远程GitHub仓库，把本地提交推送到main/master。Settings → Pages → Source设为GitHub Actions。deploy.yml先运行校验、数据测试和浏览器测试，再按仓库名生成basePath、构建out、上传Pages工件并部署。

本机复现项目子路径：

```powershell
$env:NEXT_PUBLIC_BASE_PATH='/tacverse-workbench-dashboard'
$env:NODE_ENV='production'
npm run build
python scripts/serve_export.py --base-path /tacverse-workbench-dashboard
```

浏览器回归指向静态站点：

```powershell
$env:TEST_BASE_URL='http://localhost:4173'
$env:TEST_BASE_PATH='/tacverse-workbench-dashboard'
$env:BROWSER_CHANNEL='chrome'
npm test
```

生产输出是静态站点，不能使用next start；npm start启动Python静态预览服务。update-data.yml每6小时或手动刷新默认分支的已提交平台目录，重新关联、应用已确认编辑、校验后提交并直接部署，不依赖本机Excel/WSL，也不依赖GITHUB_TOKEN推送触发另一个工作流。本地开发同样每6小时刷新，页面每5分钟读取快照。

## 7. 维护与缺失信息

数据维护需要明确未匹配存量的对应任务、需求方、缺少的目标量和优先级。当前没有GitHubremote或线上部署URL，发布要补齐仓库地址与Pages配置。在Secrets配置HF_TOKEN/MS_TOKEN。HF单库读取成功，全量尝试遇到超时；MS请求HTTP403，需要有仓库访问权限的有效凭据。超时/限流有限重试，单平台元数据阶段最多10分钟；失败项保留上次值并记录失败，未读取完整目录不标记全量成功。计划表/DSH变更仍通过本地导入与Git审核。

可选SHA-256密码仅作界面入口控制，默认关闭；公开Pages的JS/JSON可直接读取。私有数据需要托管端访问控制，不能依赖客户端密码哈希。

历史错误脚本/数据/报告保留在本地.cache/legacy，不参与构建、导入或发布。每次修改先完成必要验证，随后提交；报告只填写已执行的测试，不使用“95%/100%”替代证据。
