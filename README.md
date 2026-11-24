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
| 三方会员数 | 千觉148、星依智能124、博登49；跨公司任务可同时出现，不能相加为总任务数 |
| 存量 | 189条“采集配置+数据集名称”记录，177种短名，2395.837074小时；排除小计/合计 |
| HF | viewer缓存743个仓库；4个文件夹容器及子集不叠加进仓库总量 |
| ModelScope | viewer缓存126条，链接指向实际hub仓库和路径；缺失大小保留未知 |
| 本体 | 存量Excel内13场景域、17任务族、16物体；保留三张原表矩阵和○候选标记 |
| DSH | 只读SQLite导出50条博登记录，补充既有49项任务的来源，不新增重复规划 |

HF、MS与存量表可能描述同一份数据；各自时长分别展示。已有数据关联不代表目标采集量达标。供应方仅从任务源文件取得；没有证据的存量关联保留待确认。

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

HF/MS原始缓存的刷新由 `xense-lerobot-viewer` 完成。页面显示来源刷新时间，导入时间不冒充平台实时更新时间。GitHub托管runner无法访问本机Excel或WSL目录，因此工作流验证已提交快照；刷新在本机执行后提交。

## 交互与协作

- 任务：表格/看板、搜索名称与原始编号、三方来源、状态、场景、标签、数据关联筛选、来源详情。
- 数据：存量/HF/MS分别展示，配置筛选、分页、原始来源、平台链接、关联规划详情。
- 关联：正式版展示分页矩阵/列表；本地开发版可添加或移除关联，磁盘草稿在刷新、导航和重启后保留。
- 本体：真实标签搜索、三矩阵切换/点选、关联任务查找、按需SVG三维投影旋转与缩放。
- 缺口：列出暂无确定关联的规划，原表没有优先级时显示未标注。
- 导出：当前筛选的JSON/CSV，CSV正确保存嵌套字段、引号与换行。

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

可复用本机Chrome：`$env:BROWSER_CHANNEL='chrome'`。浏览器测试覆盖展示与开发面板，默认启动3100端口及独立测试数据目录，不修改正在使用的3000端口或正式数据。正式产物测试设置 `TEST_READ_ONLY=true`，检查编辑入口/API不可用、旧浏览器草稿不生效。数据测试核对原Excel与JSON，CI没有原件时跳过原件比对，保留结构与关系检查。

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
