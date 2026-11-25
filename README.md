# TacVerse Workbench Dashboard

可交互的数据/任务管理页面：本地开发版通过面板编辑，正式静态版展示已确认数据。统一展示任务规划、已有存量、HF/ModelScope 仓库、三方来源、本体标签和任务与数据的关系。

当前修复版本：2026-11-24。以实际测试与 [REPAIR_REPORT.md](REPAIR_REPORT.md) 为准。

## 启动

需要 Node.js 22.13+、Python 3.10+。不需要新建虚拟环境。

```powershell
npm ci
python -m pip install -r scripts/requirements.txt
npm run dev
```

访问 http://localhost:3000。默认不启用界面密码；已有 `.env.local` 可以覆盖配置。

管理面板：http://localhost:3000/manage/。任务详情和数据详情也提供本地编辑入口。保存为磁盘草稿后，在“变更预览”检查并确认写入展示数据，再通过Git提交与合并。具体步骤见 [LOCAL_EDITING.md](LOCAL_EDITING.md)。

## 数据口径

| 数据 | 口径 |
| --- | --- |
| 规划基线 | 三家公司246项任务汇总，读取246有效行，保留跨公司任务来源 |
| 星依智能 | 指定113项主表，排除名称有删除线的2条新增/覆盖，结合274表已复核同义关系合并 |
| 当前规划 | 304项去重任务，不把189条存量记录再追加为规划任务 |
| 当前采集方 | 千觉148、星依智能107、博登49；默认每个任务只有一个当前采集方，历史候选公司保留溯源 |
| 存量汇总 | 189条“采集配置+英文数据名”汇总，177种短名；原表历史时长2395.837074小时，排除小计/合计 |
| HF | viewer缓存743个仓库；4个文件夹容器及子集不叠加进仓库总量 |
| ModelScope | viewer缓存126条，链接指向实际hub仓库和路径；缺失大小保留未知 |
| 本体 | 存量Excel内13场景域、17任务族、16物体；保留三张原表矩阵和○候选标记 |
| DSH | 只读SQLite导出50条博登记录，补充既有49项任务的来源，不新增重复规划 |

存量表来自HF与ModelScope，是两平台的历史汇总，不能作为第三个平台相加。内部代码使用`XR-`，稳定任务ID保留。`xtac-umi-g1`表示带头显，`taccap-g1`表示不带头显；英文名（如`arrange-desk-items`）将同一任务的不同模式、平台与日期批次关联起来。

多平台汇总按“采集模式+英文名”分组，优先采用发布库；没有发布库时按日期批次去重，同日期镜像优先HF，避免把发布库和其批次重复相加。汇总时长随平台目录和已复核归类规则重算；缺失平台元数据时沿用原表并标注历史快照。总览同时保留原表2395.837074小时，两种口径不能直接比较为新增/减少量。按平台拆分用于追溯，不能再将拆分结果相加为去重总量。未知统计保持空值，不填零。

通用归类：已知主任务存在时，`-a/-b/-c`或`_a/_b/_c`等单字母后缀归入主英文名，适用于两种采集模式及带日期的批次。例如`insert-locating-pin-a/b`均归入`insert-locating-pin`。主名必须来自目录、存量表或任务声明；找不到主名的后缀保留待确认，数字/版本号不自动删去。原始仓库名、ID、URL和来源行保留，原始名字仍可搜索。

有主发布库时采用主库，只有字母分库时各分库计入一次，同名跨平台镜像去重；没有发布库时，按“原始分库名+日期”去重批次。存量表同一归类的多行仍保留溯源，当前汇总时长按“主英文名+采集模式”只计一次；原表历史时长保留原值。刷新、重新导入、任务关联、统计及Excel导出均应用同一规则，手动选择精确仓库的关联继续保留。

采集方（千觉/星依智能/博登）与需求方独立。需求来源可填写多个名称、文件/路径/链接与说明；未填写需求方时，按管理约定默认显示采集方，并标记“默认采集方”，随采集方变化。已填写需求方优先，原始空值和来源文件保留，默认值不写作已核验需求方。任务详情、搜索和Excel使用相同口径。

当前任务默认只允许一个采集方和一个需求来源。只有明确开启并确认`allow_multiple_sources`后才可增加来源，面板和接口同时校验。已有额外公司/文件归档在source_candidates、demand_source_candidates及历史原始记录中，不当作当前有效来源；星依智能默认优先指定113项主表。需求文件可从已导入文件选择或通过本机文件选择器绑定，仅保存文件名，不公开路径与文件内容。表格保持字段宽度，横向滚动查看全部列，长英文名显示省略并保留完整标题。

任务需求来源说明“谁提出需求、哪份文件提出需求”；关联数据按英文名与采集模式归为数据项。HF / ModelScope 提供发布汇总、发布分库与采集批次，存量表是历史凭据。平台记录和历史表记录分别标注“计入统计”与“仅供追溯”，同一内容不因多个平台或日期批次重复累计。

数据页按同中文名称聚合，单张卡片保留多个英文名与头显模式；模式筛选同时适用于汇总、HF、MS。点击卡片可检查各模式统计及原始来源，导出的Excel包含“同名任务汇总”和“来源明细”，源记录不被删除或改名。

关联数据集是规划任务与汇总记录/平台仓库的多对多关系，由源任务名称、英文名、已确认别名或手工选择建立。`inventory-`标识HF/MS的历史汇总条目，`huggingface-`/`modelscope-`标识具体平台记录，均为稳定内部ID。详情列表展示英文名、平台、模式与可访问的源链接，“用于统计”标记实际采用记录，其余用于追溯。关联存在不等同于所有记录相加，也不代表采集目标达标。

关联列表按“采集模式+归类英文名”展示一个数据项，名称、当前统计和用途不重复列出；同一项可以有多个来源绑定和用途。默认收起绑定明细，展开后可逐条查看原始来源、用途、详情和平台链接。展示合并不会删除绑定或将统计、汇总、批次时长相加。

正式版只读取 `public/data/workbench.json`，不应用浏览器草稿。开发版通过本地编辑服务读取磁盘草稿与展示快照。旧原型与错误报告备份于本地 `.cache/legacy/`，不进入版本库或静态站点。

## 更新真实数据

在当前Windows工作目录运行：

```powershell
python scripts/import_catalogs.py
python scripts/import_dsh.py
npm run data:build
npm run test:data
```

两个导入器读取 viewer 缓存与 DSH SQLite，不请求网络、不读取Token、不修改源数据库。默认路径对应本项目授权的Windows/WSL源文件；其他机器使用 `--hf`、`--ms`、`--database`、`--task-root` 和 `--stock` 覆盖路径。

```powershell
python scripts/build_snapshot.py --task-root '<任务目录>' --stock '<存量表.xlsx>' --catalog data/catalogs/viewer.json --dsh data/catalogs/dsh.json
```

初次导入保留viewer缓存与本机Excel的来源。后续平台统计直接请求HF/MS元数据，无需GitHub runner读取Excel或WSL：

```powershell
npm run data:refresh
```

本地开发服务每6小时刷新一次（`WORKBENCH_REFRESH_HOURS`可调整）；打开的页面每5分钟读取最新快照。GitHub `update-data.yml`每6小时或手动运行，在默认分支刷新、校验、提交并部署；定时运行可能受GitHub调度延迟影响。任务规划、需求来源、标签及已确认编辑保留；新仓库按英文名关联，失败请求保留上次缓存，源更新时间与刷新尝试时间分别记录。

在GitHub Secrets配置`HF_TOKEN`、`MS_TOKEN`，Token仅在服务端使用。HF公开目录可匿名访问，私有目录需要权限。本机可复用SDK登录缓存。HF单库读取验证成功，全量目录尝试遇到超时；ModelScope返回HTTP403，需要有效且有目标仓库权限的MS凭据。已记录失败并保留原数据，超时/限流会有限重试，单平台元数据处理最长10分钟，避免刷新进程无限等待。

## 交互与协作

- 任务：表格/看板/数据统计，搜索中英文名、XR与原始编号、需求来源；三方采集方、模式、平台、状态、场景、标签及关联筛选；支持多平台去重汇总与拆分统计。
- 数据：HF/MS汇总视图及平台明细，配置筛选、分页、原始来源、平台链接、关联规划详情。
- 关联：正式版展示分页矩阵/列表；本地开发版可添加或移除关联，磁盘草稿在刷新、导航和重启后保留。
- 本体：真实标签搜索、三矩阵切换/点选、关联任务查找、按需SVG三维投影旋转与缩放。
- 缺口：列出暂无确定关联的规划，原表没有优先级时显示未标注。
- 导出：当前筛选的JSON/CSV/Excel。任务Excel含“任务汇总”和“按来源统计”，保留英文名、模式、需求来源、数值时长、轨迹和帧数；冻结表头、筛选、自动换行。

本地管理面板“确认并写入展示数据”自动写入 `data/overrides/editor.json` 与 `public/data/workbench.json`；提交这两份文件并合并到正式分支后，Pages只展示已确认结果。执行 `npm run data:build` 会自动重新应用已确认编辑。

仍可将导出的映射JSON作为审核文件放入版本库，例如 `data/overrides/mappings.json`，然后执行：

```powershell
python scripts/build_snapshot.py --catalog data/catalogs/viewer.json --dsh data/catalogs/dsh.json --mappings data/overrides/mappings.json
npm run test:data
```

审核文件可包含部分任务，脚本校验任务/数据ID和重复项，重建双向关系并保留手工标记。面板已确认的编辑最后应用；同一任务的关联以面板确认结果为准。多人通过Git审核协作，GitHub Pages只提供展示。

## 验证

```powershell
npm run lint
npm run typecheck
npm run test:data
npm run test:editor
npx playwright install chromium
npm test
npm run build
```

可复用本机Chrome：`$env:BROWSER_CHANNEL='chrome'`。浏览器测试覆盖展示与开发面板，默认启动3100端口及独立测试数据目录，不修改正在使用的3000端口或正式数据。开发缓存位于`.cache/next-dev`，测试缓存位于`.cache/next-e2e`，与生产`.next`隔离，构建不会删除正在使用的开发缓存。正式产物测试设置 `TEST_READ_ONLY=true`，检查编辑入口/API不可用、旧浏览器草稿不生效。数据测试核对原Excel与JSON，CI没有原件时跳过原件比对，保留结构与关系检查。

## GitHub Pages

部署工作流从仓库名生成基础路径，检查通过后上传`out/`。需要配置GitHub远程仓库，并在Settings → Pages将Source设为GitHub Actions；当前本地仓库尚无remote。

与项目Pages相同的子路径预览：

```powershell
$env:NEXT_PUBLIC_BASE_PATH='/tacverse-workbench-dashboard'
$env:NODE_ENV='production'
npm run build
python scripts/serve_export.py --base-path /tacverse-workbench-dashboard
```

访问 http://localhost:4173/tacverse-workbench-dashboard/。直接刷新子页面、加载JSON、站内跳转和导出均经过静态浏览器测试。

可选 `NEXT_PUBLIC_AUTH_ENABLED` 密码只控制界面入口。静态JS/JSON仍可直接访问，不能用作私有数据保护；私有部署需要支持访问控制的托管方案。

更多执行细节：[EXECUTION_PLAN.md](EXECUTION_PLAN.md)。对外概览：[OVERVIEW_PLAN.md](OVERVIEW_PLAN.md)。
