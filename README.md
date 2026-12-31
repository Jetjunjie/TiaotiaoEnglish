# 🐱 Tiaotiao English · 跳跳英语

面向初中生的英语练习站。先背一组词，再把词放回句子里，最后听原句、跟读、看解析。**直接打开 `index.html` 就能练习**，不需要注册或配置 Azure。

**320 个重点词 · 16 个主题 · 240 句主题练习 + 10 句基础示例 · 5 种可选 Azure 音色**

[练习截图](#练习截图) · [本机运行](#本机运行) · [Azure 架构](#azure-架构) · [自定义题库](#自定义题库)

![首页：选择背单词、练句子、生词本、错题本或八年级上册主题](preview-home.png)

## 练习截图

### 1. 看中文，补全英文句子

以 **Unit 3 · Our digital lives** 为例：看到「这台笔记本电脑比我去年用的那台轻」，依次补出 `laptop`、`lighter` 和 `one`。可以先点任意空位，也可以点已填的词撤回。想加大难度，可切换到整句拼词或听音拼句。

![数字生活：三处空格、干扰词、提示、音色和跟读按钮](preview-challenge.png)

### 2. 答对后，读懂句子结构

蓝色是主语，橙色是谓语，绿色是宾语或表语。点单词可听读音，点「＋ 生词」可收藏。解析区独立滚动，底部「下一句」保持可见。音节、重音与自动词性标注供学习参考，可能存在多音词或语境误差。

![解析：This laptop 为主语，is 为系动词，lighter than… 为表语](preview-analysis.png)

### 3. 手机上背词，集中复习陌生词

<img src="preview-card.png" width="285" alt="手机词卡：encyclopedia 的发音、中文释义与双语例句">

每组 20 词。先尝试回忆，再查看释义和例句。选「不认识」会自动收藏；在生词本选择「已掌握」即可移出。句子按原句判分，答错后进入错题本，在错题本重做正确后移出。

## 课程内容

| 课程 | 主题 | 练习重点 |
| --- | --- | --- |
| 八上 U1–U2 | 百科探秘、数字的奥秘 | 不定代词、基数词和序数词 |
| 八上 U3–U4 | 数字生活、发明工坊 | 比较级、最高级、同级比较 |
| 八上 U5–U6 | 文化交流之旅、古人的智慧 | 现在完成时与一般过去时 |
| 八上 U7–U8 | 记忆的秘密、宠物与我们 | 条件句、unless、副词比较 |
| 初二拓展 | 智慧校园、深圳湾观鸟、城市画室、科创交流 | 每句三空，结合生活场景练习 |
| 初三拓展 | AI 与信息判断、校园创业市集、未来交通、数字影展 | 每句四空，练习从句和被动语态 |

每个主题含 15 句和 20 个重点词。八上部分参考上海教育出版社英语教材的单元目录设计，例句为原创练习，非官方教材或完整词表。**公开仓库不含家庭版 PDF、完整教材题库或个人学习记录。**

## 本机运行

### 方案 A：直接打开，无需 Azure

下载仓库并解压，打开 `index.html`。浏览器提供本机朗读，能否发声取决于系统语音支持。也可在项目目录执行 `python3 package.py`，生成独立的 `Tiaotiao-English.html` 和源码包 `Tiaotiao-English.zip`。

### 方案 B：启用 Azure Speech

需要 Node.js 22、Azure CLI 和可用的 Azure Speech 资源。给本机登录身份授予目标 Speech 资源上的 `Cognitive Services Speech User` 角色。以下命令在仓库根目录执行，替换尖括号中的值，区域须与资源一致：

```bash
az login
export AZURE_SUBSCRIPTION_ID='<subscription-id>'
export SPEECH_GROUP='<resource-group>'
export SPEECH_ACCOUNT='<speech-resource-name>'
export SPEECH_REGION='<region>'
npm ci --ignore-scripts
npm start
```

打开 [本机语音版](http://127.0.0.1:8787/)，进入「练句子」→「试听」。默认晓晓多语言，也可选择晓双、晓悠、Ana 或 Maisie。跟读会返回英文识别结果和简体中文翻译，不做发音评分。Azure Speech 调用按资源计量。

## Azure 架构

下面是单台 Azure VM 的家庭部署方式。**DNS 只负责解析域名**，学习进度保存在浏览器里；虚拟机提供网页和语音接口，无需额外数据库。

```mermaid
flowchart TB
    Browser[电脑或手机浏览器] -->|查询域名| DNS[Azure DNS · A 记录]
    Browser --- Local[(localStorage · 进度和生词)]
    Browser -->|HTTPS 443| IP[静态公网 IP]
    subgraph Network[Azure VNet · 应用子网]
        IP --> NSG[NSG · Web 入站 80 / 443]
        subgraph VM[Ubuntu 24.04 ARM64 · Azure VM]
            NSG --> Caddy[Caddy · TLS 与家庭登录]
            Caddy -->|127.0.0.1:8787| Node[Node.js · systemd]
            Node --> Static[网页和公开题库]
            Node --> API[语音 API]
        end
    end
    API -->|系统分配的托管身份| Entra[Microsoft Entra ID]
    Entra -->|访问令牌| API
    API -->|文本合成 / 语音翻译| Speech[Azure AI Speech]
    Speech -->|WAV / 英文与中文| API
```

| 路径 | 输入 | 返回 |
| --- | --- | --- |
| `POST /api/speak` | 文本、音色、语速 | WAV 音频，服务端有短期进程内缓存 |
| `POST /api/translate` | 跟读录音，最长 18 秒 | 英文识别文本和中文翻译 |

### 在 VM 上部署

1. 为 Ubuntu VM 配置静态公网 IP，将域名的 A 记录指向该 IP。公网仅开放 Web 端口 80、443，**不要公开 8787**。示例使用 `Standard_B2pts_v2`，并非必需规格。
2. 启用 VM 系统分配的托管身份，在目标 Speech 资源范围授予它 `Cognitive Services Speech User`。应用不需要保存 Speech 密钥。
3. 在 VM 上安装 Node.js 22 和 Caddy，把代码放到 `/opt/tiaotiao`，执行 `npm ci --ignore-scripts`。用非特权用户和 systemd 运行 `node server.cjs`，工作目录设为该路径。
4. 为服务设置上面的四个环境变量，另加 `SITE_ORIGIN=https://english.example.org`，替换为实际域名，末尾不加 `/`。设置后使用托管身份；本机开发不设该变量，使用 Azure CLI 身份。
5. 通过 Caddy 启用 HTTPS 和访问认证。以下示例需替换域名及密码哈希，**不要把明文密码写入仓库**。将 `Host` 改写为回环地址以匹配 Node 服务，且不向应用转发家庭登录凭据。

```caddyfile
english.example.org {
    basic_auth {
        learner <password-hash>
    }
    reverse_proxy 127.0.0.1:8787 {
        header_up Host 127.0.0.1:8787
        header_up -Authorization
    }
}
```

部署后用未登录窗口确认网页需要认证，再登录测试「试听」和「开始跟读」。如果网页可用但语音失败，检查 `SITE_ORIGIN`、Speech 区域及托管身份角色。静态托管不会自动提供这两个 API。

## 自定义题库

- `units.txt`：主题、语法、重点词、双语例句及句子成分。保留现有分组顺序；当前生成器要求每组 15 句、20 个不重复的重点词。
- `lessons.js`：10 句基础示例。`import_pdf.py` 只适配特定格式的授权材料，不是通用 PDF 解析器。
- `build_course.py`：生成 `course.js`，包含主题句、词卡、题号映射、词性及美式参考音标。音标基于 CMUdict，许可文本保存在 `course.license` 中。
- `app.js`、`study.js`、`practice.js`：答题、背词复习、语音交互；`server.cjs` 和 `speech.cjs` 负责同源 API 与 Azure 调用。

只使用现成课程不需要 Python 依赖。修改词句后，用 Python 3.10+ 重新生成并打包：

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install 'spacy>=3.8,<3.9' cmudict
python -m spacy download en_core_web_sm
python build_course.py
python package.py
```

## 隐私与备份

学习进度不会自动跨设备同步。换浏览器、换站点或清除数据前，请在设置中导出 JSON，之后在**相同题库版本**中导入。公开版与私人扩展版的基础题号可能不同，不要混用备份。

启用云语音后，朗读文本和用户确认提交的跟读音频会发送给 Azure Speech；应用不会将录音或识别文本写入磁盘。使用私人材料时，请勿公开上传改写后的 `lessons.js`、`course.js`、打包文件或学习备份。
