# 逐字签名 (Signature Composer)

在手机、平板或电脑上一次手写一个字。写完所需字数后，调节字间距与排版方式，预览合并结果并导出透明或白底 PNG，也可一键复制图片直接粘贴到文档中。

在线体验：<https://cearl.cc/signature-composer/>

## 功能亮点

- **自然笔锋**：根据书写速度与触控笔压感模拟真实签字笔粗细变化，可随时切换等宽模式与墨黑 / 蓝黑 / 朱红三种墨色。
- **米字格辅助与实时缩略条**：书写过程中右侧/上方实时呈现整串签名效果，点击即可进入预览。
- **灵活调整字序**：支持撤销/重做（`Ctrl/Cmd+Z`）、前移/后移字序、增删任意单字。
- **多场景导出**：支持调节字间距、横排/竖排、原比例/等高对齐、透明/白底 PNG 下载，以及浏览器一键复制图片。
- **笔迹留在本机**。书写、预览和 PNG 合成在独立的沙箱文档中完成，启用 `connect-src 'none'`。笔迹和图片只保存在内存，刷新页面后清空。

## 网站统计

官网的外层页面与 cearl.cc 共享访问统计偏好。允许后，Google Analytics 4 和百度统计记录页面访问以及开始书写、预览、点击下载和复制成功的次数。统计服务无法读取沙箱中的签名画布。点击下载仅表示发起下载，无法判断文件是否保存到磁盘。拒绝或撤回统计不影响签名功能。[隐私说明](https://cearl.cc/privacy/)

## 使用

1. 用手指、触控笔或鼠标在米字格里写第一个字。
2. 点「下一字」继续添加，或点字序栏调整位置、重写、删除。
3. 点「合并预览」调节字间距与方向，确认后点「下载 PNG」或「复制图片」。

## 本地运行

用浏览器打开 [index.html](./index.html) 即可使用。也可以在仓库根目录运行：

~~~sh
python3 -m http.server 8000 --bind 127.0.0.1
~~~

然后打开 [本地预览](http://127.0.0.1:8000/)。项目使用原生 HTML、CSS 和 JavaScript，无需安装依赖或构建。

## 发布到 GitHub Pages

1. 把仓库推送到 GitHub。
2. 打开仓库的 **Settings → Pages**。
3. 在 **Build and deployment** 下选择 **Deploy from a branch**，选中 **main** 和 **/(root)**，然后保存。

页面可部署在仓库子路径下。只有在 `https://cearl.cc` 的正式站点才会加载主站的统计入口。本地直接打开和开发服务器不加载统计。详细设置见 [GitHub Pages 发布源文档](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

## 许可证

[MIT](./LICENSE)
