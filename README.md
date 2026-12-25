# AirTrail 云迹

让每一次飞行都有迹可循。AirTrail 是一款航班追踪 App：记录行程、追踪航班状态与实时位置、沉淀飞行足迹与旅行护照，并管理护照/签证证件信息。

技术栈：Expo / React Native / TypeScript / expo-router，Android 与 iOS 同源。当前以 Android 小范围朋友测试为主，iOS 配置保留。

## 功能概要

- 行程列表与航班详情：状态、时间轴、航迹弧、登机牌、延误提示、本地提醒
- 实时位置：飞行中地图位置与轨迹（adsb.lol / OpenSky）
- 足迹：里程、机场、航司统计与深绿金线地图
- 旅行护照：年度/全部航行总结与飞行印章墙
- 证件：护照/签证本机管理，左滑编辑/删除
- 加密备份：自设密码导出备份文件，存入自己的云盘，换机恢复
- 分阶段自动刷新：远离起飞低频、飞行中高频，节省 API 额度

## API Key

航班状态数据来自 [aviationstack](https://aviationstack.com/)。App **不内置 Key**，每位用户首次打开时按引导免费注册并粘贴自己的 access_key（免费版每月 100 次查询）。Key 只保存在本机系统安全存储中。

没有 Key 也可以手动录入航班、使用足迹与证件功能，或在设置里切换演示数据。

## 数据与隐私

- 行程与设置保存在本机；护照/签证与 API Key 保存在系统安全存储（Android Keystore / iOS Keychain）。
- 没有账号系统，没有云同步服务器，开发者看不到你的数据。
- 航班查询会把航班号与日期发送给 aviationstack；实时位置查询会向 adsb.lol / OpenSky 发送航班标识；天气与机场资料分别来自 Open-Meteo 与 OurAirports。
- 加密备份文件由你的密码加密（scrypt + XChaCha20-Poly1305），默认含行程与设置，证件勾选后才包含，API Key 永不写入。密码丢失无法恢复。

朋友安装与使用说明见 [docs/FRIENDS.md](docs/FRIENDS.md)。

## 开发

```bash
npm install
npm run check   # typecheck + lint + 单元测试
npm start       # Expo 开发服务器
```

构建与热更新走 EAS：

```bash
npx eas-cli@latest build --profile preview --platform android   # 内部测试 APK
npx eas-cli@latest update --channel preview --environment preview --message "说明"
```

Android 包名与 iOS bundle id 均为 `com.sinkdes.airtrail`，版本 1.0.0，runtimeVersion 按 appVersion。

## 数据来源

航班状态与计划：aviationstack；实时位置：adsb.lol、OpenSky Network；机场资料：OurAirports；天气：Open-Meteo；地图底图：Esri。
