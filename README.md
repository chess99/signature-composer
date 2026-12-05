# 逐字签名

在手机、平板或电脑上一次手写一个字。写完所需字数后，预览合并结果并下载透明背景的 PNG 签名图片。

## 使用

1. 用手指、触控笔或鼠标在方格里写第一个字。
2. 点「下一字」继续添加。点右侧或下方的字序缩略图，可以回去撤销、重写或删除某个字。
3. 点「合并预览」检查字序和笔迹，确认后点「下载 PNG」。

字数由你决定，一个字也可以导出。合并时会裁去每个字周围的空白，保留笔迹比例，按书写顺序横向排列。

笔迹和 PNG 都在当前浏览器中处理。页面无需登录，不上传笔迹，也不在浏览器存储中保留笔迹。刷新或关闭页面前请下载需要留存的图片。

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
