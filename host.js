// 书写区是独立的沙箱文档，外层页面不读取画布或下载链接。
const editor = document.getElementById("workspace");
const events = new Set(["signature_start", "signature_preview", "signature_download", "signature_copy"]);
const local = location.protocol === "file:";

window.addEventListener("message", event => {
  if (event.source !== editor.contentWindow || event.origin !== "null") return;
  if (events.has(event.data)) {
    window.cearlMetrics?.track(event.data);
  } else if (Number.isInteger(event.data) && event.data > 0 && event.data < 100000) {
    editor.style.height = event.data + "px";
  }
});

function updateViewport() {
  const compact = matchMedia("(orientation: landscape) and (max-height: 560px) and (min-width: 480px)").matches;
  editor.contentWindow.postMessage({ compact, height: innerHeight }, "*");
}
editor.addEventListener("load", updateViewport);
window.addEventListener("resize", updateViewport);
// 本地双击打开时，浏览器不允许沙箱文档加载 file: 脚本。离线模式不接入任何统计。
if (local) editor.removeAttribute("sandbox");
editor.src = "./editor.html";

if (location.origin === "https://cearl.cc" && window === top) {
  const script = document.createElement("script");
  script.src = "/metrics/site.js";
  script.referrerPolicy = "no-referrer";
  document.head.append(script);
}
