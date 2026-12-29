<div align="center">

<img src="android/pack_logo.png" width="116" height="116" alt="文和图标包" style="border-radius: 26px;" />

# 🐱 文和图标包 · diy-applogo

**专为 ColorOS 打造的本地相册 DIY 图标包工具**  
*选图、裁剪、打包、签名、换图标 —— 全程手机本地完成，无需电脑、无需 Root、零网络权限*

[![Latest Release](https://img.shields.io/github/v/release/shixun926-dotcom/diy-applogo?label=%E4%B8%8B%E8%BD%BD%E6%9C%80%E6%96%B0%E7%89%88&color=345DF5&style=for-the-badge)](https://github.com/shixun926-dotcom/diy-applogo/releases/latest)
[![Platform](https://img.shields.io/badge/ColorOS_16.0.1%2B-Android_13--16-18BA7D?style=for-the-badge)](#)
[![Capacity](https://img.shields.io/badge/%E5%9B%BE%E6%A0%87%E4%B8%8A%E9%99%90-128%20%E6%9E%9A-FF8A3D?style=for-the-badge)](#)
[![Privacy](https://img.shields.io/badge/%E9%9A%90%E7%A7%81%E4%BF%9D%E6%8A%A4-%E9%9B%B6%E7%BD%91%E7%BB%9C%E6%9D%83%E9%99%90-6C5CE7?style=for-the-badge)](#)

[📦 下载最新 APK](https://github.com/shixun926-dotcom/diy-applogo/releases/latest) · [📱 手机端 3 步上手](#-手机端-3-步上手) · [✨ 核心亮点](#-核心亮点) · [💻 电脑端「文和工坊」](#-电脑制作工具文和工坊) · [🛠️ 源码构建](#️-从源码构建与开发) · [❓ 常见问题](#-常见问题排查)

</div>

---

## ✨ 核心亮点

想把手机桌面应用换成自家猫猫、爱豆、二次元或极简配图，但又不想装第三方启动器、不想折腾电脑打包、也不想用满屏广告的换图标快捷方式？**文和图标包**就是为此而生的轻量工具：

| 特性 | 说明 |
| :--- | :--- |
| 📱 **纯手机端本地打包** | 不需要电脑服务、Root 或 USB 调试，点击按钮即可在手机本地编译组装并完成 V1 + V2 + V3 签名 |
| 🖼️ **最高支持 128 枚自定义图标** | 内置 1～128 档精简资源模板，按实际图标数精准打包；并针对 ColorOS 16 桌面缓存机制设计 `theme_iconpack` 128 槽位防缓存方案，增删图标覆盖更新后立刻全部可见 |
| ✂️ **丝滑交互式裁剪** | 支持单指拖动定位、双指捏合缩放、90° 旋转、圆角大小（0%–50%）与透明/多色背景实时调节 |
| 🎨 **真正替换原生桌面图标** | 完整适配 ColorOS 桌面**长按应用 → 编辑 → 换图标**与**整包应用**，直接替换原应用图标，不生成多余快捷方式 |
| 🔌 **主流桌面协议全兼容** | 完整声明 ADW / Nova / Apex / OnePlus / GO / Smart / Lawnchair 等标准 Intent 与 `appfilter.xml` / `drawable.xml` / `icon_pack` |
| 🔐 **零网络权限 · 隐私优先** | 使用系统照片选择器，仅读取你选中的单张图片；采用本机 Android Keystore 独立签名，不静默安装任何应用 |
| 💻 **附带电脑端「文和工坊」** | 零第三方 npm 依赖的本地 Web 编辑器，支持实时手机桌面预览、最高 200 枚图标以及 ADB 一键匹配手机启动入口 |

---

## 🔄 工作流程

```mermaid
flowchart LR
    A["📷 系统相册选图"] --> B["✂️ 拖动 / 缩放 / 圆角 / 旋转"]
    B --> C["🗂️ 保存至文和图库<br/>(最多 128 枚)"]
    C --> D["⚙️ 手机本地打包 + Keystore 签名"]
    D --> E["📦 安装「文和相册」"]
    E --> F["✨ ColorOS 桌面长按应用<br/>编辑 → 选图 → 保存"]
```

---

## 📱 手机端 3 步上手

> 适用环境：**Android 13 及以上**（目标 API 36），面向支持第三方图标包的 **ColorOS 16.0.1+** 及同源系统桌面。

### 第 1 步：下载并安装「文和图标包」
前往 **[Releases 页面](https://github.com/shixun926-dotcom/diy-applogo/releases/latest)** 下载最新 **文和图标包 APK**（仅约 2.2 MB），在手机上点击安装并打开。

### 第 2 步：选图裁剪并生成「文和相册」
1. 点击 **「＋ 从相册选择」**，挑选喜欢的图片。
2. 在裁剪框内**拖动定位、双指缩放**，或通过下方滑杆调整缩放比例、圆角和底色，点击 **「保存到图标库」**（最多支持 **128** 枚）。
   - 如果打算长按应用逐个手动选图，可不关联应用；
   - 如果希望一键整包替换，可点 **「关联应用（可选）」** 从本机桌面应用列表绑定对应软件。
3. 点击底部 **「生成并安装图标包」**，确认后按系统提示安装生成的 **「文和相册」**（首次需允许「文和图标包」安装未知应用，或点击 **「保存 APK」** 导出 `文和相册.apk` 后在文件管理中手动安装）。

### 第 3 步：在 ColorOS 桌面更换图标
回到系统桌面，**长按要修改的应用 → 点击「编辑」→ 点击当前图标 → 切换到「文和相册」→ 选中你制作的照片 → 保存**！

> 💡 **小贴士**：
> - 仅安装 **「文和图标包」** 后，桌面长按编辑页也已可直接识别到它（内置 8 枚常用示例图标）；安装 **「文和相册」** 后即可看到全部自制相册照片图标。
> - 后续增删或修改图标后，只需在同一台手机的 **文和图标包** 中重新生成并覆盖更新 **文和相册** 即可（`v1.2.2+` 新增图标会自动被 ColorOS 16 桌面完整识别）。

---

## 🤔 为什么会有「文和图标包」和「文和相册」两个应用？

- **文和图标包**（`app.iconforge.studio`）：负责相册选图、裁剪调色、管理「文和图库」（1～128 枚）以及在手机本地打包签名。
- **文和相册**（`app.wenhe.album`）：由「文和图标包」在手机本地动态生成并签名的纯静态图标包 APK，供 ColorOS 系统桌面读取你的成品图标。
- 如果桌面支持直接唤起外部图标选择器，选择 **「文和图标包」** 或在 **「文和相册」** 选择页点击 **「＋ 从相册选择新照片」**，裁剪后点 **「使用图标」** 即可直接返回结果。

---

## 💻 电脑制作工具（文和工坊）

除了手机独立版，仓库内还保留了零外部依赖的电脑端可视化图标包制作工具 **文和工坊**：

1. 确保电脑已安装 **Node.js 22.15+**、**JDK 17+** 与 **Android SDK（Platform 36 + Build Tools 35+）**。
2. 双击 **`start.cmd`**，或在命令行运行：
   ```bash
   npm start
   ```
3. 浏览器打开 `http://127.0.0.1:4176/`（默认仅监听本机回环地址）。
4. 拖拽或上传 PNG / JPG / WebP，实时查看桌面预览，调整缩放、圆角和底色，点击 **「生成 APK」** 即可在 `output/` 目录获得完整签名的图标包（单项目支持最多 200 枚图标，并支持通过 USB 调试 ADB 批量匹配手机应用启动入口）。

---

## 🛠️ 从源码构建与开发

### 目录结构

```text
diy-applogo/
├── mobile/
│   ├── app/                # 手机端原生 Android 界面、相册裁剪、手势与安装交互
│   ├── core/               # 手机端本地打包引擎（二进制 ResXMLTree 编码、APK 组装与签名）
│   ├── builtin/            # 主包内置 8 枚 432×432 示例图标
│   ├── test/               # 手机端打包逻辑验证测试（1 / 3 / 12 / 128 枚图标）
│   ├── vendor/             # AOSP apksig 8.13.1 及 Apache-2.0 许可声明
│   ├── AndroidManifest.xml # 主包完整图标包与选择器清单
│   ├── styles.xml          # 浅色状态栏/导航栏主题配置
│   └── build.mjs           # 编译 1～128 档资源模板、注入猫猫图标并构建主 APK
├── android/
│   ├── PackActivity.java   # 生成图标包内置的离线预览与外部选图页面
│   └── pack_logo.png       # 432×432 猫猫应用图标
├── lib/                    # 工具链探测、ADB 启动入口读取与电脑端 APK 构建
├── web/                    # 电脑端「文和工坊」前端界面与预设
├── examples/               # 示例项目文件（文和示例）
├── test/                   # 数据校验、ADB 解析与真实 APK 构建单测
└── server.mjs              # 电脑端本地 HTTP 服务
```

### 构建与校验命令

```bash
# 构建手机独立版 APK（输出 output/文和图标包.apk）
npm run mobile

# 构建手机端并同时验证 1 / 3 / 12 / 128 枚图标打包、对齐、映射与签名
node mobile/build.mjs --test

# 运行电脑端构建、组件映射规范化与签名复用测试
npm test
```

### 技术细节亮点
- **轻量化 128 档模板设计**：构建期通过 AAPT2 编译 `1.bin`～`128.bin`，模板内应用图标仅放 68 字节占位图，打包「文和相册」时由 `PackWriter` 从单份 `assets/logo.bin` 动态注入 `432×432` 应用图标，并将相册图标输出为标准 `192×192`（`drawable-xxhdpi`）规格，兼顾清晰度与内存开销，主 APK 体积控制在 **2.2 MB** 左右。
- **ColorOS 16 防缓存与防截断架构**：`array/theme_iconpack` 预声明 `icon_000`～`icon_127` 共 128 个零填充槽位，绕过 ColorOS 16 桌面仅首次缓存图标列表、更新后不刷新数量的限制，同时确保字母排序与图库顺序一致；图片导入采用本地临时文件落地解码、拒绝半截图像并输出纯净软件 `ARGB_8888`（剥离 HDR Gainmap），彻底避免部分图片下半截缺失或空白。
- **零外部依赖二进制 XML 编码**：`FilterXml.java` 在手机端直接输出符合 Android `libandroidfw` 规范的 `ResXMLTree`（含 `RES_XML_RESOURCE_MAP` 块与 UTF-16 字符串池），确保 `res/xml/appfilter.xml` 与 `assets/appfilter.xml` 双轨同步，并自动递增 `versionCode` / `versionName`。
- **标准对齐与多版本签名**：`resources.arsc` 与所有 `.png` 均以 `STORED` 未压缩方式写入并保持 4 字节对齐，使用 `apksig` + 本机 Android Keystore RSA-2048 密钥完成 V1 + V2 + V3 签名并执行 `ApkVerifier` 与 PNG 完整性自检。

---

## ❓ 常见问题排查

<details>
<summary><b>1. 安装后长按应用没有看到图标包，或刚更新的图标没刷新怎么办？</b></summary>

- 请确认系统桌面支持第三方图标包，且未启用锁定图标的主题。
- `v1.2.2` 已通过 `theme_iconpack` 128 槽位设计与独立包名 `app.wenhe.album` 绕过 ColorOS 16 桌面图标数量缓存限制；如果你是从 `v1.2.0` 或更早版本升级，建议先在 **设置 → 应用管理** 中卸载旧版「文和相册」（包名 `app.iconforge.album`），再用新版「文和图标包」重新生成安装一次。
- 如个别机型仍偶发缩略图未及时刷新，可在 **设置 → 应用管理 → 系统桌面 → 存储占用** 中点击 **清除缓存**（注意**不要**点清除数据，以免重置桌面布局）。

</details>

<details>
<summary><b>2. 为什么部分系统应用或应用分身无法更换图标？</b></summary>

- 不同版本 ColorOS 的部分系统核心应用、动态日历/时钟及应用分身受桌面策略接管，可能不开放单独编辑或自动套用第三方图标。
- 如果通过整包应用时某个第三方 App 未自动匹配，可编辑该图标并重新关联本机实际的桌面启动 Activity，或直接通过长按该应用手动选图。

</details>

<details>
<summary><b>3. 卸载「文和图标包」或清除数据会有什么影响？</b></summary>

- 手机首次生成「文和相册」时会在本机 **Android Keystore** 中创建专属签名密钥。
- 卸载「文和图标包」或清除其应用数据会移除「文和图库」和本机签名密钥；重装后生成的新包将无法直接覆盖旧签名的「文和相册」（需先从桌面恢复默认图标并卸载旧「文和相册」）。
- 删除图库里的图标**不会**删除系统相册中的原照片。
- 使用电脑端「文和工坊」时，请私下妥善备份 `.local/signing/` 目录，**切勿将其上传至公开仓库**。

</details>

<details>
<summary><b>4. 隐私与权限说明</b></summary>

- 「文和图标包」无网络权限、无全相册存储读取权限、无查询全部后台应用权限；仅声明 `REQUEST_INSTALL_PACKAGES` 用于你主动点击安装生成的「文和相册」，以及 `<queries>` 用于可选的桌面应用关联列表。
- 生成的「文和相册」仅包含裁剪后的 `192×192` 图标 PNG、图标名称与映射信息，不含原始相册照片。由于系统桌面及其他应用可读取已安装图标包的资源，请勿选用私密照片。

</details>

---

## 📄 开源许可与参考致谢

- 手机端内置 Android Open Source Project 的 [apksig 8.13.1](mobile/vendor/NOTICE.txt)（Apache License 2.0）。
- 图标包发现机制与映射格式参考 [ADW Icon Pack 规范](https://github.com/LawnchairLauncher/docs/blob/main/developers/concepts/icon-packs.md) 与 Android 官方 [zipalign](https://developer.android.com/tools/zipalign) / [apksigner](https://developer.android.com/tools/apksigner) 文档。
- 欢迎 Star ⭐ 与反馈 ColorOS 各机型适配体验！
