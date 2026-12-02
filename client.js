/**
 * Browser half of the page annotator.
 *
 * One `sidebar.right.pane.tab` page type: it reads a single workspace HTML file
 * through the existing `workspaceFiles` Remote, draws it in a script-free
 * same-origin iframe, lets the reader select a passage and attach a remark, and
 * sends the accumulated remarks as one message into the current conversation
 * through that session's `conversation` service. Remarks stay in this page's
 * session store and are never written back to the file.
 */
window.__ModuleLoader__.load({
  id: 'dsh-page-annotator',
  factory(require) {
    const React = require('react')
    const { defineStore } = require('@deepseek-ai/dsh-client-store')

    const h = React.createElement

    /** This package's reserved name, which is also this bundle's factory id. */
    const PKG = 'dsh-page-annotator'
    /** This plugin's copy namespace. */
    const NS = 'pageAnnotator'
    /** The tab type's kind; this plugin owns it. */
    const TAB_KIND = 'page-annotator'
    /** The tab type's registration identity, also the key of its body and title slots. */
    const TAB_ID = PKG + '/annotator'
    /** Browser-storage key for the last opened page path. */
    const PATH_KEY = 'dsh.page-annotator.path.v1'

    /** The last opened page path kept in this browser, if any. */
    function storedPath() {
      try { return globalThis.localStorage?.getItem(PATH_KEY) ?? '' } catch { return '' }
    }

    /** Remember the last opened page path in this browser. */
    function rememberPath(path) {
      try { globalThis.localStorage?.setItem(PATH_KEY, path) } catch {}
    }

    /** The file name of one workspace path. */
    function fileName(path) {
      const trimmed = path.replace(/[\\/]+$/, '')
      const index = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
      return index < 0 ? trimmed : trimmed.slice(index + 1)
    }

    const zh = {
      'tab.title': '页面批注',
      'frame.title': '页面正文',
      'path.label': '页面路径',
      'path.placeholder': '工作区里的 HTML 路径，例如 /root/社媒/公众号/bf_agent_wechat.html',
      'path.load': '读取',
      'path.none': '未选择页面',
      'status.empty': '还没有打开页面。',
      'status.emptyDetail': '在上面输入工作区里的 HTML 路径，然后点「读取」。',
      'head.reload': '重新读取',
      'status.loading': '正在读取页面……',
      'status.failed': '无法读取页面文件。',
      'status.detail': '请确认工作区中仍存在该文件，然后重新读取。',
      'status.retry': '重新读取',
      'notes.title': '批注',
      'notes.empty': '在页面里选中一段文字，即可添加批注。',
      'notes.sendIdle': '发送到当前对话',
      'notes.send': '发送到当前对话（{count} 条）',
      'notes.sending': '正在发送……',
      'notes.sendFailed': '发送失败，批注已保留，请重试。',
      'popover.placeholder': '写下这条批注的要求',
      'popover.aria': '批注内容',
      'popover.cancel': '取消',
      'popover.add': '添加',
      'message.header': '页面批注（共 {count} 条），针对文件：{path}',
      'message.item': '{index}. 原文片段：{quote}',
      'message.comment': '批注：{comment}',
    }

    const en = {
      'tab.title': 'Page annotator',
      'frame.title': 'Page content',
      'path.label': 'Page path',
      'path.placeholder': 'An HTML path inside the workspace, e.g. /root/work/article.html',
      'path.load': 'Read',
      'path.none': 'No page selected',
      'status.empty': 'No page is open yet.',
      'status.emptyDetail': 'Enter an HTML path from the workspace above, then click Read.',
      'head.reload': 'Read again',
      'status.loading': 'Reading the page…',
      'status.failed': 'The page file could not be read.',
      'status.detail': 'Check that the file is still in the workspace, then read it again.',
      'status.retry': 'Read again',
      'notes.title': 'Annotations',
      'notes.empty': 'Select a passage in the page to add an annotation.',
      'notes.sendIdle': 'Send to the conversation',
      'notes.send': 'Send to the conversation ({count})',
      'notes.sending': 'Sending…',
      'notes.sendFailed': 'The message was not sent. Your annotations are kept.',
      'popover.placeholder': 'What should change here?',
      'popover.aria': 'Annotation',
      'popover.cancel': 'Cancel',
      'popover.add': 'Add',
      'message.header': 'Page annotations ({count}) for the file: {path}',
      'message.item': '{index}. Original passage: {quote}',
      'message.comment': 'Annotation: {comment}',
    }

    const CSS = `
.pa-root { display: flex; flex-direction: column; height: 100%; min-height: 0; color: var(--dsw-alias-label-primary); }
.pa-head { display: flex; flex: none; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid var(--dsw-alias-border-l2); }
.pa-head-text { display: flex; flex: 1 1 auto; flex-direction: column; gap: 2px; min-width: 0; }
.pa-bar { display: flex; flex: none; gap: 6px; padding: 8px 10px; border-bottom: 1px solid var(--dsw-alias-border-l2); }
.pa-input { flex: 1 1 auto; min-width: 0; height: 26px; padding: 0 8px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-family: var(--ds-font-family-code); font-size: 11px; outline: none; }
.pa-input:focus { border-color: var(--dsw-alias-brand-primary); }
.pa-load { flex: none; }
.pa-file { overflow: hidden; font-size: 12px; line-height: 18px; white-space: nowrap; text-overflow: ellipsis; }
.pa-path { overflow: hidden; font-family: var(--ds-font-family-code); font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); white-space: nowrap; text-overflow: ellipsis; }
.pa-icon { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.pa-icon:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.pa-preview { position: relative; flex: 1 1 auto; min-height: 120px; overflow: hidden; background: var(--dsw-alias-bg-layer-1); }
.pa-frame { display: block; width: 100%; height: 100%; border: 0; background: #ffffff; }
.pa-status { position: absolute; inset: 0; display: flex; flex-direction: column; gap: 10px; align-items: center; justify-content: center; padding: 16px; text-align: center; background: var(--dsw-alias-bg-base); }
.pa-status-text { font-size: 12px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
.pa-status-detail { font-size: 11px; line-height: 17px; color: var(--dsw-alias-label-tertiary); }
.pa-notes { display: flex; flex: none; flex-direction: column; max-height: 45%; min-height: 0; border-top: 1px solid var(--dsw-alias-border-l2); }
.pa-notes-head { display: flex; flex: none; align-items: center; justify-content: space-between; padding: 8px 10px 4px; font-size: 12px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
.pa-list { display: flex; flex: 1 1 auto; flex-direction: column; gap: 8px; min-height: 0; overflow: auto; padding: 0 10px 8px; }
.pa-empty { margin: 0; font-size: 12px; line-height: 20px; color: var(--dsw-alias-label-tertiary); }
.pa-item { padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-layer-1); }
.pa-quote { display: -webkit-box; overflow: hidden; margin: 0 0 4px; padding-left: 6px; border-left: 2px solid var(--dsw-alias-brand-primary); -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
.pa-comment { margin: 0; font-size: 12px; line-height: 19px; overflow-wrap: anywhere; white-space: pre-wrap; }
.pa-error { margin: 0; padding: 0 10px 6px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-error-primary); }
.pa-foot { flex: none; padding: 8px 10px 10px; }
.pa-send { width: 100%; height: 30px; border: 0; border-radius: var(--dsw-radius-md); background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); font: inherit; font-size: 12px; cursor: pointer; }
.pa-send:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
.pa-send:disabled { opacity: 0.5; cursor: default; }
.pa-pop { position: absolute; z-index: 9; display: flex; flex-direction: column; gap: 6px; box-sizing: border-box; padding: 8px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-layer-2); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18); }
.pa-pop-quote { display: -webkit-box; overflow: hidden; margin: 0; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); }
.pa-pop-input { box-sizing: border-box; width: 100%; min-height: 64px; max-height: 140px; padding: 6px 8px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; line-height: 18px; resize: vertical; outline: none; }
.pa-pop-input:focus { border-color: var(--dsw-alias-brand-primary); }
.pa-pop-actions { display: flex; gap: 6px; justify-content: flex-end; }
.pa-btn { height: 26px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; cursor: pointer; }
.pa-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.pa-btn-primary { border-color: transparent; background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }
.pa-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
.pa-btn:disabled { opacity: 0.5; cursor: default; }
.pa-title-icon { display: inline-flex; align-items: center; margin-right: 6px; color: var(--dsw-alias-label-secondary); }
`

    /** The file document with a remark line: the tab's chip glyph. */
    function NoteGlyph({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        h('rect', { x: 3.5, y: 2.5, width: 9, height: 11, rx: 2, stroke: 'currentColor' }),
        h('path', { d: 'M5.75 6h4.5M5.75 8.5h4.5M5.75 11h2.5', stroke: 'currentColor', strokeLinecap: 'round' }),
      )
    }

    /** Two arcs with arrowheads: read the page again. */
    function RefreshGlyph() {
      return h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M12.46 6.1A5 5 0 0 0 3.54 6.1', stroke: 'currentColor', strokeLinecap: 'round' }),
        h('path', { d: 'M12.46 2.7v3.4h-3.4', stroke: 'currentColor', strokeLinecap: 'round' }),
        h('path', { d: 'M3.54 9.9A5 5 0 0 0 12.46 9.9', stroke: 'currentColor', strokeLinecap: 'round' }),
        h('path', { d: 'M3.54 13.3v-3.4h3.4', stroke: 'currentColor', strokeLinecap: 'round' }),
      )
    }

    /** Keep a numeric value inside both ends of a range. */
    function clamp(value, min, max) {
      return Math.min(Math.max(value, min), max)
    }

    /**
     * One tab's bucket, created on first write.
     * @param state - the store draft or snapshot.
     * @param tabId - the tab being drawn.
     */
    function bucket(state, tabId) {
      let entry = state.byTab[tabId]
      if (entry === undefined) {
        entry = { status: 'idle', path: storedPath(), html: undefined, failure: undefined, annotations: [], seq: 0, sendState: 'idle' }
        state.byTab[tabId] = entry
      }
      return entry
    }

    /** What a tab looks like before it has read anything. */
    const EMPTY = { status: 'idle', path: storedPath(), html: undefined, failure: undefined, annotations: [], seq: 0, sendState: 'idle' }

    /**
     * Declare this page's per-session state: the read content, its annotations,
     * and the last send attempt. Instances are the Slot registry's, one per
     * session; nothing is persisted, because remarks belong to this page only.
     */
    function createBodyStore() {
      return defineStore({
        init: () => ({ byTab: {} }),
        actions: {
          reading: (draft, tabId, path) => {
            const entry = bucket(draft, tabId)
            entry.status = 'loading'
            if (typeof path === 'string') entry.path = path
            entry.failure = undefined
            entry.sendState = 'idle'
          },
          read: (draft, tabId, html) => {
            const entry = bucket(draft, tabId)
            entry.status = 'ready'
            entry.html = html
            entry.failure = undefined
          },
          readFailed: (draft, tabId, failure) => {
            const entry = bucket(draft, tabId)
            entry.status = 'failed'
            entry.html = undefined
            entry.failure = failure
          },
          added: (draft, tabId, quote, comment) => {
            const entry = bucket(draft, tabId)
            entry.seq += 1
            entry.annotations = entry.annotations.concat([{ id: entry.seq, quote, comment }])
            entry.sendState = 'idle'
          },
          sending: (draft, tabId) => { bucket(draft, tabId).sendState = 'sending' },
          sent: (draft, tabId) => {
            const entry = bucket(draft, tabId)
            entry.sendState = 'idle'
            entry.annotations = []
          },
          sendFailed: (draft, tabId) => { bucket(draft, tabId).sendState = 'failed' },
          forget: (draft, tabId) => {
            draft.byTab = Object.fromEntries(Object.entries(draft.byTab).filter(([id]) => id !== tabId))
          },
        },
      })
    }

    /**
     * The selection's text and the on-screen box a composer should sit in, in
     * the preview container's coordinates.
     * @param doc - the preview's document.
     * @param frame - the preview's iframe.
     * @param wrap - the positioned preview container.
     */
    function measureSelection(doc, frame, wrap) {
      const selection = doc.getSelection()
      if (selection === null || selection.rangeCount === 0 || selection.isCollapsed) return undefined
      const quote = selection.toString().replace(/\s+/g, ' ').trim()
      if (quote === '') return undefined
      if (wrap === null || wrap === undefined) return undefined
      const rect = selection.getRangeAt(0).getBoundingClientRect()
      const frameRect = frame.getBoundingClientRect()
      const wrapRect = wrap.getBoundingClientRect()
      const width = Math.min(320, Math.max(180, Math.round(wrapRect.width - 16)))
      const left = clamp(frameRect.left - wrapRect.left + rect.left, 8, Math.max(8, wrapRect.width - width - 8))
      // The composer's height is estimated: place it under the passage, or above it when it would overflow.
      const ESTIMATED = 150
      const below = frameRect.top - wrapRect.top + rect.bottom + 6
      const above = frameRect.top - wrapRect.top + rect.top - ESTIMATED - 6
      const top = below + ESTIMATED <= wrapRect.height ? below : Math.max(8, above)
      return { quote, left, top, width }
    }

    /**
     * Compose the one message the group is sent as: the file it names, then each
     * annotation's original passage followed by the remark.
     * @param annotations - the accumulated annotations.
     * @param t - this plugin's translate.
     */
    function composeMessage(annotations, t, path) {
      const lines = [t('message.header', { count: annotations.length, path })]
      for (let index = 0; index < annotations.length; index += 1) {
        const item = annotations[index]
        lines.push('')
        lines.push(t('message.item', { index: index + 1, quote: item.quote }))
        lines.push(t('message.comment', { comment: item.comment }))
      }
      return lines.join('\n')
    }

    /** Add this plugin's stylesheet for the plugin's lifetime. */
    function injectStyles() {
      if (typeof document === 'undefined') return undefined
      const style = document.createElement('style')
      style.setAttribute('data-dsh-page-annotator', '')
      style.textContent = CSS
      document.head.appendChild(style)
      return () => { style.remove() }
    }

    /** The tab body: the page, its annotations, and the composer the reader fills in. */
    function AnnotatorBody(props) {
      const { t, useTabInfo, useStore, actions, readSource, sendToConversation } = props
      const { tab } = useTabInfo()
      const state = useStore(snapshot => snapshot.byTab[tab.id])
      const view = state ?? EMPTY
      const wrapRef = React.useRef(null)
      const frameRef = React.useRef(null)
      const detachRef = React.useRef(undefined)
      const loadedRef = React.useRef(state !== undefined && state.html !== undefined)
      const [composer, setComposer] = React.useState(undefined)
      const [draft, setDraft] = React.useState('')
      const [sandboxed, setSandboxed] = React.useState(true)
      const [pathDraft, setPathDraft] = React.useState(view.path ?? '')

      const request = React.useCallback((nextPath) => {
        const path = (typeof nextPath === 'string' ? nextPath : (view.path || pathDraft)).trim()
        if (path === '') {
          actions.readFailed(tab.id, 'empty-path')
          return
        }
        rememberPath(path)
        setPathDraft(path)
        let live = true
        actions.reading(tab.id, path)
        void readSource(tab.signal, path).then((result) => {
          if (!live) return
          if (result.ok) actions.read(tab.id, result.html)
          else actions.readFailed(tab.id, result.failure ?? 'unknown')
        }, (error) => {
          // A read cancelled by the tab's own end has no page left to report to.
          if (!live || (error && error.name === 'AbortError')) return
          actions.readFailed(tab.id, String((error && error.message) || error))
        })
        return () => { live = false }
      }, [actions, readSource, tab.id, tab.signal, view.path, pathDraft])

      React.useEffect(() => {
        const loaded = loadedRef.current
        loadedRef.current = true
        if (loaded) return undefined
        if ((view.path ?? '').trim() === '') return undefined
        return request(view.path)
      }, [])

      // End this tab's bucket when its record disappears.
      React.useEffect(() => {
        const forget = () => { actions.forget(tab.id) }
        if (tab.signal.aborted) {
          forget()
          return undefined
        }
        tab.signal.addEventListener('abort', forget)
        return () => { tab.signal.removeEventListener('abort', forget) }
      }, [actions, tab.id, tab.signal])

      // Watch the preview document for selections; the page inside is script-free,
      // so this frame's document is the only listener source.
      const attach = React.useCallback((frame, force) => {
        if (detachRef.current !== undefined) {
          if (!force) return
          detachRef.current()
        }
        const doc = frame.contentDocument
        if (doc === null) {
          // A host that refuses same-origin access still needs selectable content.
          setSandboxed(current => current ? false : current)
          return
        }
        const onSelection = () => {
          const measured = measureSelection(doc, frame, wrapRef.current)
          if (measured === undefined) {
            setComposer(undefined)
            setDraft('')
            return
          }
          setComposer(measured)
        }
        doc.addEventListener('mouseup', onSelection)
        doc.addEventListener('keyup', onSelection)
        detachRef.current = () => {
          doc.removeEventListener('mouseup', onSelection)
          doc.removeEventListener('keyup', onSelection)
          detachRef.current = undefined
        }
      }, [])

      React.useEffect(() => {
        const frame = frameRef.current
        if (frame !== null && frame.contentDocument !== null && frame.contentDocument.readyState === 'complete') attach(frame, false)
        return () => {
          if (detachRef.current !== undefined) detachRef.current()
        }
      }, [view.html, sandboxed, attach])

      const closeComposer = () => {
        setDraft('')
        setComposer(undefined)
      }

      const addAnnotation = () => {
        if (composer === undefined) return
        const comment = draft.trim()
        if (comment === '') return
        actions.added(tab.id, composer.quote, comment)
        setDraft('')
        setComposer(undefined)
        const frame = frameRef.current
        const doc = frame === null ? null : frame.contentDocument
        if (doc !== null) {
          const selection = doc.getSelection()
          if (selection !== null) selection.removeAllRanges()
        }
      }

      const send = () => {
        if (view.annotations.length === 0 || view.sendState === 'sending') return
        actions.sending(tab.id)
        const text = composeMessage(view.annotations, t, view.path)
        void Promise.resolve(sendToConversation(text)).then(() => {
          actions.sent(tab.id)
        }, (error) => {
          console.warn('page-annotator: could not send the annotations', error)
          actions.sendFailed(tab.id)
        })
      }

      const count = view.annotations.length
      const sending = view.sendState === 'sending'
      const sendLabel = sending
        ? t('notes.sending')
        : count === 0 ? t('notes.sendIdle') : t('notes.send', { count })

      return h('div', { className: 'pa-root' },
        h('div', { className: 'pa-head' },
          h('div', { className: 'pa-head-text' },
            h('span', { className: 'pa-file', title: view.path }, view.path === '' ? t('path.none') : fileName(view.path)),
            h('span', { className: 'pa-path', title: view.path }, view.path === '' ? t('path.none') : view.path),
          ),
          h('button', {
            type: 'button', className: 'pa-icon', title: t('head.reload'),
            'aria-label': t('head.reload'), onClick: () => { request(view.path) },
          }, h(RefreshGlyph, null)),
        ),
        h('div', { className: 'pa-bar' },
          h('input', {
            className: 'pa-input',
            value: pathDraft,
            placeholder: t('path.placeholder'),
            'aria-label': t('path.label'),
            spellCheck: false,
            onChange: event => { setPathDraft(event.target.value) },
            onKeyDown: event => { if (event.key === 'Enter') { event.preventDefault(); request(pathDraft) } },
          }),
          h('button', {
            type: 'button', className: 'pa-btn pa-load', disabled: view.status === 'loading',
            onClick: () => { request(pathDraft) },
          }, t('path.load')),
        ),
        h('div', { className: 'pa-preview', ref: wrapRef },
          view.status === 'ready' && view.html !== undefined && h('iframe', {
            ref: frameRef,
            className: 'pa-frame',
            title: t('frame.title'),
            srcDoc: view.html,
            sandbox: sandboxed ? 'allow-same-origin' : undefined,
            onLoad: event => { attach(event.currentTarget, true) },
          }),
          view.status !== 'ready' && h('div', { className: 'pa-status' },
            h('span', { className: 'pa-status-text', role: view.status === 'failed' && view.failure !== 'empty-path' ? 'alert' : 'status' },
              view.status === 'loading' ? t('status.loading')
                : (view.status === 'idle' || view.failure === 'empty-path') ? t('status.empty')
                : t('status.failed')),
            (view.status === 'idle' || view.failure === 'empty-path') && h('span', { className: 'pa-status-detail' }, t('status.emptyDetail')),
            view.status === 'failed' && view.failure !== 'empty-path' && h('span', { className: 'pa-status-detail' }, t('status.detail')),
            view.status === 'failed' && view.failure !== 'empty-path' && h('button', {
              type: 'button', className: 'pa-btn', onClick: () => { request(view.path) },
            }, t('status.retry')),
          ),
          composer !== undefined && h('div', {
            className: 'pa-pop',
            style: { left: composer.left, top: composer.top, width: composer.width },
          },
            h('p', { className: 'pa-pop-quote' }, composer.quote),
            h('textarea', {
              className: 'pa-pop-input',
              value: draft,
              rows: 3,
              autoFocus: true,
              placeholder: t('popover.placeholder'),
              'aria-label': t('popover.aria'),
              onChange: event => { setDraft(event.target.value) },
              onKeyDown: (event) => {
                if (event.key === 'Escape') closeComposer()
              },
            }),
            h('div', { className: 'pa-pop-actions' },
              h('button', { type: 'button', className: 'pa-btn', onClick: closeComposer }, t('popover.cancel')),
              h('button', {
                type: 'button', className: 'pa-btn pa-btn-primary',
                disabled: draft.trim() === '', onClick: addAnnotation,
              }, t('popover.add')),
            ),
          ),
        ),
        h('section', { className: 'pa-notes' },
          h('div', { className: 'pa-notes-head' },
            h('span', null, t('notes.title')),
            h('span', null, String(count)),
          ),
          h('div', { className: 'pa-list' },
            count === 0
              ? h('p', { className: 'pa-empty' }, t('notes.empty'))
              : view.annotations.map(item => h('article', { key: item.id, className: 'pa-item' },
                h('p', { className: 'pa-quote' }, item.quote),
                h('p', { className: 'pa-comment' }, item.comment),
              )),
          ),
          view.sendState === 'failed' && h('p', { className: 'pa-error', role: 'alert' }, t('notes.sendFailed')),
          h('div', { className: 'pa-foot' },
            h('button', {
              type: 'button', className: 'pa-send',
              disabled: count === 0 || sending, onClick: send,
            }, sendLabel),
          ),
        ),
      )
    }

    /** The tab's chip: the note glyph before the tab's own title. */
    function AnnotatorTitle(props) {
      const { tab } = props.useTabInfo()
      return h(React.Fragment, null,
        h('span', { className: 'pa-title-icon' }, h(NoteGlyph, { size: 15 })),
        tab.title,
      )
    }

    /**
     * Bind this tab's page to one session: the read of its source file and the
     * send into its conversation.
     * @param ctx - this plugin's client context.
     * @param sessionId - the Session the tab lives in.
     */
    function createFace(ctx, sessionId) {
      return {
        readSource: (signal, path) => ctx.remote.workspaceFiles.readBytes(sessionId, path, {}, signal).then((result) => {
          if (!result.ok) return { ok: false, failure: result.error.message }
          try {
            return { ok: true, html: new TextDecoder('utf-8', { fatal: true }).decode(result.value.data) }
          } catch (_decodeFailure) {
            return { ok: false, failure: 'not-utf8' }
          }
        }),
        sendToConversation: (text) => {
          const scope = ctx.sessions.scope(sessionId)
          const conversation = scope === undefined ? undefined : scope.get('conversation')
          if (conversation === undefined) {
            return Promise.reject(new Error('page-annotator: this Session has no conversation to send to'))
          }
          return conversation.send(text)
        },
      }
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight', 'remote', 'remote.workspaceFiles', 'sessions'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        const store = createBodyStore()
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'page-annotator: dictionaries')
        ctx.effect(() => injectStyles(), 'page-annotator: styles')
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          priority: 'extension',
          title: () => t('tab.title'),
        }), 'page-annotator: tab type')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
          locale: NS,
          store,
          inject: sessionId => createFace(ctx, sessionId),
        }, AnnotatorBody)), 'page-annotator: tab body')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab.title',
          key: TAB_ID,
          locale: NS,
        }, AnnotatorTitle)), 'page-annotator: tab title')
        // Follow the on-screen Session: show this page beside it, once per Session,
        // and retry briefly because the arriving Session's surface is minted in the
        // render that follows this notification.
        ctx.effect(() => {
          const hasFrames = typeof requestAnimationFrame === 'function'
          // Called detached from `window`, these browser globals throw, so they stay wrapped.
          const later = hasFrames ? (callback => requestAnimationFrame(callback)) : (callback => setTimeout(callback, 16))
          const cancel = hasFrames ? (handle => cancelAnimationFrame(handle)) : (handle => clearTimeout(handle))
          let pending
          let tries = 0
          const attempt = () => {
            pending = undefined
            const sessionId = ctx.sidebarRight.mounted.getSnapshot()
            if (sessionId === undefined) return
            const tabs = ctx.sidebarRight.openTabs.getSnapshot()
            if (tabs.some(openTab => openTab.sessionId === sessionId && openTab.kind === TAB_KIND)) return
            try {
              ctx.sidebarRight.openTab(TAB_KIND)
            } catch (_noSurfaceYet) {
              // The seat mints and adopts this Session's surface in the render that
              // follows this notification; try a few frames before giving up.
              tries += 1
              if (tries < 20) pending = later(attempt)
            }
          }
          const open = () => {
            if (pending !== undefined) cancel(pending)
            pending = undefined
            tries = 0
            attempt()
          }
          const unsubscribe = ctx.sidebarRight.mounted.subscribe(open)
          open()
          return () => {
            unsubscribe()
            if (pending !== undefined) cancel(pending)
            pending = undefined
          }
        }, 'page-annotator: follow sessions')
        // Registered last so it disposes first: close only this plugin's own tabs,
        // while their body and title registrations are still live.
        ctx.effect(() => () => {
          for (const tab of ctx.sidebarRight.openTabs.getSnapshot()) {
            if (tab.kind !== TAB_KIND) continue
            try {
              ctx.sidebarRight.closeIn(tab.sessionId, tab.tabId)
            } catch (error) {
              console.warn('page-annotator: could not close its own tab', error)
            }
          }
        }, 'page-annotator: close own tabs')
      },
    }
  },
})
