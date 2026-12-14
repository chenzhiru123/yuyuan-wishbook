# 予愿 · 微信小程序

原生微信小程序 + 微信云开发版本。

- 打开方式：微信开发者工具导入本文件夹
- 部署步骤：看 [部署说明.md](部署说明.md)
- 云函数：cloudfunctions/wishbook
- 云开发环境：your-cloud-env-id
- AppID：your-appid

## 结构

    wxapp/
      miniprogram/             小程序客户端
        pages/
          home/                今日的约定
          wallet/              许愿存折
          wishes/              愿望信箱
          memories/            时光信箱
          mine/                我的小屋 / 设置
          onboard/             首次身份绑定
          tasks/               约定管理
          task-edit/           新增 / 修改约定
          wish-edit/           用许愿卡写愿望
        utils/                 云函数调用、日期格式化、状态加工
        assets/                Tab 图标
      cloudfunctions/
        wishbook/              所有业务云函数
          lib/core.js          状态机、奖励、许愿、统计
      tests/
        core.test.cjs          云函数业务测试

## 技术说明

- 身份绑定：云函数通过 cloud.getWXContext().OPENID 识别微信，不需要密码
- 数据：云数据库集合 wishbook 的单文档状态；乐观锁版本控制
- 客户端不直接读数据库，所有 API 都经云函数校验
- 页面样式使用 WXML/WXSS，已通过 wcc/wcsc 编译检查
