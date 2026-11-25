# 本地面板编辑与正式展示

日期：2026-11-25。

## 日常使用

```powershell
npm run dev
```

访问 http://localhost:3000/manage/，或通过页面顶部“打开管理面板”进入。

1. 在“任务编辑”搜索并编辑任务，也可新增规划任务。支持名称、状态、三方/自定义采集方、多个英文数据名、需求方与来源文件、业务场景、配置说明、优先级、本体标签和备注。
2. 在“数据备注”编辑显示名称、补充标签、管理备注；也可从数据详情直接进入编辑。
3. 在关联页面编辑任务与数据的关系。原始平台身份、时长、轨迹数和来源定位由导入文件维护。
4. 保存时只写磁盘草稿。刷新、跨页面、服务重启后仍保留，其他本地页面也能看到同一份草稿。
5. 在“变更预览”逐项查看原值和草稿值。可“丢弃全部草稿”，或“确认并写入展示数据”。确认对话框说明将写入正式展示快照。
6. 检查Git变更、测试、提交并合并到正式分支。Pages构建始终只展示已确认数据。

任务详情提供“编辑这项任务”，数据详情提供“编辑数据备注”。面板编辑保留原始名称、编号、文件、工作表和行号，新增任务明确记录为本地人工规划。

英文数据名每行一个，填写`arrange-desk-items`这类短名，不带平台、模式前缀或日期。保存后关联两平台所有匹配英文名的记录，包括带头显与不带头显；可填写多个英文名。只修改备注不会重写英文名关联。需要精确限制仓库时，在关联页手动选择数据；后续修改英文名将重新按英文名关联。

需求来源由需求方与凭据文件组成。面板可绑定已导入文件，或选择本机文件，另可填写工作表、任务编号、页码及说明。绑定只保存文件名，不上传文件内容；更换文件会清空旧文件的行号/链接。页面、接口、历史记录、JSON及Excel仅提供文件名与文件内定位，不显示原始目录。需求方未填写时默认采集方，填写后优先采用明确需求方。默认只有一个当前来源，多项需明确许可。

关联数据按“英文数据名 + 采集模式”归为数据项，与需求来源独立。HF / ModelScope 是数据平台，发布汇总、发布分库及采集批次是平台记录类型；存量表只是历史统计凭据，不是第三个平台或第三份数据。展开记录明细后，每条标注“计入统计”或“仅供追溯”。优先采用发布汇总，未发布时按批次去重，同一内容的平台副本只计一次；只有平台数据缺失时才采用历史表时长。

默认限一个当前采集方和一个需求来源；新增第二项前必须明确开启“允许本任务多来源”，许可会出现在变更预览并随确认文件保存。关闭许可时需只保留一个当前来源，旧公司和文件保留为历史溯源，不删除原件。后台接口同样拒绝未许可的多来源输入，包括在单个文件字段中填写多份文件。

## 草稿和正式文件

| 文件 | 作用 | 是否提交 |
| --- | --- | --- |
| `.cache/editor/draft.json` | 当前未确认的任务、备注与关联修改，含源版本指纹 | 否 |
| `.cache/editor/history/` | 每次确认写入前的展示数据和编辑文件备份 | 否 |
| `data/overrides/editor.json` | 已确认的版本化编辑指令 | 是 |
| `public/data/workbench.json` | 正式版展示快照 | 是 |

保存草稿不会写正式文件。确认时，后端校验任务/数据ID、来源选项、标签词典和双向关系；禁止通过备注面板篡改平台身份或原始统计。写入前先备份旧文件，写入失败不会直接覆盖有效的展示快照。

统计、关联任务名、来源会员数、数据反向关系、本体任务数和未关联记录随编辑一起重算。原表三张矩阵和数据时长保持来源口径。

## Git审核与发布

```powershell
git diff -- data/overrides/editor.json public/data/workbench.json
npm run test:data
npm run test:editor
npm test
git add data/overrides/editor.json public/data/workbench.json
git commit -m "data: update confirmed task planning and associations"
```

提交后经现有分支/PR流程合并。面板不会自动提交、推送或合并Git。正式构建没有本地编辑服务或代理；编辑按钮、管理面板表单和草稿读取均关闭。正式版的筛选、详情、本体交互和清单导出仍可用。

## 重新导入来源

```powershell
python scripts/import_catalogs.py
python scripts/import_dsh.py
npm run data:build
```

聚合脚本默认最后重新应用 `data/overrides/editor.json`，已确认的任务名称、标签、备注和手工关联不会被源导入冲掉。指定 `--editor <文件>` 可使用另一份已确认编辑。编辑引用的源任务ID消失或标签无效时，聚合失败并保留现有展示快照，先调整审核文件再重试。

源数据更新后，旧草稿显示“版本过期”，不再自动套用。丢弃旧草稿后重新编辑。两个页面同时保存时，后保存的一方若使用旧版本会收到刷新提示，避免覆盖前一个页面的变更。

## 测试与运行方式

`npm run dev` 同时启动绑定本机的编辑服务与Next开发服务器；每6小时调用Python刷新平台元数据，页面每5分钟读取快照。编辑本身无需Token；私有HF/MS统计刷新需有效凭据。无需新建虚拟环境或迁移数据库。正式构建没有编辑服务。

手动刷新可运行`npm run data:refresh`。刷新保留确认文件，不依赖重新解析Excel。已确认文件在刷新期间变化时，刷新停止写入，避免覆盖编辑，重试即可。源更新后的未确认草稿会被标记为过期。

`npm test` 使用3100端口、`.cache/next-e2e`缓存和`.cache/e2e-editor`独立数据；不会改正式快照。3000端口的开发缓存为`.cache/next-dev`，与生产构建隔离。`npm run test:editor`检查字段校验、磁盘持久化、确认发布、源更新冲突和正式模式禁用。

正式静态预览：

```powershell
$env:NEXT_PUBLIC_BASE_PATH='/tacverse-workbench-dashboard'
$env:NODE_ENV='production'
npm run build
python scripts/serve_export.py --base-path /tacverse-workbench-dashboard
```

正式版浏览器验证：

```powershell
$env:TEST_BASE_URL='http://localhost:4173'
$env:TEST_BASE_PATH='/tacverse-workbench-dashboard'
$env:TEST_READ_ONLY='true'
$env:BROWSER_CHANNEL='chrome'
npm test
```
