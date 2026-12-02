# 页面批注器（dsh-page-annotator）

DSH 客户端插件。在会话右侧栏打开一个「页面批注」标签页，读取**工作区里的任意 HTML 文件**并渲染；在页面上选中一段文字即可写批注；点「发送到当前对话」时，整组批注合并成一条消息发回当前会话，Agent 据此改稿。

## 安装

1. 拿到本目录（或解压发布包）。
2. 打开 DSH → **插件（Plugins）** 页 → **添加插件 / Add plugin** → 选择本目录。
3. 重启 DSH（客户端插件需要重新加载），会话右侧栏出现「页面批注」标签页。

也可以让 Agent 安装：`plugin_manager` `action: install_bundle`，`target` 填本目录的绝对路径。

## 使用

1. 打开有会话的页面，右侧栏切到「页面批注」。
2. 在顶部输入框填写**工作区内**的 HTML 绝对路径，例如：
   `/root/work/article.html`
   （路径会记在这个浏览器里，下次打开自动填入。）
3. 点「读取」。页面会在无脚本沙箱里渲染。
4. 在页面里选中一段文字，选区旁会弹出批注框；写下要求，点「添加」。
5. 重复添加；点「发送到当前对话」，整组批注作为一条消息发回本会话。
6. 页面改动后，点右上角「重新读取」。

## 消息格式

发送内容以文件路径开头，随后逐条列出：

```
页面批注（共 N 条），针对文件：/root/work/article.html

1. 原文片段：……
批注：……
```

## 边界与限制

- 只读 HTML；页面里的 JavaScript 不会执行（`sandbox="allow-same-origin"`，无 `allow-scripts`）。
- 批注不写回原文件，也不进任何持久化存储；只存在于本次会话的页面状态里，刷新或切换会话可能丢失。
- 只会发送到**当前会话**，不调用工具、不启动后台任务。
- 路径必须在该会话工作区之内且是 UTF-8 文本 HTML；大文件可能读取失败。
- 卸载：插件页移除 `dsh-page-annotator`，右侧栏其他标签不受影响。

## 文件结构

```
package.json        # name、version、dsh.bundle / dsh.client 清单
cordis.patch.yml    # 插入一行 page-annotator 插件
index.js            # 主机端占位（本功能全在浏览器端）
client.js           # 浏览器端：读取文件、渲染 iframe、选区测量、批注列表、发送
locale/{zh,en}.json # 插件页显示名与描述
icon.svg            # 插件图标
```

## 许可

MIT。
