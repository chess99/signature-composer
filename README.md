# 逐字签名 (Signature Composer)

在手机、平板或电脑上一次手写一个字。写完所需字数后，调节字间距与排版方式，预览合并结果并导出透明或白底 PNG，也可一键复制图片直接粘贴到文档中。

在线体验：<https://cearl.cc/signature-composer/>

## 功能亮点

- **自然笔锋**：根据书写速度与触控笔压感模拟真实签字笔粗细变化，可随时切换等宽模式与墨黑 / 蓝黑 / 朱红三种墨色。
- **米字格辅助与实时缩略条**：书写过程中右侧/上方实时呈现整串签名效果，点击即可进入预览。
- **灵活调整字序**：支持撤销/重做（`Ctrl/Cmd+Z`）、前移/后移字序、增删任意单字。
- **多场景导出**：支持调节字间距、横排/竖排、原比例/等高对齐、透明/白底 PNG 下载，以及浏览器一键复制图片。
- **零上传纯本地**：启用严格的 `Content-Security-Policy: connect-src 'none'`，无需登录、不上传笔迹、不缓存数据，断网可用。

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

页面使用相对路径，可部署在仓库子路径下。详细设置见 [GitHub Pages 发布源文档](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

## 许可证

[MIT](./LICENSE)
