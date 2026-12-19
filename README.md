# Tiaotiao English

点词拼句、选词填空、听音练习与 Azure 语音跟读。直接打开 `index.html` 即可使用 10 句原创示例。完整教材不随仓库分发。若持有授权的同版 PDF，安装 PyMuPDF 后用 `python3 import_pdf.py "教材.pdf"` 替换本机 `lessons.js`，注意勿提交替换后的教材。

## Azure 语音版

安装 Node.js 22+ 和 Azure CLI，使用有 Speech 权限的账户执行 `az login`，然后在源码目录执行：

```sh
export AZURE_SUBSCRIPTION_ID="你的订阅 ID"
export SPEECH_GROUP="你的资源组"
export SPEECH_ACCOUNT="你的 Speech 资源名"
export SPEECH_REGION="eastus"
npm ci --ignore-scripts
npm start
```

使用美国东部的 Speech 资源，访问 http://127.0.0.1:8787/ 。只供本机使用，不要直接转发到公网。macOS 也可以在配置上述变量后运行 `zsh 启动英语练习.command`。

默认晓晓多语言，可切换晓双、晓悠、Ana、Maisie。词卡、原句和试听文本通过本机服务发送给 Azure Speech 合成，按订阅计量。点击跟读并确认后采集最长 18 秒的英语语音，手动结束或到时发送到 Azure Speech，显示英文识别结果和简体中文翻译；录音过程中点取消则不发送。本站不落盘保存录音或识别文本。Azure 不可用时朗读会提示并尝试使用系统语音。语音翻译不替换教材译文，不做发音评分。

## 单文件版（无 Azure）

电脑上用浏览器打开 index.html 即可，也可运行 `python3 package.py` 在上级目录生成独立的 Tiaotiao-English.html 和源码包。无需安装前端依赖。重新从同版 PDF 提取题库时才需要 PyMuPDF：`python3 import_pdf.py "原文件路径.pdf"`。

家庭自托管：把 Tiaotiao-English.html 改名为 index.html，放到私有静态站点根目录，或上传本目录中的 HTML、JS、CSS、SVG 文件。如已导入完整教材，请仅在授权范围内使用。若只在电脑预览，可在此目录运行 `python3 -m http.server 8080 --bind 127.0.0.1`，访问 `http://127.0.0.1:8080`。

练习按原句判分，不含自由翻译评分。先看中文点词拼句，再听原句跟读。每关最多 10 句，首次完成每句得 10 XP。答错后原地订正，隔天从错题本重新答对才移出。浏览器朗读依赖设备英语语音，部分语音可能需要联网。学习记录不通过本站上传；换设备、换网址、移动文件或清除浏览器数据前请先在设置中导出进度。
