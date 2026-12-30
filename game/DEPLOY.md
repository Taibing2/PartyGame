# 独立部署 · Self-hosting

本目录包含运行所需的全部代码。页面、接口和事件流共用一个域名的根路径。请在单个 Node.js 进程中运行一个实例。房间状态和事件订阅由该进程管理，SQLite 保存账号、会话、房间与成绩。

Everything needed at runtime is in this directory. Serve the UI, API and event stream at the root of the same origin. Run a single instance. It keeps live rooms and subscriptions in process and persists users, sessions and room snapshots in SQLite.

## 本机 · Local

```sh
cd game
node --test test.cjs network-test.cjs
node server.cjs
```

Node.js 24。默认使用 [本机入口](http://127.0.0.1:3187/) 和 `.data/party.sqlite`。无需安装运行依赖。服务启动后可以在另一个终端执行 `curl -fsS http://127.0.0.1:3187/health`。

Use Node.js 24. The default listener is loopback only. Runtime dependencies are built in. The local database lives at `.data/party.sqlite`. The health endpoint returns an object with `ok` set to `true` on success.

## Docker Compose

从仓库根目录进入 `game/`，第一次部署时创建自己的配置。已有配置请保留。示例域名需要换成你自己的 HTTPS 来源地址，不能含子路径。域名解析、证书和反向代理由部署方配置。

Start in `game/`. Copy the example only for a fresh installation. Set `PUBLIC_ORIGIN` to your own HTTPS origin without a path. Configure DNS, TLS and a reverse proxy on your host.

```sh
test -f .env || cp .env.example .env
# Edit .env before continuing
docker compose config --quiet
docker compose up -d --build --wait
curl -fsS http://127.0.0.1:3187/health
```

| 名称 / Name | 用途 / Purpose |
| --- | --- |
| `PUBLIC_ORIGIN` | 例如 `https://party.example`，生产环境必填。Use the exact public HTTPS origin. |
| `INVITE_CODE` | 可选的站点准入码，默认留空。Optional site invitation code, separate from a room code. |
| `HOST`、`PORT` | 直接运行时默认 `127.0.0.1`、`3187`。Compose publishes only to host loopback. |
| `DATA_DIR` | 直接运行默认 `.data`，容器内为 `/data`。Keep the named volume mounted across releases. |

## 反向代理 · Reverse proxy

将以下片段放进已经配置好 HTTPS 的 Nginx 站点。使用整站转发，保留请求头和 Cookie。房间通过 `/api/live` 接收事件流，关闭缓冲并给长连接留出时间。

Use the following location inside an existing TLS-enabled Nginx virtual host. The event stream at `/api/live` needs an unbuffered connection. Preserve cookies and the original host.

```nginx
location / {
    proxy_pass http://127.0.0.1:3187;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Connection "";
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 300s;
}
```

## 更新和验收 · Updating and verifying

1. 选择无人对局的时段，记下旧提交，使用 SQLite 在线备份或在停服后备份完整数据目录。不要只复制正在写入的主文件。 / Record the previous revision and take a consistent SQLite backup when no game is in progress.
2. 在仓库根目录运行 `git pull --ff-only`。回到 `game/`，复测后重复上方构建和健康检查。保持相同的 Compose 项目名和数据卷。 / Pull with fast-forward only, rerun tests, rebuild and keep the same volume and project name.
3. 在两台设备检查建房、输入房间码、补位、二次确认、断网回座和结算。 / Verify room creation, joining, bots, roster confirmation, reconnect and scores on two devices.
4. 若新版本异常，切回已记录的提交并重建，保留数据库和备份。请勿使用 `docker compose down -v`。 / Roll back by rebuilding the prior revision. Preserve the database and backups.

运行数据、日志、真实站点和部署配置请留在自己的环境内。Keep real origins, secrets, runtime data and logs out of commits, screenshots and support requests.
