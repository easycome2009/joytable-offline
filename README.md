# 欢乐小牌桌

一台 Android 平板就能玩斗地主、麻将和中国象棋。无需注册，断网也能和电脑对局。支持横竖屏切换，角色报牌、背景音乐和音效可在游戏里调节。

**[下载 Android 安装包 · v1.9.5（约 77 MB）](https://github.com/easycome2009/joytable-offline/releases/download/v1.9.5/JoyTable-v1.9.5.apk)**　｜　[查看所有版本](https://github.com/easycome2009/joytable-offline/releases)

适用于 Android 7.0 及以上的 64 位设备（arm64-v8a、x86_64）。下载后打开 APK，按系统提示安装。此版本使用 Android 调试签名，同签名旧版可直接覆盖。遇到签名冲突请先保留旧版，卸载会清除本机积分和战绩。

## 游戏实景

Android 模拟器运行截图 · 1920 × 1200 · 点击图片放大

| **游戏大厅** · 选择玩法 | **斗地主** · 对 A 接对 K |
| :---: | :---: |
| [![游戏大厅中的斗地主、麻将和松间象棋入口](docs/screenshots/v1.9.5/lobby.jpg)](https://raw.githubusercontent.com/easycome2009/joytable-offline/abecdf15dc9caa8b0a98ab950e24c4777d9395ef/docs/screenshots/v1.9.5/lobby.jpg) | [![地主打出一对 K，提示选中一对 A](docs/screenshots/v1.9.5/doudizhu.jpg)](https://raw.githubusercontent.com/easycome2009/joytable-offline/abecdf15dc9caa8b0a98ab950e24c4777d9395ef/docs/screenshots/v1.9.5/doudizhu.jpg) |
| **经典麻将** · 四家弃牌与选牌提示 | **松间象棋** · 人机对弈与棋谱 |
| [![基础麻将牌桌，四家弃牌分区显示，提示选中九条](docs/screenshots/v1.9.5/mahjong.jpg)](https://raw.githubusercontent.com/easycome2009/joytable-offline/abecdf15dc9caa8b0a98ab950e24c4777d9395ef/docs/screenshots/v1.9.5/mahjong.jpg) | [![松间象棋对弈，右侧显示难度与最近三步走棋记录](docs/screenshots/v1.9.5/xiangqi.jpg)](https://raw.githubusercontent.com/easycome2009/joytable-offline/abecdf15dc9caa8b0a98ab950e24c4777d9395ef/docs/screenshots/v1.9.5/xiangqi.jpg) |

## 选一局开玩

| 游戏 | 玩法 |
| --- | --- |
| **斗地主** | 三人叫分，五档难度。电脑会根据余牌配合队友。点「提示」再点「换一手」比较出法，没有能压的牌时自动跳过。 |
| **基础麻将** | 136 张万筒条和字牌，可吃、碰、杠、胡，支持七对。点一次选牌，再点同一张打出，点另一张换选。 |
| **四川麻将** | 可选血战到底或血流成河，支持换三张和定缺。血战胡牌后离场，血流胡牌后锁定听口，还能继续胡。 |
| **松间象棋** | 三档人机难度，支持悔棋和提示。内置 50 局《适情雅趣》残局，可跟着演示逐步学习解法。 |

麻将里点「提示」选牌，再点「换一张」比较其他出法。「算牌」会显示听口和未见张数，未见牌也可能在对手手里。血流成河用红框标出对手已胡过的牌。

大厅点「战绩」可查看各游戏积分、胜率、最高连胜和最近 50 局明细。数据只保存在本机，中途退出的对局不计分。

## 从源码构建

准备 JDK 21、Android SDK 35、NDK 28.2.13676358 和 CMake 3.22.1。设置 `ANDROID_HOME` 或在 `local.properties` 中填写 `sdk.dir`，然后在 Windows 项目根目录运行以下命令。

```powershell
.\gradlew.bat assembleDebug
```

生成的 `app/build/outputs/apk/debug/app-debug.apk` 使用本机构建环境的调试签名。首次构建需要下载依赖。要运行玩法和策略回归测试，请安装 Node.js 后执行以下命令。

```powershell
foreach ($test in Get-ChildItem tests/*.test.js) {
    node $test.FullName
    if ($LASTEXITCODE -ne 0) { throw $test.Name }
}
```

[历史版本与开发记录](HISTORY.md)

## 开源许可

本项目的原创代码采用 [MIT 许可证](LICENSE)。允许商用、修改和闭源分发，复制或分发软件的全部或实质部分时须保留版权声明和许可声明。

第三方代码、模型、数据及素材沿用各自的许可。上述 MIT 授权仅适用于原创代码，不涵盖美术、音乐、配音等非代码资源。

- 斗地主引擎和模型见 [doudizhu_ai 许可](app/src/main/assets/LICENSE-doudizhu_ai.txt)。
- 象棋残局数据见 [xiangqi-tools 许可](app/src/main/assets/LICENSE-xiangqi-tools.txt)。
- 背景音乐、音效和配音见 [音频来源说明](app/src/main/assets/audio/SOURCES.txt)。
