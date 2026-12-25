# AirTrail 云迹 — 交接说明

仿 Flighty 的航班追踪手机 App（Expo SDK 58.1.5 / React Native 0.88 / expo-router）。

打包内容是源码与配置，不含 `node_modules`、`android`、`.expo`。解压后先执行 `npm ci`。

## 已完成

- 功能：行程聚合、航班状态卡片与时间轴、飞行轨迹地图、机场与飞机信息、设置页（数据源切换、提醒、导入导出）。
- aviationstack Key 已加密内置：`src/config/aviationstackKey.ts` 是 AES-256-GCM 密文，首次启动用 expo-crypto 解密并转入 SecureStore。更换 Key 用 `node scripts/seal-key.mjs`。
- 验证：typecheck、lint 通过；Android/iOS 打包通过；用真实 Key 在 Web 预览里验证了查询、添加、详情。
- **手机安装**：Release APK 已构建并装到手机 `3B164D00MX600000`（arm64-v8a，debug 签名，包名 `com.anonymous.airtrail`）。
- **手机端验证**（真机，全部通过）：
  - 启动：首页、四个标签页正常。
  - 内置 Key 原生解密：设置页显示「已配置（末四位 b84e）」。
  - 真实航班查询：添加页搜 CA116（今天），返回 aviationstack 实时结果并成功加入行程。
  - 实时位置：CA116 详情页显示高度/速度/航向/剩余里程，位置来源 adsb.lol，地图（Leaflet + Esri）正常。
  - 本地通知：授权 POST_NOTIFICATIONS 后，AlarmManager 里出现 `expo.modules.notifications.NOTIFICATION_EVENT` 闹钟（起飞前 120 分钟）。
  - 验证结束后已卸载重装，手机上是干净的首次启动状态。

## 未完成

1. **正式发布准备**：包名仍是自动生成的 `com.anonymous.airtrail`，Release 仍用 debug 签名，不能上架。当前决定是保持现状，只自用；真要上架时再改包名并接入正式 keystore（或改用 EAS Build）。

## 继续构建

环境都在临时目录，可重新下载：

- Node：`%TEMP%\node-portable-v26.15.1\node-v26.15.1-win-x64`
- JDK 17：`%TEMP%\jdk-17\jdk-17.0.21.1+2`（必须是 17，21 不行）
- Android SDK：`%LOCALAPPDATA%\Android\Sdk`；手机序列号 `3B164D00MX600000`
- CMake 3.31.6（`sdkmanager "cmake;3.31.6"`），**必须**，原因见下。

命令（在 `C:\Users\11874\at` 执行，依赖和版本已同步）：

```powershell
$env:JAVA_HOME = "$env:TEMP\jdk-17\jdk-17.0.21.1+2"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:GRADLE_OPTS = "-Dorg.gradle.internal.http.connectionTimeout=120000 -Dorg.gradle.internal.http.socketTimeout=120000"
npx expo run:android --variant release --no-bundler --device 3B164D00MX600000
```

- 只装到这台手机时用单架构更快：`.\gradlew.bat app:assembleRelease -PreactNativeArchitectures=arm64-v8a`，产物在 `android\app\build\outputs\apk\release\app-release.apk`，再 `adb install`。
- Gradle 9.4.1 发行包已手动放进 `~\.gradle\wrapper\dists\gradle-9.4.1-bin\arn2x92ynaizyzdaamcbpbhtj\`，因为 wrapper 默认 10 秒超时会下载失败。
- 完整构建约 1 小时（四个 CPU 架构）。

### Windows 长路径（已解决，重建机器时要重做）

原生构建会报 `ninja: error: Stat(...): Filename longer than 260 characters`，因为目标文件路径固定部分就超过 260 字符，换短目录、subst 盘符都压不下来。两步都要做：

1. 打开系统长路径（管理员）：`New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force`。实测不用重启就生效。
2. 用新版 CMake：`%USERPROFILE%\.gradle\gradle.properties` 里写 `android.cmakeVersion=3.31.6`（SDK 57+ 会读这个属性）。SDK 自带的 CMake 3.22.1 内含 ninja 1.10.2，不支持长路径；3.31.6 带 ninja 1.12.1。

改完要删掉 `android\app\.cxx` 再构建，否则会沿用旧的 CMake 配置。

## 注意事项

- 不要在长路径下构建：`Documents\Trae-CN\temp_20261224_02\airtrail` 会触发路径超限。
- 装 APK 时手机要处于解锁状态：锁屏时 `adb install` 报 `Failure [-99]`，解锁后正常。
- aviationstack 免费版每月 100 次请求，App 里每次搜索、刷新都计 1 次；本轮验证共用了约 8 次（服务器侧计数，手机端本地计数在重装后归零）。
- OpenSky 在浏览器里有 CORS 限制，实时位置只在原生端可用。

### 验证时发现的已知问题（未修）

- 详情页「位置来源」只区分 opensky / adsb.lol / 演示，aviationstack 自带的实时位置会被显示成「演示」。
- 切到「演示数据」后，真实行程的快照会被演示航班覆盖；切回「真实 API」时这些快照被清空，而没有快照的行程在详情页只有「重新查询」、没有删除入口。
- 设置页的本月额度只在刷新行程后更新，搜索航班不会立即反映。
