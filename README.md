# TacVerse Workbench Dashboard

任务规划、平台存量和本体标签的管理工作台。Next.js 静态版展示已确认快照；本地开发版支持任务编辑、关联调整和磁盘草稿。支持移动端、URL 筛选、统计口径切换及 JSON／CSV／Excel 导出。

## 本地运行

需要 Node.js 22.13+、Python 3.10+，可使用已有 base 环境。

```powershell
npm ci
python -m pip install -r scripts/requirements.txt
npm run dev
```

访问 http://localhost:3000；管理面板为 `/manage/`。编辑和确认流程见 [本地编辑指南](LOCAL_EDITING.md)。

## 密码配置

前端入口仅由 `NEXT_PUBLIC_AUTH_PASSWORD_HASH` 决定：留空时直接进入；配置有效的 SHA-256 十六进制哈希时要求密码。无单独启用开关，格式错误会阻止构建。修改配置后重启开发服务，或重新构建静态站点。登录有效期为7天；更换哈希会使旧登录状态失效。

复制 `.env.example` 为 `.env.local`，按需配置：

```dotenv
NEXT_PUBLIC_AUTH_PASSWORD_HASH=
NEXT_PUBLIC_BASE_PATH=
```

Windows 下运行下面的命令，隐藏输入密码，并只输出64位哈希；将输出复制到密码配置中：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/password-hash.ps1
```

Unix 下可使用标准输入生成哈希，不把密码放进命令行参数；输入结束后按 Ctrl+D：

```powershell
node --input-type=module -e "import {createHash} from 'node:crypto'; let text=''; process.stdin.setEncoding('utf8'); process.stdin.on('data',chunk=>text+=chunk); process.stdin.on('end',()=>console.log(createHash('sha256').update(text.replace(/\r?\n$/,'')).digest('hex')))"
```

这是前端密码入口，不是页面或数据加密。静态 JS／JSON 仍可直接访问，密码哈希也会进入前端构建；需要保护私有数据时，应使用服务端认证和 HTTPS。

## 数据来源与统计

| 来源 | 用途 |
| --- | --- |
| `TacVerse存量数据汇总表-2026-07-01-2026-11-24-20261123.xlsx` | 千觉机器人任务分类、名称、标签及格式参考；忽略全部数据量 |
| `千觉-UMI视触觉平行夹爪数据采集任务规划.xlsx` | 星依智能任务原表；名称有删除线的任务不计入 |
| `博登5个一级场景50任务清单.xlsx` | 博登智能任务原表；同名任务按场景区分 |
| 246任务汇总表／274任务本体表 | 补充标签、别名和操作细节，不决定任务归属或新增来源任务 |
| HuggingFace／ModelScope | 唯一的数据量依据：`meta/info.json` 的帧数、FPS和轨迹数 |

当前存量采集方统一为千觉机器人。星依智能和博登智能的规划独立保留，不通过相同英文名认领千觉数据。原始仓库名保留，已核验拼写别名单独归类。

- **采集批次存量（默认）**：只统计带有效日期后缀的仓库。
- **发布汇总参考**：无日期后缀的主库／分库，独立展示，不计入采集存量。
- 两种口径不相加。同采集方、模式、原始英文名和日期的平台副本只计一次；有效测量优先，再优先 HF。a/b 等独立批次分别保留。
- 时长＝帧数／FPS／3600。缺失测量保持未知，不回退 Excel；真实零值保留。已知部分合计明确标注，不能当作完整量。
- 平台冲突保留双方依据及选择说明；已不在目录中的旧仓库仅供追溯。关联存在不代表采集目标达标。
- `taccap-g1` 为不带头显，`xtac-umi-g1` 为带头显。共享数据跨任务汇总时去重。

正式快照为 `public/data/workbench.json`，平台目录为 `data/catalogs/viewer.json`。源文件位置对外只保留文件名与表内定位。

## 更新与导出

```powershell
npm run data:refresh
```

刷新直接读取 HF／MS，无需 Excel、WSL 或 viewer 服务。本机可复用 Python 环境的 SDK 登录缓存，也可设置服务端环境变量 `HF_TOKEN`、`MS_TOKEN`。失败时保留已有测量及时间，新仓库缺少统计文件时标为未统计。令牌不写入快照。

HF 凭证必须能读取 TacVerse 的私有数据集，仅有公开读取权限会漏掉大部分仓库。已确认的库不再可见或目录突然大幅缩减时，刷新会保留已确认目录并提示核验权限，不将不可见仓库当作删除；只有确认源目录确实减少时才使用 `--allow-catalog-shrink`。ModelScope 目录存在但 `meta/info.json` 返回404时，应由数据发布方补齐真实统计文件，不能用零值或 Excel 数量代替。

`npm run dev` 默认每6小时采集一次，可用 `WORKBENCH_REFRESH_HOURS` 调整。本机静态预览不执行采集。打开的页面每5分钟检查已生成快照；总览页“检查快照更新”显示结果，时间与运行说明默认折叠。

重新导入任务原表时使用：

```powershell
python scripts/build_snapshot.py --task-root '<任务原表目录>' --stock '<存量分类表.xlsx>' --catalog data/catalogs/viewer.json
```

该操作需要原始 Excel；已有已确认编辑会重新应用。旧快照中的原表数量也会在读取或刷新时清理。

“导出存量汇总表”提供采集批次和发布参考两个选项，保留原表六列分类、合并、小计／合计及三张关系矩阵，另附统计明细、平台去重对账和仓库记录。矩阵只保留关系标记，原表数量不展示、不导出。普通导出使用当前筛选结果。

## GitHub 配置

在仓库 **Settings → Secrets and variables → Actions** 配置：

仓库已有工作流，直接打开 **Actions** 列表即可；`/actions/new` 是模板选择页面，无需点击 Configure 或新增 Next.js 模板。

| 类型 | 名称 | 用途 |
| --- | --- | --- |
| Secret | `HF_TOKEN` | HF 平台访问凭证 |
| Secret | `MS_TOKEN` | MS 平台访问凭证 |
| Secret | `WORKBENCH_PASSWORD_HASH` | 可选前端密码哈希；未配置时入口关闭 |
| Variable | `ENABLE_GITHUB_PAGES` | 设为 `true` 才发布 Pages；默认仅构建和验证 |

`HF_TOKEN`、`MS_TOKEN` 和密码哈希在 **Secrets → New repository secret** 添加。`ENABLE_GITHUB_PAGES` 必须在 **Variables → New repository variable** 添加，值为 `true`；同名 Secret 不会被工作流读取。平台凭证使用具有目标数据仓库读取权限的访问令牌。

配置或更换密码 Secret 后，手动运行 **Deploy GitHub Pages** 重新构建即可生效。平台 Secret 在每次刷新时读取；工作流不会自动续期或轮换平台凭证，也不会继承本机登录缓存。

`update-data.yml` 每6小时或手动刷新、校验、提交统计；北京时间计划为02:00、08:00、14:00、20:00，实际执行可能延迟。开启 Pages 后刷新会同步构建并部署。仓库需允许工作流写入默认分支；分支保护需允许对应自动化操作。

仓库只保留 `main`，版本依赖升级由人工安排，不自动生成版本更新 PR。

开启 Pages 前，在 **Settings → Pages** 将 Source 设为 **GitHub Actions**，并确认账号支持当前仓库可见性下的 Pages。仓库私有不等于 Pages 访问受限；访问策略由 GitHub 托管配置决定。

按顺序完成验证：

1. **Verify dashboard → Run workflow → main**，确认代码、数据、浏览器和静态构建检查通过。
2. **Deploy GitHub Pages → Run workflow → main**，等待 build 和 deploy 完成，再打开 Pages 地址。
3. **Refresh HF and ModelScope statistics → Run workflow → main**，确认两平台刷新结果；之后默认每6小时调度。

若运行详情提示 `The job was not started because recent account payments have failed or your spending limit needs to be increased`，任务尚未启动，原因属于账号账单／消费额度，不是代码失败。先检查账号 **Billing & plans**；公开仓库调整或额度恢复后，可在当前默认分支启动新运行验证。历史失败记录不会自动变成成功，无需重复创建工作流。工作流已经声明所需的写入权限，通常不必把仓库默认权限从 Read 改为 Read and write。

## 静态预览与验证

```powershell
$env:NEXT_PUBLIC_BASE_PATH='/tacverse-workbench-dashboard'
npm run build
python scripts/serve_export.py --base-path /tacverse-workbench-dashboard
```

访问 http://localhost:4173/tacverse-workbench-dashboard/。局域网预览增加 `--host 0.0.0.0`，通过本机局域网 IP 访问。

```powershell
npm run lint
npm run typecheck
npm run test:data
npm run test:editor
npm run test:unit
npx playwright install chromium
npm test
npm run build
npm run test:static
```

本机 Chrome 可设置 `$env:BROWSER_CHANNEL='chrome'`。浏览器测试使用3100端口、独立快照和草稿，不修改正式数据。CI 无原始 Excel 时跳过原件比对，仍检查数据结构、来源、关系和统计。静态测试覆盖密码配置、页面、筛选、导出与只读边界。

## 设计参考

展示精修参考 [unslop](https://github.com/heydamir/unslop)，作者 [Damir Sokolovsky / @heydamir](https://x.com/heydamir)，许可 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。参考版本 `620163eedb3529d9cd23a3994ed8d287d06f760d`；应用并调整了中性色、控件层次、数字对齐和移动端布局。
