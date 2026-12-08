# Campura One School Web — 学校管理端 / School Administration Console

[中文](#中文) · [English](#english)

---

## 中文

Campura One 的学校管理 Web 应用，使用 **React 19 + Vite 8**。学校管理员通过它维护学校资料、院系班级目录、学生与账号、通知、学期、课表、校历、广告审核、校园地图与仪表盘。

应用有两条运行路径：

- **live**：`VITE_APP_MODE=live`，通过同源 `/api/` 调用 `Server/` 的 PHP 学校管理接口，使用短期 Bearer 会话令牌。
- **demo**：默认开发模式，使用内存中的虚构数据，不连接任何后端。

生产构建固定为 live 且 `VITE_API_BASE` 为空，因此浏览器只能发同源请求，不会回退到演示数据。

### 功能与接口覆盖

| 页面区域 | 对应 Server 操作 |
| --- | --- |
| 登录与账号 | `login`、`session`、`logout`、`password` |
| 学校设置 | `profile`、Logo 上传 |
| 收件人 | `directory`、分页学生查询 |
| 学校初始化 | 组织动作、学生与账号动作、CSV 导入、`system` 状态 |
| 通知 | 分页列表、新建、编辑、撤回、历史 |
| 学期 | 新建、编辑、列表 |
| 课表 | 分页班级列表、详情、基础版本上传、整周临时覆盖与撤销、历史、恢复 |
| 校历 | 历史、完整版本上传、恢复、原文件下载 |
| 广告审核 | 分页列表、决定、撤下、重新提交、历史 |
| 校园地图 | `.camap` 校验、草稿上传、主图预览、冲突选择、发布、历史下载与恢复 |
| 仪表盘 | 权威 API 指标与稀疏七日审核趋势 |

### 开发与验证

```sh
npm ci
npm run dev        # 默认 demo 模式
npm test           # node --test tests/*.test.js
npm run lint
npm run build
```

连接本地后端时使用私有的 `.env.local`（不要提交）：

```sh
VITE_APP_MODE=live
VITE_API_BASE=http://127.0.0.1:18083
```

PHP 侧的 `CAMPURA_ADMIN_ORIGINS` 必须允许该开发 Origin。**不要在 `VITE_*` 变量中写入密码或 API 令牌。**

校园地图功能要求相邻的 SDK 仓库已完成构建：

```sh
cd ../CampuraOne_Camap_SDK/typescript
npm ci && npm run build
```

### 行为约定

- API 调用同源、不携带浏览器环境凭据、使用短期 Bearer 令牌，并遍历所有结果分页。
- 409 会先刷新当前状态再重试；会话令牌存于 sessionStorage，勾选「记住我」时改用 localStorage。
- 明文密码从不持久化；修改密码会吊销全部管理员会话。
- 时间与金额按 `system.php` 返回的 `timezone` 与 `currency` 格式化。
- 导入（`.docx` / Markdown / 文本、ICS、Logo）先在浏览器内校验并预览，操作者显式提交后才写入。旧版二进制 `.doc` 需先在 Word 或 LibreOffice 中另存为 `.docx`。
- DOCX 内嵌图片不会上传或渲染，会在预览中提示。
- 不可用的曝光、点击、活跃用户与收入指标保持「不可用」，不用模拟值冒充。

### 部署

自托管部署包位于 `Server/`：`compose.production.yml` 构建本应用并通过 Caddy 发布。详见 `docs/deployment.md`、`Server/docs/SELF_HOSTING_DEPLOYMENT.md` 与 `Server/docs/BACKUP_RESTORE.md`。部署包为本地初稿，尚未在学校生产服务器上构建、启动或验收。

### 已知限制

- `index.html` 固定 `lang="zh-CN"`，界面文案尚未资源化；部分组件名含 `Demo` 但同时用于 live 路径。
- 校园地图的编辑器下载入口由 `VITE_CAMAP_EDITOR_DOWNLOAD_URL`（演示）或 `CAMPURA_CAMAP_EDITOR_URL`（服务端）指定。
- 编辑器不实现 MapKit 底图或室内导航。

### 许可

本仓库适用 [LICENSE](LICENSE)（源码公开许可 v1.0）。为保证项目正常开发与协作，当前暂时使用该自定义许可：源码公开可见，便于开发、评审与教学演示；版权归 Lin Shay（LShayc1owN）所有，目的在于防止他人冒名顶替或挪用本项目及 Codex 协助产出的劳动成果。商业使用、生产部署与再分发需另行取得书面授权。

- [AUTHORS.md](AUTHORS.md) — 作者与贡献声明
- [GOVERNANCE.md](GOVERNANCE.md) — 项目治理与对外代表权
- [HISTORICAL_RIGHTS.md](HISTORICAL_RIGHTS.md) — 历史版本权利声明与提交清单

### 相关文档

- `docs/school-api-demo.md` — 与 Server 接口的字段对齐
- `docs/camap.md` — 校园地图管理
- `docs/deployment.md` — 部署与导入行为
- 工作区级规划：`../../docs/chat-migration/`

---

## English

The school administration web app of Campura One, built with **React 19 + Vite 8**. School administrators use it to maintain the school profile, campus/department/class directory, students and accounts, notices, terms, class schedules, the academic calendar, advertisement review, the campus map and the dashboard.

The app has two runtime paths:

- **live**: `VITE_APP_MODE=live`, calling the PHP school administration APIs in `Server/` through same-origin `/api/` with a short-lived Bearer session token.
- **demo**: the default development mode, using in-memory fictional data and no backend at all.

The production build is pinned to live with an empty `VITE_API_BASE`, so the browser can only issue same-origin requests and can never fall back to demo data.

### Features and API coverage

| Area | Server operations |
| --- | --- |
| Sign-in and account | `login`, `session`, `logout`, `password` |
| School settings | `profile`, logo upload |
| Recipients | `directory`, paged student search |
| School setup | organization actions, student and account actions, CSV import, `system` status |
| Notices | paged list, create, edit, revoke, history |
| Terms | create, edit, list |
| Class schedule | paged class lists, detail, base upload, temporary whole-week override and cancel, history, restore |
| Academic calendar | history, full version upload, restore, original file download |
| Ad review | paged list, decision, withdraw, resubmit, history |
| Campus map | `.camap` validation, draft upload, master map preview, conflict selection, publish, history download and restore |
| Dashboard | authoritative API metrics and a sparse seven-day review trend |

### Development and verification

```sh
npm ci
npm run dev        # demo mode by default
npm test           # node --test tests/*.test.js
npm run lint
npm run build
```

To connect a local backend, use a private `.env.local` (never commit it):

```sh
VITE_APP_MODE=live
VITE_API_BASE=http://127.0.0.1:18083
```

`CAMPURA_ADMIN_ORIGINS` on the PHP side must allow that dev origin. **Never put passwords or API tokens in `VITE_*` variables.**

The campus map feature requires the adjacent SDK repository to be built first:

```sh
cd ../CampuraOne_Camap_SDK/typescript
npm ci && npm run build
```

### Behaviour conventions

- API calls are same-origin, omit browser ambient credentials, use a short-lived Bearer token and follow all result pages.
- A 409 refreshes current state before retrying; session tokens live in sessionStorage, or localStorage when "remember me" is selected.
- Plaintext passwords are never persisted; changing a password revokes all administrator sessions.
- Times and amounts are formatted with the `timezone` and `currency` returned by `system.php`.
- Imports (`.docx` / Markdown / text, ICS, logo) are validated and previewed in the browser first and are written only when the operator explicitly submits. Legacy binary `.doc` must first be saved as `.docx` in Word or LibreOffice.
- Embedded DOCX images are neither uploaded nor rendered, and are reported in the preview.
- Unavailable exposure, click, live-user and revenue metrics stay unavailable rather than simulated.

### Deployment

The self-hosting deployment package lives in `Server/`: `compose.production.yml` builds this app and serves it through Caddy. See `docs/deployment.md`, `Server/docs/SELF_HOSTING_DEPLOYMENT.md` and `Server/docs/BACKUP_RESTORE.md`. The package is a local draft and has not been built, started or accepted on a school production server.

### Known limitations

- `index.html` pins `lang="zh-CN"` and UI strings are not yet resource-based; some component names contain `Demo` while also serving the live path.
- The campus map editor download entry is set by `VITE_CAMAP_EDITOR_DOWNLOAD_URL` (demo) or `CAMPURA_CAMAP_EDITOR_URL` (server side).
- The editor implements neither a MapKit basemap nor indoor navigation.

### License

This repository is covered by [LICENSE](LICENSE) (source-available license v1.0). To keep development and collaboration working, this custom license is used for now: the source is publicly visible for development, review and teaching demonstrations, while copyright remains with Lin Shay (LShayc1owN). The purpose is to prevent others from falsely claiming or appropriating the work of this project and of the Codex-assisted output. Commercial use, production deployment and redistribution require separate written authorization.

- [AUTHORS.md](AUTHORS.md) — authorship and contribution statement
- [GOVERNANCE.md](GOVERNANCE.md) — governance and external representation
- [HISTORICAL_RIGHTS.md](HISTORICAL_RIGHTS.md) — historical rights and commit register

### Related documentation

- `docs/school-api-demo.md` — field alignment with the Server APIs
- `docs/camap.md` — campus map management
- `docs/deployment.md` — deployment and import behaviour
- Workspace-level planning: `../../docs/chat-migration/`
