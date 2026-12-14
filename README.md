# 予愿 · 双人约定许愿卡

> 两个人一起完成约定，把碎片攒成许愿卡，再一起把愿望变成现实。

一个完整的双人愿望管理应用：**Web / PWA + 微信小程序 + 微信云开发** 双端实现。  
项目从产品规则、数据模型、后端/云函数、前端页面到测试均为独立完成。

**在线 Demo：** [yuyuan-wishbook.onrender.com](https://yuyuan-wishbook.onrender.com)（演示暗号：`yuyuan-demo`，Render 免费实例首次打开可能需要几十秒唤醒）

![予愿桌面端](docs/screenshots/home-desktop.webp)
![予愿存折](docs/screenshots/wallet-desktop.webp)

> 作品集页面源码：[docs/index.html](docs/index.html)（推送到 GitHub 后可在 Pages 中开启）。

## 项目亮点

- **双人身份绑定**：小程序通过微信 OpenID 绑定两位成员；Web 端通过共同暗号登录，两个身份共用同一间小屋
- **可追溯的账本**：许愿卡/碎片都以流水入账，余额由流水推导，不直接维护“当前余额”字段，避免奖励漂移
- **乐观锁并发控制**：Web 端用版本号 + 条件更新 + 冲突重试，解决双端同时完成、重复领奖的问题
- **完整业务闭环**：约定 → 完成 → 奖励 → 碎片合成 → 许愿 → 兑现/收回 → 账单明细
- **多端同构**：Web/PWA 端与原生小程序端共用同一套规则：5 个 Tab、9 个页面，覆盖今日、存折、愿望、回忆、我的
- **工程化**：服务端 API 测试 + 云函数核心规则测试；Web 端支持 PWA 安装；小程序云函数统一入口

## 功能

### 约定与奖励

- 单次 / 每日 / 每周约定，支持自定义名称、备注、图标、奖励类型与数量
- 完成约定自动记账；支持撤销（奖励足够退回时）
- 每日/每周类型按周期重置；一次性约定只记录一次
- 连续打卡、35 天足迹、里程碑

### 许愿与兑现

- 用许愿卡写下愿望，指定给对方
- 对方兑现并留下兑现留言
- 等待中的愿望可以收回并退回许愿卡
- 已兑现的愿望展示兑现留言
- 存折明细记录每一笔卡片/碎片流水

### 双人小屋

- 双方各自拥有许愿卡/碎片存折
- 修改名字、纪念日、小屋暗号、碎片合成数量
- 数据导出
- 移动端底部导航 / 桌面端侧边栏，响应式布局
- PWA 安装

## 技术栈

| 端 | 技术 |
|---|---|
| Web / PWA | React 19、Vite、TypeScript、React Router、Express、PWA |
| 微信小程序 | 原生 WXML/WXSS/JS、微信云函数、云数据库、Node.js |
| 数据 | Web 端 JSON 文件存储；小程序端云数据库单文档状态 |
| 并发 | 版本号乐观锁、条件更新、冲突重试 |
| 测试 | Node.js node:test、云函数核心规则测试 |

## 架构

    Web / PWA
      React 19 + Vite + TypeScript
            │  REST / session
            ▼
      Express API  ──  AppStore（JSON 文件）
            │
            └─ 登录、约定、奖励、愿望、设置、导出

    微信小程序
      WXML/WXSS/JS
            │  wx.cloud.callFunction
            ▼
      cloudfunctions/wishbook（统一入口）
            │
            └─ lib/core.js（状态机、奖励、许愿、统计）
                  │
                  ▼
            云数据库 wishbook（单文档状态）

> Web 与小程序的业务规则独立实现，但保持同一套状态机与数据语义；小程序所有写操作都经云函数校验，客户端不直接写数据库。

## 核心设计

### 1. 余额由账本推导

许愿卡和碎片不保存“当前余额”，而是通过流水计算：

    当前余额 = 奖励流水合计 - 消费流水合计

完成约定、撤销、许愿、收回愿望都会写入流水。这样任何一次奖励/扣减都有记录，避免直接改余额导致数据不一致。

### 2. 乐观锁 + 冲突重试

Web 端每次修改都携带版本号，服务端条件更新；版本不匹配时返回冲突，由客户端重试。用于解决：

- 两个人同时完成同一个约定
- 同一个完成请求重复提交
- 双端同时刷新导致旧状态覆盖新状态

### 3. 双身份与权限

- 小程序：云函数从 cloud.getWXContext().OPENID 读取微信身份，不需要密码
- Web：两个成员共用小屋暗号，但各自登录为不同成员
- 服务端统一校验，客户端不直接访问存储

### 4. 小程序统一云函数入口

所有业务都收敛到 cloudfunctions/wishbook 一个云函数，降低部署与权限配置成本；业务逻辑抽到 lib/core.js，可以脱离微信环境做单元测试。

## 目录结构

    .
    ├─ src/                    Web 前端（React + TypeScript）
    ├─ server/                 Web 后端（Express + JSON 文件存储）
    │  ├─ app.js               REST API
    │  ├─ store.js             核心状态机与业务规则
    │  ├─ auth.js              登录/会话/暗号
    │  └─ *.test.js            API 测试
    ├─ docs/                   作品集页面 + 截图
    ├─ wxapp/                  小程序版
    │  ├─ miniprogram/         页面、组件、工具
    │  └─ cloudfunctions/wishbook/
    ├─ package.json
    └─ render.yaml             Render 部署配置

## 本地运行

### Web 版

要求：Node.js 20+

    npm install
    npm run build
    npm start

打开 http://localhost:8787。

演示暗号：yuyuan-demo。  
建议通过环境变量设置自己的暗号：

    APP_ACCESS_CODE=your-secret npm start

### 小程序版

1. 在微信开发者工具中导入 wxapp/
2. 将 wxapp/miniprogram/config.js 中的 envId 改成自己的云开发环境 ID
3. 将 wxapp/project.config.json 中的 appid 改成自己的小程序 AppID
4. 创建云数据库集合 wishbook
5. 上传并部署 wxapp/cloudfunctions/wishbook
6. 编译并在真机/模拟器中绑定身份

详细步骤见 [wxapp/部署说明.md](wxapp/部署说明.md)。

## 测试

    npm test          # Web 服务端 API 测试（17 个）
    npm run test:mini # 小程序云函数核心规则测试（9 个）

## 部署

### Web 端（Render）

已部署的在线 Demo：[https://yuyuan-wishbook.onrender.com](https://yuyuan-wishbook.onrender.com)（暗号：`yuyuan-demo`）。

仓库包含 [render.yaml](render.yaml)，可以在 Render 中直接导入：

1. 将仓库推到 GitHub
2. Render → New → Web Service → 连接仓库
3. 构建命令：npm ci && npm run build
4. 启动命令：npm start
5. 设置环境变量 APP_ACCESS_CODE（不要使用演示暗号）

注意：免费实例的本地 JSON 数据可能在实例重启/重新部署时重置；正式使用应换持久化数据库（Postgres/Supabase）或挂载持久化磁盘。

### 小程序端

小程序需要自己的 AppID 与云开发环境。仓库里已把 AppID 和云环境替换为占位符，导入后按 [wxapp/部署说明.md](wxapp/部署说明.md) 配置。

## 已知限制

- Web 端使用 JSON 文件存储，适合单实例演示；生产环境应替换为数据库
- Web 端通过 SSE + 轮询同步，不是 WebSocket 双工通信
- 小程序没有持续后台推送；对方修改后需要重新进入/下拉刷新
- 不包含支付、正式的多租户、短信/邮件通知
- 微信云开发环境、AppID 需要自行配置

## 我负责的部分

- 产品需求拆解、数据模型与状态机
- Web 前端（React）、Express API、JSON 存储
- 微信小程序页面、云函数与云数据库
- 账本、乐观锁、身份绑定、权限校验、测试
- 响应式 UI、PWA、部署文档与项目说明

## 备注

- 截图使用演示数据（小予/小愿），不包含真实用户数据
- 微信小程序原版与 Web/PWA 版共享同一套产品规则，但实现独立
- 本项目是个人作品，不是商业上线产品
