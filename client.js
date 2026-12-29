window.__ModuleLoader__.load({
  id: '@local/dsh-next',
  factory(require) {
    const React = require('react')
    const {
      createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
    } = React
    const h = React.createElement
    const PANEL_ID = 'dsh-next'
    const NS = 'next'

    // English is the source and fallback language. Translation remains routed
    // through the Host locale service so another locale can be installed later.
    const MESSAGES = {
      Next: 'Next',
      'Command center': 'Command center',
      'Agent Hub': 'Agent Hub',
      'Agent hub': 'Agent hub',
      'Teams & tasks': 'Teams & tasks',
      'Review': 'Review',
      'Memory & project': 'Memory & project',
      'Analytics': 'Analytics',
      Overview: 'Overview',
      'Search commands': 'Search commands',
      'Workspace settings': 'Workspace settings',
      'Close dialog': 'Close dialog',
      'Close': 'Close',
      'Cancel': 'Cancel',
      'Save': 'Save',
      'Saving…': 'Saving…',
      'Working…': 'Working…',
      'Delete': 'Delete',
      'Edit': 'Edit',
      'Test': 'Test',
      'Apply changes': 'Apply changes',
      'Reject': 'Reject',
      'Refresh index': 'Refresh index',
      'Retry': 'Retry',
      'Run task': 'Run task',
      'New task': 'New task',
      'Add agent': 'Add agent',
      'Add connection': 'Add connection',
      'Add team': 'Add team',
      'Add memory': 'Add memory',
      'Open Agent Hub': 'Open Agent Hub',
      'No results found': 'No results found',
    }

    const TABS = [
      { id: 'overview', label: 'Overview', icon: 'overview', hint: 'Command center' },
      { id: 'hub', label: 'Agent Hub', icon: 'agents', hint: 'Profiles & providers' },
      { id: 'network', label: 'Agent Network', icon: 'network', hint: 'Live execution map' },
      { id: 'tasks', label: 'Teams & tasks', icon: 'tasks', hint: 'Orchestrate work' },
      { id: 'review', label: 'Review', icon: 'review', hint: 'Proposed edits' },
      { id: 'memory', label: 'Memory & project', icon: 'memory', hint: 'Context & index' },
      { id: 'analytics', label: 'Analytics', icon: 'analytics', hint: 'Performance' },
    ]

    const TAB_BY_ID = Object.fromEntries(TABS.map(tab => [tab.id, tab]))

    const MODE_INFO = {
      single: { label: 'Single', desc: 'One agent answers directly.' },
      parallel: { label: 'Parallel', desc: 'Independent answers, run at the same time.' },
      sequential: { label: 'Sequential', desc: 'Each agent builds on the previous output.' },
      review: { label: 'Review', desc: 'An implementer works, then reviewers check it.' },
      debate: { label: 'Debate', desc: 'Independent proposals, followed by a neutral judge.' },
    }

    const STATUS_LABEL = {
      queued: 'Queued', running: 'Running', completed: 'Completed', partial: 'Partial',
      failed: 'Failed', cancelled: 'Cancelled', interrupted: 'Interrupted',
      error: 'Failed', pending: 'Pending review', applied: 'Applied', rejected: 'Rejected',
      conflict: 'Conflict', invalid: 'Invalid',
    }

    const STATUS_TONE = {
      queued: 'neutral', running: 'accent', completed: 'success', partial: 'warning',
      failed: 'error', cancelled: 'neutral', interrupted: 'warning', error: 'error',
      pending: 'warning', applied: 'success', rejected: 'neutral', conflict: 'error', invalid: 'error',
    }

    const MEMORY_KINDS = {
      decision: 'Decision', convention: 'Convention', constraint: 'Constraint',
      bug: 'Known bug', task: 'Task', note: 'Note',
    }

    const MEMORY_TONE = {
      decision: 'accent', convention: 'cyan', constraint: 'warning',
      bug: 'error', task: 'neutral', note: 'neutral',
    }

    const ROLE_TONE = {
      architect: 'violet', coder: 'cyan', debugger: 'warning', qa: 'success',
      security: 'error', uiux: 'pink', research: 'accent', reviewer: 'neutral',
    }

    const ICON_PATHS = {
      overview: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
      agents: ['M8 3h8v5H8z', 'M12 8v4', 'M5 12h14v7H5z', 'M8 15v1', 'M16 15v1', 'M2 15v2', 'M22 15v2'],
      tasks: ['M9 6h11', 'M9 12h11', 'M9 18h11', 'M4 6l1 1 2-2', 'M4 12l1 1 2-2', 'M4 18l1 1 2-2'],
      review: ['M5 3h10l4 4v14H5z', 'M15 3v5h4', 'M9 14l2 2 4-5'],
      memory: ['M4 5c0-1.2 1.3-2 3-2s3 .8 3 2v14c0 1.2-1.3 2-3 2s-3-.8-3-2z', 'M10 5c0-1.2 1.3-2 3-2s3 .8 3 2v14c0 1.2-1.3 2-3 2s-3-.8-3-2', 'M4 5c0 1.2 1.3 2 3 2s3-.8 3-2', 'M10 5c0 1.2 1.3 2 3 2s3-.8 3-2'],
      analytics: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20H2'],
      command: ['M7 3a2 2 0 1 0 2 2v3H6a2 2 0 1 0 2 2h3V6a2 2 0 1 0-2-2z', 'M17 3a2 2 0 1 1-2 2v3h3a2 2 0 1 1-2 2h-3V6a2 2 0 1 1 2-2z'],
      search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M20 20l-4-4'],
      plus: ['M12 5v14', 'M5 12h14'],
      refresh: ['M20 7v5h-5', 'M4 17v-5h5', 'M6.1 8a7 7 0 0 1 11.5-1L20 12', 'M17.9 16a7 7 0 0 1-11.5 1L4 12'],
      play: ['M7 4l13 8-13 8z'],
      stop: ['M6 6h12v12H6z'],
      x: ['M6 6l12 12', 'M18 6L6 18'],
      chevronDown: ['M6 9l6 6 6-6'],
      chevronRight: ['M9 6l6 6-6 6'],
      settings: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M4 12H2', 'M22 12h-2', 'M12 4V2', 'M12 22v-2', 'M6.3 6.3L4.9 4.9', 'M19.1 19.1l-1.4-1.4', 'M17.7 6.3l1.4-1.4', 'M4.9 19.1l1.4-1.4'],
      edit: ['M4 20h4L20 8l-4-4L4 16z', 'M14 6l4 4'],
      folder: ['M3 6h7l2 2h9v12H3z'],
      link: ['M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1 1', 'M14 11a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1-1'],
      trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 14h10l1-14', 'M10 11v6', 'M14 11v6'],
      shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M9 12l2 2 4-4'],
      alert: ['M12 3L2 21h20z', 'M12 9v5', 'M12 17v1'],
      check: ['M4 12l5 5L20 6'],
      copy: ['M8 8h12v12H8z', 'M4 16V4h12'],
      arrowRight: ['M5 12h14', 'M13 6l6 6-6 6'],
      spark: ['M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z'],
      clock: ['M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', 'M12 8v5l3 2'],
      cpu: ['M7 7h10v10H7z', 'M9 3v4', 'M15 3v4', 'M9 17v4', 'M15 17v4', 'M3 9h4', 'M3 15h4', 'M17 9h4', 'M17 15h4'],
      globe: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M3 12h18', 'M12 3c3 3 3 15 0 18', 'M12 3c-3 3-3 15 0 18'],
      key: ['M15 8a4 4 0 1 1-3 6.7L4 22', 'M4 18l3 3', 'M4 14l3 3', 'M17 7h.01'],
      pulse: ['M2 12h4l2-7 4 14 3-9 2 2h5'],
      network: ['M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', 'M5 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', 'M19 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', 'M10.2 8.2L6.8 14.8', 'M13.8 8.2l3.4 6.6', 'M8 18h8'],
      chevronUp: ['M6 15l6-6 6 6'],
      server: ['M4 4h16v6H4z', 'M4 14h16v6H4z', 'M8 7h.01', 'M8 17h.01', 'M12 7h5', 'M12 17h5'],
      terminal: ['M4 5h16v14H4z', 'M7 9l3 3-3 3', 'M12 15h5'],
      dot: ['M12 12h.01'],
    }

    function cx(...values) {
      return values.filter(Boolean).join(' ')
    }

    function Icon({ name, size = 18, strokeWidth = 1.7 }) {
      const paths = ICON_PATHS[name] || ICON_PATHS.spark
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, className: 'nx-icon',
      }, paths.map((d, index) => h('path', { key: index, d })))
    }

    function BrandMark({ size = 28 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 32 32', fill: 'none', 'aria-hidden': true,
      },
      h('rect', { x: 1, y: 1, width: 30, height: 30, rx: 10, fill: 'var(--nx-accent-soft)', stroke: 'var(--nx-accent-border)' }),
      h('path', { d: 'M9.5 23V9l13 14V9', stroke: 'var(--nx-accent)', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      h('circle', { cx: 22.5, cy: 9, r: 1.6, fill: 'var(--nx-cyan)' }))
    }

    function getInitials(name) {
      const parts = String(name || 'N').trim().split(/\s+/).filter(Boolean)
      if (parts.length === 0) return 'N'
      if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    }

    function formatNumber(value) {
      if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
      return new Intl.NumberFormat('en', { notation: Number(value) >= 100000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(Number(value))
    }

    function formatDuration(value) {
      if (value === null || value === undefined || value === '') return '—'
      if (!Number.isFinite(Number(value))) return '—'
      const ms = Number(value)
      if (ms < 1000) return `${Math.max(0, Math.round(ms))} ms`
      if (ms < 60000) return `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)} s`
      const minutes = Math.floor(ms / 60000)
      const seconds = Math.round((ms % 60000) / 1000)
      return `${minutes}m ${seconds}s`
    }

    function formatDate(value) {
      if (!value) return '—'
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return '—'
      return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date)
    }

    function relativeTime(value) {
      if (!value) return '—'
      const ms = Date.now() - new Date(value).getTime()
      if (!Number.isFinite(ms)) return '—'
      if (ms < 45000) return 'just now'
      if (ms < 3600000) return `${Math.max(1, Math.round(ms / 60000))}m ago`
      if (ms < 86400000) return `${Math.round(ms / 3600000)}h ago`
      if (ms < 604800000) return `${Math.round(ms / 86400000)}d ago`
      return formatDate(value)
    }

    function safePercent(value) {
      return typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 100) : null
    }

    function percentText(value) {
      const percent = safePercent(value)
      return percent === null ? '—' : `${percent}%`
    }

    function modelLabel(agent) {
      if (!agent?.backend) return 'No model'
      if (agent.backend.kind === 'connection') return agent.backend.model || 'Connection default'
      if (agent.backend.kind === 'runtime') return agent.backend.model || 'CLI default'
      return agent.backend.model || 'DSH model'
    }

    function getRole(app, roleId) {
      return app.snapshot?.roles?.find(role => role.id === roleId) || { id: roleId, label: roleId, code: getInitials(roleId) }
    }

    // Pending intent lets the always-mounted palette ask a workspace that is
    // about to be mounted to perform an action (it does not reach into its DOM).
    let pendingIntent = null
    const INTENT_EVENT = 'dsh-next:intent'
    const PALETTE_EVENT = 'dsh-next:open-palette'

    function sendIntent(type, payload) {
      pendingIntent = { type, payload }
      try { window.dispatchEvent(new CustomEvent(INTENT_EVENT, { detail: pendingIntent })) } catch {}
    }

    function takePendingIntent() {
      const value = pendingIntent
      pendingIntent = null
      return value
    }

    function openPalette() {
      try { window.dispatchEvent(new CustomEvent(PALETTE_EVENT)) } catch {}
    }

    const CSS = `
.dsh-next {
  --nx-bg: var(--dsw-alias-bg-base);
  --nx-panel: var(--dsw-alias-bg-layer-1);
  --nx-panel-2: var(--dsw-alias-bg-layer-2);
  --nx-overlay: var(--dsw-alias-bg-overlay);
  --nx-border: var(--dsw-alias-border-l1);
  --nx-border-strong: var(--dsw-alias-border-l2);
  --nx-text: var(--dsw-alias-label-primary);
  --nx-muted: var(--dsw-alias-label-secondary);
  --nx-success: var(--dsw-alias-state-success-primary);
  --nx-error: var(--dsw-alias-state-error-primary);
  --nx-warning: var(--dsw-alias-state-warn-primary);
  --nx-idle: var(--dsw-alias-state-idle-primary);
  --nx-accent: var(--dsw-alias-brand-primary);
  --nx-violet: var(--dsw-alias-brand-primary);
  --nx-cyan: var(--dsw-alias-brand-primary);
  --nx-pink: var(--dsw-alias-brand-primary);
  --nx-accent-soft: color-mix(in oklab, var(--nx-accent) 14%, transparent);
  --nx-accent-border: color-mix(in oklab, var(--nx-accent) 40%, var(--nx-border));
  --nx-radius-sm: 10px;
  --nx-radius-md: 14px;
  --nx-radius-lg: 20px;
  --nx-shadow: 0 18px 50px color-mix(in oklab, var(--nx-bg) 65%, transparent);
  --nx-ease: cubic-bezier(.2, .8, .2, 1);
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  color: var(--nx-text);
  background:
    radial-gradient(1100px 500px at 91% -12%, color-mix(in oklab, var(--nx-violet) 15%, transparent), transparent 62%),
    radial-gradient(900px 430px at -5% 108%, color-mix(in oklab, var(--nx-cyan) 8%, transparent), transparent 64%),
    var(--nx-bg);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.45;
  isolation: isolate;
  overflow: hidden;
}
@supports (color: oklch(from red l c calc(h + 40))) {
  .dsh-next {
    --nx-violet: oklch(from var(--nx-accent) l c calc(h + 48));
    --nx-cyan: oklch(from var(--nx-accent) l c calc(h - 28));
    --nx-pink: oklch(from var(--nx-accent) l c calc(h + 100));
  }
}
.dsh-next *, .dsh-next *::before, .dsh-next *::after { box-sizing: border-box; }
.dsh-next button, .dsh-next input, .dsh-next select, .dsh-next textarea { font: inherit; }
.dsh-next button { -webkit-tap-highlight-color: transparent; }
.dsh-next ::selection { background: color-mix(in oklab, var(--nx-accent) 38%, transparent); }
.dsh-next [hidden] { display: none !important; }
.dsh-next :focus-visible, .nx-palette :focus-visible { outline: 2px solid var(--nx-accent); outline-offset: 2px; }
.nx-icon { flex: 0 0 auto; display: block; }
.nx-topbar {
  display: flex; align-items: center; gap: 14px; flex: 0 0 auto;
  padding: 11px 20px; border-bottom: 1px solid var(--nx-border);
  background: color-mix(in oklab, var(--nx-bg) 78%, transparent);
  backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
  position: relative; z-index: 5;
}
.nx-brand { display: flex; align-items: center; gap: 10px; min-width: 182px; }
.nx-brand-copy { display: flex; flex-direction: column; line-height: 1.1; }
.nx-brand-title { font-size: 14px; font-weight: 700; letter-spacing: .01em; }
.nx-brand-sub { margin-top: 4px; font-size: 9px; letter-spacing: .18em; text-transform: uppercase; color: var(--nx-muted); font-weight: 600; }
.nx-topbar-spacer { flex: 1 1 auto; min-width: 10px; }
.nx-chip {
  display: inline-flex; align-items: center; gap: 6px; min-height: 26px; max-width: 100%;
  padding: 4px 10px; border: 1px solid var(--nx-border); border-radius: 999px;
  background: color-mix(in oklab, var(--nx-panel) 82%, transparent);
  color: var(--nx-muted); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
button.nx-chip { cursor: pointer; transition: border-color .18s var(--nx-ease), color .18s var(--nx-ease), background .18s var(--nx-ease); }
button.nx-chip:hover { border-color: var(--nx-border-strong); color: var(--nx-text); }
.nx-chip strong { color: var(--nx-text); font-weight: 600; }
.nx-chip.nx-chip-accent { color: var(--nx-accent); border-color: var(--nx-accent-border); background: var(--nx-accent-soft); }
.nx-top-action {
  display: flex; align-items: center; gap: 10px; border: 1px solid var(--nx-border);
  background: color-mix(in oklab, var(--nx-panel) 76%, transparent); color: var(--nx-muted);
  border-radius: 10px; padding: 6px 8px 6px 11px; cursor: pointer; min-width: 210px;
  transition: border-color .18s var(--nx-ease), background .18s var(--nx-ease), color .18s var(--nx-ease);
}
.nx-top-action:hover { border-color: var(--nx-accent-border); color: var(--nx-text); background: var(--nx-panel); }
.nx-top-action span { flex: 1; text-align: left; font-size: 12px; }
.nx-kbd {
  display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--nx-border);
  border-bottom-color: var(--nx-border-strong); border-radius: 6px; padding: 2px 5px;
  background: var(--nx-panel-2); color: var(--nx-muted); font-size: 10px; white-space: nowrap;
}
.nx-icon-btn {
  display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px;
  border: 1px solid transparent; border-radius: 9px; background: transparent; color: var(--nx-muted);
  cursor: pointer; transition: background .18s var(--nx-ease), color .18s var(--nx-ease), border-color .18s var(--nx-ease);
}
.nx-icon-btn:hover { background: color-mix(in oklab, var(--nx-text) 7%, transparent); color: var(--nx-text); border-color: var(--nx-border); }
.nx-shell { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: 208px minmax(0, 1fr); }
.nx-rail {
  display: flex; flex-direction: column; gap: 5px; min-height: 0; overflow: auto;
  border-right: 1px solid var(--nx-border); padding: 18px 11px 16px;
  background: color-mix(in oklab, var(--nx-panel) 44%, transparent);
}
.nx-rail-label { padding: 0 10px 8px; color: var(--nx-muted); font-size: 9px; letter-spacing: .17em; text-transform: uppercase; font-weight: 700; }
.nx-nav {
  display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 10px;
  border: 1px solid transparent; border-radius: 10px; background: transparent;
  color: var(--nx-muted); text-align: left; cursor: pointer; font-size: 12.5px;
  transition: background .18s var(--nx-ease), color .18s var(--nx-ease), border-color .18s var(--nx-ease);
}
.nx-nav:hover { color: var(--nx-text); background: color-mix(in oklab, var(--nx-text) 6%, transparent); }
.nx-nav.nx-active {
  color: var(--nx-text); border-color: color-mix(in oklab, var(--nx-accent) 22%, var(--nx-border));
  background: linear-gradient(95deg, color-mix(in oklab, var(--nx-accent) 16%, transparent), transparent);
  box-shadow: inset 2px 0 0 var(--nx-accent);
}
.nx-nav.nx-active .nx-icon { color: var(--nx-accent); }
.nx-nav-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.nx-nav-hint { overflow: hidden; color: color-mix(in oklab, currentColor 60%, transparent); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.nx-nav-count { min-width: 19px; text-align: center; border-radius: 999px; padding: 1px 6px; background: var(--nx-accent-soft); color: var(--nx-accent); font-size: 10px; font-weight: 700; }
.nx-rail-foot { margin-top: auto; padding: 16px 8px 0; }
.nx-rail-card { border: 1px solid var(--nx-border); border-radius: 12px; padding: 11px; background: color-mix(in oklab, var(--nx-panel-2) 58%, transparent); }
.nx-rail-card strong { display: block; font-size: 11px; }
.nx-rail-card span { display: block; color: var(--nx-muted); font-size: 10px; margin-top: 3px; }
.nx-content { min-width: 0; min-height: 0; overflow: auto; padding: 28px 32px 42px; scrollbar-gutter: stable; }
.nx-tab { width: 100%; max-width: 1320px; margin: 0 auto; display: flex; flex-direction: column; gap: 22px; }
.nx-stack { display: flex; flex-direction: column; gap: 14px; }
.nx-section-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.nx-section-head h2 { margin: 0; font-size: 15px; font-weight: 650; letter-spacing: -.01em; }
.nx-hero { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; flex-wrap: wrap; padding-bottom: 2px; }
.nx-hero-copy { max-width: 750px; }
.nx-kicker { margin-bottom: 9px; color: var(--nx-accent); font-size: 10px; font-weight: 700; letter-spacing: .18em; text-transform: uppercase; }
.nx-kicker.nx-violet { color: var(--nx-violet); }
.nx-hero-title { margin: 0; font-size: clamp(25px, 3vw, 39px); font-weight: 640; letter-spacing: -.045em; line-height: 1.08; text-wrap: balance; }
.nx-hero-desc { margin: 11px 0 0; max-width: 680px; color: var(--nx-muted); font-size: 13px; line-height: 1.55; }
.nx-hero-actions { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
.nx-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 33px;
  padding: 6px 12px; border: 1px solid var(--nx-border); border-radius: 9px;
  background: color-mix(in oklab, var(--nx-panel-2) 80%, transparent); color: var(--nx-text);
  font-size: 12px; font-weight: 600; white-space: nowrap; cursor: pointer; text-decoration: none;
  transition: transform .16s var(--nx-ease), background .18s var(--nx-ease), border-color .18s var(--nx-ease), color .18s var(--nx-ease), box-shadow .18s var(--nx-ease);
}
.nx-btn:hover:not(:disabled) { border-color: var(--nx-border-strong); background: var(--nx-panel-2); }
.nx-btn:active:not(:disabled) { transform: translateY(1px); }
.nx-btn:disabled { opacity: .48; cursor: not-allowed; }
.nx-btn.nx-primary {
  border-color: transparent; color: var(--nx-bg);
  background: linear-gradient(135deg, var(--nx-accent), var(--nx-violet));
  box-shadow: 0 6px 20px color-mix(in oklab, var(--nx-accent) 24%, transparent);
}
.nx-btn.nx-primary:hover:not(:disabled) { filter: brightness(1.08); box-shadow: 0 8px 26px color-mix(in oklab, var(--nx-accent) 34%, transparent); }
.nx-btn.nx-ghost { background: transparent; border-color: transparent; color: var(--nx-muted); }
.nx-btn.nx-ghost:hover:not(:disabled) { background: color-mix(in oklab, var(--nx-text) 7%, transparent); color: var(--nx-text); border-color: var(--nx-border); }
.nx-btn.nx-danger { color: var(--nx-error); border-color: color-mix(in oklab, var(--nx-error) 30%, var(--nx-border)); background: color-mix(in oklab, var(--nx-error) 6%, transparent); }
.nx-btn.nx-danger:hover:not(:disabled) { background: color-mix(in oklab, var(--nx-error) 13%, transparent); }
.nx-btn.nx-small { min-height: 27px; padding: 3px 8px; font-size: 11px; border-radius: 8px; }
.nx-btn.nx-ai { border-color: var(--nx-accent-border); color: var(--nx-accent); background: var(--nx-accent-soft); }
.nx-btn.nx-ai:hover:not(:disabled) { background: color-mix(in oklab, var(--nx-accent) 20%, transparent); }
.nx-card {
  position: relative; border: 1px solid var(--nx-border); border-radius: var(--nx-radius-md);
  background: linear-gradient(180deg, color-mix(in oklab, var(--nx-panel) 92%, var(--nx-text) 2%), var(--nx-panel));
  box-shadow: 0 12px 34px color-mix(in oklab, var(--nx-bg) 58%, transparent);
  padding: 18px; min-width: 0;
}
.nx-card.nx-glass { background: color-mix(in oklab, var(--nx-panel) 74%, transparent); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
.nx-card.nx-flat { box-shadow: none; }
.nx-card-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
.nx-card-title { margin: 0; font-size: 13px; font-weight: 650; letter-spacing: -.01em; }
.nx-card-sub { margin: 4px 0 0; color: var(--nx-muted); font-size: 11px; line-height: 1.5; }
.nx-grid { display: grid; gap: 14px; min-width: 0; }
.nx-grid-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.nx-grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.nx-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.nx-grid-main { grid-template-columns: minmax(0, 1.45fr) minmax(280px, .85fr); }
.nx-span-2 { grid-column: span 2; }
.nx-stat { min-width: 0; padding: 15px 16px; }
.nx-stat-label { display: flex; align-items: center; gap: 7px; color: var(--nx-muted); font-size: 11px; }
.nx-stat-label .nx-icon { color: var(--nx-accent); }
.nx-stat-value { margin-top: 9px; font-size: 26px; font-weight: 650; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; }
.nx-stat-sub { margin-top: 8px; color: var(--nx-muted); font-size: 10.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-stat[data-tone="success"] .nx-stat-value { color: var(--nx-success); }
.nx-stat[data-tone="error"] .nx-stat-value { color: var(--nx-error); }
.nx-stat[data-tone="warning"] .nx-stat-value { color: var(--nx-warning); }
.nx-badge {
  display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--nx-border);
  border-radius: 999px; padding: 2px 8px; font-size: 10px; line-height: 1.4; font-weight: 600;
  color: var(--nx-muted); background: color-mix(in oklab, var(--nx-panel-2) 72%, transparent); white-space: nowrap;
}
.nx-badge-dot { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.nx-badge[data-tone="accent"] { color: var(--nx-accent); border-color: var(--nx-accent-border); background: var(--nx-accent-soft); }
.nx-badge[data-tone="violet"] { color: var(--nx-violet); border-color: color-mix(in oklab, var(--nx-violet) 34%, var(--nx-border)); background: color-mix(in oklab, var(--nx-violet) 10%, transparent); }
.nx-badge[data-tone="cyan"] { color: var(--nx-cyan); border-color: color-mix(in oklab, var(--nx-cyan) 34%, var(--nx-border)); background: color-mix(in oklab, var(--nx-cyan) 10%, transparent); }
.nx-badge[data-tone="pink"] { color: var(--nx-pink); border-color: color-mix(in oklab, var(--nx-pink) 34%, var(--nx-border)); background: color-mix(in oklab, var(--nx-pink) 10%, transparent); }
.nx-badge[data-tone="success"] { color: var(--nx-success); border-color: color-mix(in oklab, var(--nx-success) 32%, var(--nx-border)); background: color-mix(in oklab, var(--nx-success) 9%, transparent); }
.nx-badge[data-tone="warning"] { color: var(--nx-warning); border-color: color-mix(in oklab, var(--nx-warning) 34%, var(--nx-border)); background: color-mix(in oklab, var(--nx-warning) 9%, transparent); }
.nx-badge[data-tone="error"] { color: var(--nx-error); border-color: color-mix(in oklab, var(--nx-error) 32%, var(--nx-border)); background: color-mix(in oklab, var(--nx-error) 9%, transparent); }
.nx-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .94em; }
.nx-muted { color: var(--nx-muted); }
.nx-small { font-size: 11px; }
.nx-tiny { font-size: 10px; }
.nx-nowrap { white-space: nowrap; }
.nx-grow { flex: 1; min-width: 0; }
.nx-row { display: flex; align-items: center; gap: 10px; min-width: 0; }
.nx-row-wrap { flex-wrap: wrap; }
.nx-col { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.nx-between { justify-content: space-between; }
.nx-center { align-items: center; }
.nx-right { margin-left: auto; }
.nx-ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.nx-divider { height: 1px; background: var(--nx-border); margin: 12px 0; border: 0; }
.nx-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 30px 20px; text-align: center; color: var(--nx-muted); border: 1px dashed var(--nx-border); border-radius: var(--nx-radius-md); background: color-mix(in oklab, var(--nx-panel) 35%, transparent); }
.nx-empty .nx-empty-icon { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 11px; background: var(--nx-accent-soft); color: var(--nx-accent); }
.nx-empty strong { color: var(--nx-text); font-size: 12px; font-weight: 600; }
.nx-empty span { max-width: 420px; font-size: 11px; line-height: 1.55; }
.nx-banner { display: flex; align-items: flex-start; gap: 9px; border: 1px solid color-mix(in oklab, var(--nx-error) 35%, var(--nx-border)); background: color-mix(in oklab, var(--nx-error) 8%, var(--nx-panel)); border-radius: 11px; padding: 10px 12px; color: var(--nx-text); font-size: 12px; }
.nx-banner .nx-icon { color: var(--nx-error); margin-top: 1px; }
.nx-loading { min-height: 320px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--nx-muted); }
.nx-loading-mark { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; background: var(--nx-accent-soft); animation: nx-breathe 1.5s ease-in-out infinite; }
@keyframes nx-breathe { 50% { transform: scale(1.05); box-shadow: 0 0 0 8px var(--nx-accent-soft); } }
.nx-avatar { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; width: 30px; height: 30px; border-radius: 10px; font-size: 10px; font-weight: 700; letter-spacing: .02em; border: 1px solid var(--nx-border); background: var(--nx-panel-2); color: var(--nx-muted); }
.nx-avatar.nx-avatar-sm { width: 24px; height: 24px; border-radius: 8px; font-size: 9px; }
.nx-avatar[data-tone="violet"] { color: var(--nx-violet); border-color: color-mix(in oklab, var(--nx-violet) 30%, var(--nx-border)); background: color-mix(in oklab, var(--nx-violet) 11%, transparent); }
.nx-avatar[data-tone="cyan"] { color: var(--nx-cyan); border-color: color-mix(in oklab, var(--nx-cyan) 30%, var(--nx-border)); background: color-mix(in oklab, var(--nx-cyan) 11%, transparent); }
.nx-avatar[data-tone="warning"] { color: var(--nx-warning); border-color: color-mix(in oklab, var(--nx-warning) 30%, var(--nx-border)); background: color-mix(in oklab, var(--nx-warning) 10%, transparent); }
.nx-avatar[data-tone="success"] { color: var(--nx-success); border-color: color-mix(in oklab, var(--nx-success) 30%, var(--nx-border)); background: color-mix(in oklab, var(--nx-success) 10%, transparent); }
.nx-avatar[data-tone="error"] { color: var(--nx-error); border-color: color-mix(in oklab, var(--nx-error) 30%, var(--nx-border)); background: color-mix(in oklab, var(--nx-error) 10%, transparent); }
.nx-avatar[data-tone="pink"] { color: var(--nx-pink); border-color: color-mix(in oklab, var(--nx-pink) 30%, var(--nx-border)); background: color-mix(in oklab, var(--nx-pink) 11%, transparent); }
.nx-avatar[data-tone="accent"] { color: var(--nx-accent); border-color: var(--nx-accent-border); background: var(--nx-accent-soft); }
.nx-avatar-stack { display: flex; align-items: center; }
.nx-avatar-stack .nx-avatar { margin-left: -6px; box-shadow: 0 0 0 2px var(--nx-panel); }
.nx-avatar-stack .nx-avatar:first-child { margin-left: 0; }
.nx-tabs { display: inline-flex; align-items: center; gap: 3px; padding: 3px; border: 1px solid var(--nx-border); border-radius: 11px; background: color-mix(in oklab, var(--nx-panel) 55%, transparent); }
.nx-tab-btn { border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--nx-muted); padding: 5px 11px; font-size: 11px; font-weight: 600; cursor: pointer; }
.nx-tab-btn:hover { color: var(--nx-text); }
.nx-tab-btn.nx-active { background: var(--nx-panel-2); color: var(--nx-text); border-color: var(--nx-border); box-shadow: 0 2px 8px color-mix(in oklab, var(--nx-bg) 35%, transparent); }
.nx-segmented { display: flex; flex-wrap: wrap; gap: 6px; }
.nx-mode-btn { text-align: left; border: 1px solid var(--nx-border); border-radius: 10px; background: color-mix(in oklab, var(--nx-panel) 55%, transparent); color: var(--nx-muted); padding: 7px 10px; cursor: pointer; transition: border-color .18s var(--nx-ease), background .18s var(--nx-ease), color .18s var(--nx-ease); }
.nx-mode-btn:hover { border-color: var(--nx-border-strong); color: var(--nx-text); }
.nx-mode-btn.nx-active { border-color: var(--nx-accent-border); background: var(--nx-accent-soft); color: var(--nx-text); }
.nx-mode-btn strong { display: block; font-size: 11px; }
.nx-mode-btn span { display: block; margin-top: 2px; font-size: 9.5px; color: var(--nx-muted); }
.nx-select, .nx-input {
  width: 100%; border: 1px solid var(--nx-border); border-radius: 9px; padding: 8px 10px;
  background: color-mix(in oklab, var(--nx-bg) 38%, var(--nx-panel)); color: var(--nx-text);
  outline: none; font-size: 12px; transition: border-color .18s var(--nx-ease), box-shadow .18s var(--nx-ease), background .18s var(--nx-ease);
}
.nx-input::placeholder { color: color-mix(in oklab, var(--nx-muted) 68%, transparent); }
.nx-input:hover, .nx-select:hover { border-color: var(--nx-border-strong); }
.nx-input:focus, .nx-select:focus { border-color: var(--nx-accent); box-shadow: 0 0 0 3px var(--nx-accent-soft); background: var(--nx-panel); }
.nx-input[type="number"] { font-variant-numeric: tabular-nums; }
textarea.nx-input { min-height: 82px; line-height: 1.55; resize: vertical; }
.nx-input.nx-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
.nx-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.nx-field > label, .nx-field-label { color: var(--nx-muted); font-size: 10.5px; font-weight: 600; letter-spacing: .01em; }
.nx-field-hint { color: var(--nx-muted); font-size: 10px; line-height: 1.45; }
.nx-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px; }
.nx-form-grid .nx-wide { grid-column: 1 / -1; }
.nx-check { display: inline-flex; align-items: center; gap: 7px; color: var(--nx-muted); font-size: 11px; cursor: pointer; }
.nx-check input { accent-color: var(--nx-accent); }
.nx-switch { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; color: var(--nx-muted); font-size: 11px; }
.nx-switch input { position: absolute; opacity: 0; pointer-events: none; }
.nx-switch-track { width: 30px; height: 17px; border-radius: 99px; background: var(--nx-panel-2); border: 1px solid var(--nx-border-strong); position: relative; transition: background .18s var(--nx-ease), border-color .18s var(--nx-ease); }
.nx-switch-track::after { content: ""; position: absolute; top: 2px; left: 2px; width: 11px; height: 11px; border-radius: 50%; background: var(--nx-muted); transition: transform .18s var(--nx-ease), background .18s var(--nx-ease); }
.nx-switch input:checked + .nx-switch-track { background: var(--nx-accent); border-color: var(--nx-accent); }
.nx-switch input:checked + .nx-switch-track::after { transform: translateX(13px); background: var(--nx-bg); }
.nx-switch input:focus-visible + .nx-switch-track { outline: 2px solid var(--nx-accent); outline-offset: 2px; }
.nx-agent-card { display: flex; flex-direction: column; gap: 12px; min-height: 190px; }
.nx-agent-card[data-disabled="true"] { opacity: .67; }
.nx-agent-head { display: flex; align-items: flex-start; gap: 11px; }
.nx-agent-name { margin: 0; font-size: 13px; font-weight: 650; }
.nx-agent-desc { margin: 4px 0 0; color: var(--nx-muted); font-size: 10.5px; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.nx-agent-meta { display: flex; flex-wrap: wrap; gap: 5px; }
.nx-card-actions { display: flex; flex-wrap: wrap; gap: 5px; margin-top: auto; padding-top: 3px; }
.nx-provider-chip { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border: 1px solid var(--nx-border); border-radius: 7px; background: color-mix(in oklab, var(--nx-panel-2) 52%, transparent); color: var(--nx-muted); font-size: 10px; }
.nx-provider-row { display: flex; align-items: flex-start; gap: 12px; padding: 11px 0; border-top: 1px solid var(--nx-border); }
.nx-provider-row:first-child { border-top: 0; padding-top: 0; }
.nx-provider-name { font-size: 12px; font-weight: 600; }
.nx-provider-models { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
.nx-connection-card { display: flex; flex-direction: column; gap: 11px; }
.nx-url { color: var(--nx-muted); font-size: 10px; word-break: break-all; }
.nx-last-check { font-size: 10px; line-height: 1.45; color: var(--nx-muted); }
.nx-last-check[data-ok="true"] { color: var(--nx-success); }
.nx-last-check[data-ok="false"] { color: var(--nx-error); }
.nx-roster-row { display: flex; align-items: center; gap: 9px; padding: 8px 0; border-top: 1px solid var(--nx-border); }
.nx-roster-row:first-child { border-top: 0; padding-top: 0; }
.nx-roster-name { font-size: 11.5px; font-weight: 600; }
.nx-roster-meta { margin-top: 2px; color: var(--nx-muted); font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-health-dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; background: var(--nx-idle); flex: 0 0 auto; }
.nx-health-dot[data-state="ready"] { background: var(--nx-success); box-shadow: 0 0 0 3px color-mix(in oklab, var(--nx-success) 12%, transparent); }
.nx-health-dot[data-state="error"] { background: var(--nx-error); }
.nx-health-dot[data-state="disabled"] { background: var(--nx-idle); }
.nx-task-card { border: 1px solid var(--nx-border); border-radius: 12px; background: color-mix(in oklab, var(--nx-panel) 65%, transparent); overflow: hidden; }
.nx-task-card + .nx-task-card { margin-top: 7px; }
.nx-task-card[data-active="true"] { border-color: var(--nx-accent-border); box-shadow: 0 0 0 1px var(--nx-accent-soft); }
.nx-task-summary { display: flex; align-items: center; gap: 9px; min-width: 0; padding: 10px 10px 10px 12px; }
.nx-task-toggle { display: flex; align-items: center; gap: 9px; min-width: 0; flex: 1; border: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; padding: 0; }
.nx-task-title { font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-task-meta { margin-top: 3px; display: flex; align-items: center; gap: 7px; flex-wrap: wrap; color: var(--nx-muted); font-size: 10px; }
.nx-task-side { display: flex; align-items: center; gap: 4px; flex: 0 0 auto; }
.nx-task-body { border-top: 1px solid var(--nx-border); padding: 15px 15px 16px; display: flex; flex-direction: column; gap: 12px; background: color-mix(in oklab, var(--nx-bg) 24%, transparent); }
.nx-task-summary-text { margin: 0; color: var(--nx-text); font-size: 12px; line-height: 1.6; }
.nx-run { border: 1px solid var(--nx-border); border-radius: 11px; background: color-mix(in oklab, var(--nx-panel) 65%, transparent); overflow: hidden; }
.nx-run-head { display: flex; align-items: center; gap: 8px; padding: 9px 10px; }
.nx-run-title { font-size: 11px; font-weight: 600; }
.nx-run-meta { color: var(--nx-muted); font-size: 10px; }
.nx-run-output { padding: 0 12px 12px 12px; }
.nx-output-toggle { border: 0; background: transparent; color: var(--nx-accent); cursor: pointer; padding: 2px 0; font-size: 10.5px; }
.nx-output-toggle:hover { text-decoration: underline; }
.nx-markdown { font-size: 12px; line-height: 1.62; overflow-wrap: anywhere; }
.nx-markdown > :first-child { margin-top: 0; }
.nx-markdown > :last-child { margin-bottom: 0; }
.nx-markdown h1, .nx-markdown h2, .nx-markdown h3, .nx-markdown h4 { margin: 16px 0 6px; font-weight: 650; letter-spacing: -.015em; }
.nx-markdown h1 { font-size: 18px; }
.nx-markdown h2 { font-size: 15px; }
.nx-markdown h3, .nx-markdown h4 { font-size: 13px; }
.nx-markdown p { margin: 8px 0; }
.nx-markdown ul, .nx-markdown ol { margin: 7px 0; padding-left: 21px; }
.nx-markdown li { margin: 3px 0; }
.nx-markdown code { border: 1px solid var(--nx-border); border-radius: 5px; background: var(--nx-panel-2); padding: 1px 4px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .92em; }
.nx-code { position: relative; margin: 9px 0; border: 1px solid var(--nx-border); border-radius: 10px; overflow: hidden; background: color-mix(in oklab, var(--nx-bg) 55%, var(--nx-panel)); }
.nx-code-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 8px 5px 11px; border-bottom: 1px solid var(--nx-border); color: var(--nx-muted); font-size: 9.5px; letter-spacing: .06em; text-transform: uppercase; }
.nx-code-copy { border: 0; background: transparent; color: var(--nx-muted); cursor: pointer; font-size: 10px; display: inline-flex; align-items: center; gap: 4px; padding: 2px 4px; border-radius: 5px; }
.nx-code-copy:hover { color: var(--nx-text); background: color-mix(in oklab, var(--nx-text) 6%, transparent); }
.nx-code pre { margin: 0; padding: 11px 12px; overflow: auto; max-height: 480px; color: var(--nx-text); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10.8px; line-height: 1.55; white-space: pre; }
.nx-quiet-pre { margin: 0; padding: 10px 11px; border: 1px solid var(--nx-border); border-radius: 9px; background: color-mix(in oklab, var(--nx-bg) 45%, var(--nx-panel)); white-space: pre-wrap; overflow-wrap: anywhere; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10.5px; line-height: 1.55; max-height: 320px; overflow: auto; }
.nx-progress { height: 4px; border-radius: 999px; background: color-mix(in oklab, var(--nx-text) 9%, transparent); overflow: hidden; }
.nx-progress > span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--nx-accent), var(--nx-violet)); transition: width .35s var(--nx-ease); }
.nx-progress.nx-indeterminate > span { width: 32%; animation: nx-slide 1.3s ease-in-out infinite alternate; }
@keyframes nx-slide { from { transform: translateX(-30%); } to { transform: translateX(320%); } }
.nx-active-card { display: flex; flex-direction: column; gap: 9px; padding: 13px 14px; border-color: var(--nx-accent-border); background: linear-gradient(120deg, color-mix(in oklab, var(--nx-accent) 8%, var(--nx-panel)), var(--nx-panel)); }
.nx-active-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
.nx-active-title { font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-live-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--nx-accent); box-shadow: 0 0 0 4px var(--nx-accent-soft); animation: nx-pulse 1.4s ease-in-out infinite; }
@keyframes nx-pulse { 50% { box-shadow: 0 0 0 7px transparent; } }
.nx-lang-row { display: grid; grid-template-columns: minmax(70px, 120px) minmax(0, 1fr) 40px; align-items: center; gap: 10px; padding: 4px 0; }
.nx-lang-name { font-size: 10.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-lang-track { height: 5px; border-radius: 99px; background: color-mix(in oklab, var(--nx-text) 8%, transparent); overflow: hidden; }
.nx-lang-track > span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--nx-accent), var(--nx-violet)); opacity: .85; }
.nx-lang-count { text-align: right; color: var(--nx-muted); font-size: 10px; font-variant-numeric: tabular-nums; }
.nx-query-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.nx-query-row .nx-input { flex: 1 1 240px; width: auto; }
.nx-search-result { padding: 11px 0; border-top: 1px solid var(--nx-border); }
.nx-search-result:first-child { border-top: 0; padding-top: 0; }
.nx-search-path { font-size: 11.5px; font-weight: 600; color: var(--nx-text); word-break: break-word; }
.nx-search-snippet { margin-top: 7px; }
.nx-memory-card { display: flex; flex-direction: column; gap: 8px; }
.nx-memory-body { color: var(--nx-muted); font-size: 11.5px; line-height: 1.6; overflow-wrap: anywhere; }
.nx-tag-row { display: flex; flex-wrap: wrap; gap: 4px; }
.nx-memory-card .nx-markdown { color: var(--nx-muted); font-size: 11.5px; }
.nx-proposal-card { display: flex; flex-direction: column; gap: 11px; }
.nx-proposal-head { display: flex; align-items: flex-start; gap: 10px; }
.nx-proposal-title { margin: 0; font-size: 13px; font-weight: 650; }
.nx-proposal-meta { margin-top: 4px; color: var(--nx-muted); font-size: 10px; }
.nx-file-diff { border: 1px solid var(--nx-border); border-radius: 10px; overflow: hidden; background: color-mix(in oklab, var(--nx-bg) 45%, var(--nx-panel)); }
.nx-file-diff > summary { cursor: pointer; padding: 8px 11px; display: flex; align-items: center; gap: 8px; list-style: none; font-size: 11px; font-weight: 600; }
.nx-file-diff > summary::-webkit-details-marker { display: none; }
.nx-file-diff > summary::before { content: "›"; display: inline-block; width: 10px; color: var(--nx-muted); transition: transform .2s var(--nx-ease); font-size: 16px; line-height: 10px; }
.nx-file-diff[open] > summary::before { transform: rotate(90deg); }
.nx-file-diff-body { border-top: 1px solid var(--nx-border); padding: 8px 10px 10px; display: flex; flex-direction: column; gap: 9px; }
.nx-edit-label { color: var(--nx-muted); font-size: 9.5px; letter-spacing: .06em; text-transform: uppercase; }
.nx-diff-lines { border: 1px solid var(--nx-border); border-radius: 7px; overflow: auto; max-height: 250px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10.3px; line-height: 1.55; }
.nx-diff-remove { background: color-mix(in oklab, var(--nx-error) 9%, transparent); color: var(--nx-text); }
.nx-diff-add { background: color-mix(in oklab, var(--nx-success) 9%, transparent); color: var(--nx-text); }
.nx-diff-line { display: block; padding: 0 8px; white-space: pre; min-height: 1.55em; }
.nx-diff-remove .nx-diff-line::before { content: "− "; color: var(--nx-error); }
.nx-diff-add .nx-diff-line::before { content: "+ "; color: var(--nx-success); }
.nx-diff-empty { opacity: .5; }
.nx-callout { display: flex; align-items: flex-start; gap: 9px; border: 1px solid var(--nx-border); border-radius: 11px; padding: 10px 12px; background: color-mix(in oklab, var(--nx-panel-2) 50%, transparent); color: var(--nx-muted); font-size: 11px; line-height: 1.55; }
.nx-callout .nx-icon { margin-top: 2px; color: var(--nx-accent); flex: 0 0 auto; }
.nx-callout.nx-warning { border-color: color-mix(in oklab, var(--nx-warning) 30%, var(--nx-border)); background: color-mix(in oklab, var(--nx-warning) 6%, var(--nx-panel)); }
.nx-callout.nx-warning .nx-icon { color: var(--nx-warning); }
.nx-callout.nx-error { border-color: color-mix(in oklab, var(--nx-error) 30%, var(--nx-border)); background: color-mix(in oklab, var(--nx-error) 6%, var(--nx-panel)); }
.nx-callout.nx-error .nx-icon { color: var(--nx-error); }
.nx-bars { display: flex; align-items: flex-end; gap: 10px; height: 108px; padding: 6px 2px 0; border-bottom: 1px solid var(--nx-border); }
.nx-bar-col { flex: 1; min-width: 22px; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; }
.nx-bar-track { width: 100%; height: 68px; display: flex; align-items: flex-end; justify-content: center; }
.nx-bar { width: min(24px, 62%); min-height: 3px; border-radius: 5px 5px 2px 2px; background: linear-gradient(180deg, var(--nx-violet), var(--nx-accent)); opacity: .9; transition: height .4s var(--nx-ease); }
.nx-bar-label { color: var(--nx-muted); font-size: 9.5px; }
.nx-table-wrap { overflow: auto; border: 1px solid var(--nx-border); border-radius: 11px; }
.nx-table { width: 100%; border-collapse: collapse; min-width: 620px; }
.nx-table th { text-align: left; padding: 8px 10px; color: var(--nx-muted); font-size: 9.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; border-bottom: 1px solid var(--nx-border); background: color-mix(in oklab, var(--nx-panel-2) 42%, transparent); white-space: nowrap; }
.nx-table td { padding: 9px 10px; border-bottom: 1px solid var(--nx-border); font-size: 11px; vertical-align: middle; }
.nx-table tr:last-child td { border-bottom: 0; }
.nx-table td.nx-num { text-align: right; font-variant-numeric: tabular-nums; }
.nx-fail-row { padding: 9px 0; border-top: 1px solid var(--nx-border); font-size: 11px; }
.nx-fail-row:first-child { border-top: 0; padding-top: 0; }
.nx-fail-message { color: var(--nx-error); margin-top: 3px; overflow-wrap: anywhere; font-size: 10.5px; }
.nx-suggestion { display: flex; gap: 9px; padding: 10px 0; border-top: 1px solid var(--nx-border); color: var(--nx-muted); font-size: 11px; line-height: 1.55; }
.nx-suggestion:first-child { border-top: 0; padding-top: 0; }
.nx-suggestion .nx-icon { color: var(--nx-accent); margin-top: 1px; }
.nx-statusbar { flex: 0 0 auto; display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding: 6px 18px; border-top: 1px solid var(--nx-border); background: color-mix(in oklab, var(--nx-bg) 78%, transparent); color: var(--nx-muted); font-size: 10px; }
.nx-statusbar b { color: var(--nx-text); font-weight: 600; }
.nx-status-spacer { flex: 1; }
.nx-toasts { position: fixed; right: 20px; bottom: 24px; z-index: 6100; display: flex; flex-direction: column; gap: 8px; width: min(380px, calc(100vw - 32px)); pointer-events: none; }
.nx-toast { pointer-events: auto; display: flex; align-items: flex-start; gap: 9px; border: 1px solid var(--nx-border-strong); border-left: 2px solid var(--nx-accent); border-radius: 11px; padding: 10px 11px; background: var(--nx-overlay); color: var(--nx-text); font-size: 11.5px; line-height: 1.5; box-shadow: var(--nx-shadow); backdrop-filter: blur(18px); animation: nx-toast-in .22s var(--nx-ease); }
.nx-toast[data-kind="error"] { border-left-color: var(--nx-error); }
.nx-toast[data-kind="success"] { border-left-color: var(--nx-success); }
.nx-toast .nx-icon { margin-top: 1px; color: var(--nx-accent); }
.nx-toast[data-kind="error"] .nx-icon { color: var(--nx-error); }
.nx-toast[data-kind="success"] .nx-icon { color: var(--nx-success); }
.nx-toast button { margin-left: auto; border: 0; background: transparent; color: var(--nx-muted); cursor: pointer; padding: 0 2px; }
@keyframes nx-toast-in { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
.nx-modal-backdrop { position: fixed; inset: 0; z-index: 5050; display: flex; align-items: center; justify-content: center; padding: 22px; background: color-mix(in oklab, var(--nx-bg) 68%, transparent); backdrop-filter: blur(9px); -webkit-backdrop-filter: blur(9px); animation: nx-fade-in .18s ease; }
.nx-modal { width: min(760px, 100%); max-height: calc(100vh - 44px); display: flex; flex-direction: column; border: 1px solid var(--nx-border-strong); border-radius: 19px; background: var(--nx-overlay); box-shadow: var(--nx-shadow); overflow: hidden; animation: nx-modal-in .22s var(--nx-ease); }
.nx-modal.nx-modal-wide { width: min(860px, 100%); }
.nx-modal.nx-modal-small { width: min(480px, 100%); }
.nx-modal-head { display: flex; align-items: flex-start; gap: 14px; padding: 20px 22px 15px; border-bottom: 1px solid var(--nx-border); }
.nx-modal-title { margin: 0; font-size: 17px; font-weight: 650; letter-spacing: -.025em; }
.nx-modal-sub { margin: 5px 0 0; color: var(--nx-muted); font-size: 11px; line-height: 1.5; }
.nx-modal-body { padding: 18px 22px; overflow: auto; min-height: 0; }
.nx-modal-foot { display: flex; align-items: center; justify-content: flex-end; gap: 8px; flex-wrap: wrap; padding: 13px 22px; border-top: 1px solid var(--nx-border); background: color-mix(in oklab, var(--nx-bg) 25%, transparent); }
.nx-modal-error { margin-top: 12px; }
@keyframes nx-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes nx-modal-in { from { opacity: 0; transform: translateY(10px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
.nx-palette { position: fixed; inset: 0; z-index: 6000; display: flex; align-items: flex-start; justify-content: center; padding: min(16vh, 150px) 18px 24px; background: color-mix(in oklab, var(--dsw-alias-bg-base) 62%, transparent); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); animation: nx-fade-in .16s ease; }
.nx-palette-box { width: min(670px, 100%); max-height: min(620px, calc(100vh - 130px)); display: flex; flex-direction: column; border: 1px solid var(--dsw-alias-border-l2); border-radius: 17px; background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); box-shadow: 0 28px 90px color-mix(in oklab, var(--dsw-alias-bg-base) 78%, transparent); overflow: hidden; animation: nx-modal-in .2s var(--nx-ease); font-family: inherit; font-size: 13px; }
.nx-palette-search { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.nx-palette-search .nx-icon { color: var(--dsw-alias-label-secondary); }
.nx-palette-input { width: 100%; border: 0; outline: none; background: transparent; color: var(--dsw-alias-label-primary); font-size: 15px; font-family: inherit; }
.nx-palette-input::placeholder { color: var(--dsw-alias-label-secondary); }
.nx-palette-list { overflow: auto; padding: 8px; flex: 1; min-height: 0; max-height: 430px; }
.nx-palette-group { padding: 8px 10px 5px; color: var(--dsw-alias-label-secondary); font-size: 9.5px; font-weight: 700; letter-spacing: .15em; text-transform: uppercase; }
.nx-palette-item { display: flex; align-items: center; gap: 10px; width: 100%; border: 1px solid transparent; border-radius: 10px; background: transparent; color: var(--dsw-alias-label-primary); padding: 9px 10px; text-align: left; cursor: pointer; }
.nx-palette-item[data-active="true"] { border-color: color-mix(in oklab, var(--dsw-alias-brand-primary) 38%, var(--dsw-alias-border-l1)); background: color-mix(in oklab, var(--dsw-alias-brand-primary) 15%, transparent); }
.nx-palette-item-icon { width: 27px; height: 27px; display: grid; place-items: center; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); flex: 0 0 auto; }
.nx-palette-item[data-active="true"] .nx-palette-item-icon { color: var(--dsw-alias-brand-primary); border-color: color-mix(in oklab, var(--dsw-alias-brand-primary) 34%, var(--dsw-alias-border-l1)); }
.nx-palette-item-body { flex: 1; min-width: 0; }
.nx-palette-item-label { font-size: 12px; font-weight: 550; }
.nx-palette-item-desc { margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 10px; }
.nx-palette-recent { color: var(--dsw-alias-brand-primary); font-size: 9.5px; }
.nx-palette-empty { padding: 38px 16px; text-align: center; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.nx-palette-foot { display: flex; align-items: center; gap: 12px; padding: 8px 16px; border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 10px; }
.nx-palette-foot span { display: inline-flex; align-items: center; gap: 5px; }
.nx-spinner { width: 14px; height: 14px; border: 2px solid color-mix(in oklab, var(--nx-muted) 40%, transparent); border-top-color: var(--nx-accent); border-radius: 50%; animation: nx-spin .8s linear infinite; display: inline-block; }
@keyframes nx-spin { to { transform: rotate(360deg); } }
@media (max-width: 1100px) {
  .nx-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .nx-grid-main { grid-template-columns: 1fr; }
  .nx-span-2 { grid-column: auto; }
  .nx-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 880px) {
  .nx-shell { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); }
  .nx-rail { flex-direction: row; flex-wrap: nowrap; overflow-x: auto; border-right: 0; border-bottom: 1px solid var(--nx-border); padding: 8px 10px; gap: 4px; }
  .nx-rail-label, .nx-rail-foot { display: none; }
  .nx-nav { width: auto; flex: 0 0 auto; padding: 7px 10px; }
  .nx-nav-hint { display: none; }
  .nx-content { padding: 22px 18px 32px; }
  .nx-grid-2, .nx-grid-3 { grid-template-columns: 1fr; }
  .nx-form-grid { grid-template-columns: 1fr; }
  .nx-topbar { padding: 9px 14px; }
  .nx-top-action { min-width: 0; }
  .nx-top-action span { display: none; }
  .nx-topbar .nx-hide-mobile { display: none; }
}
@media (max-width: 620px) {
  .nx-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
  .nx-card { padding: 14px; }
  .nx-content { padding: 18px 13px 28px; }
  .nx-hero-title { font-size: 27px; }
  .nx-hero { align-items: flex-start; }
  .nx-section-head { align-items: flex-start; }
  .nx-topbar { gap: 8px; }
  .nx-brand { min-width: 0; }
  .nx-brand-sub { display: none; }
  .nx-modal-backdrop { padding: 9px; }
  .nx-modal { max-height: calc(100vh - 18px); border-radius: 15px; }
  .nx-modal-head, .nx-modal-body, .nx-modal-foot { padding-left: 16px; padding-right: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-next *, .dsh-next *::before, .dsh-next *::after, .nx-palette, .nx-palette-box { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; scroll-behavior: auto !important; }
}
/* Evolution 2.0 — operations deck, network map and shared micro-surfaces */
.nx-command-deck { position: relative; overflow: hidden; border: 1px solid var(--nx-border); border-radius: 22px; padding: 25px 27px; background: linear-gradient(135deg, color-mix(in oklab, var(--nx-violet) 10%, var(--nx-panel)), color-mix(in oklab, var(--nx-panel) 92%, var(--nx-bg)) 58%, color-mix(in oklab, var(--nx-cyan) 5%, var(--nx-panel))); box-shadow: 0 20px 55px color-mix(in oklab, var(--nx-bg) 62%, transparent); }
.nx-command-deck::before { content: ""; position: absolute; width: 420px; height: 420px; right: -110px; top: -230px; border-radius: 50%; background: radial-gradient(circle, color-mix(in oklab, var(--nx-violet) 25%, transparent), transparent 68%); filter: blur(12px); pointer-events: none; }
.nx-command-deck > * { position: relative; z-index: 1; }
.nx-command-deck .nx-hero { align-items: center; }
.nx-command-deck .nx-hero-title { font-size: clamp(27px, 3.4vw, 43px); max-width: 830px; }
.nx-deck-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 15px; }
.nx-quick-strip { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; margin-top: 19px; }
.nx-quick-action { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 10px 10px; border: 1px solid var(--nx-border); border-radius: 11px; background: color-mix(in oklab, var(--nx-panel-2) 78%, transparent); color: var(--nx-text); text-align: left; cursor: pointer; font-size: 11px; font-weight: 600; transition: transform .18s var(--nx-ease), border-color .18s var(--nx-ease), background .18s var(--nx-ease); }
.nx-quick-action:hover { border-color: var(--nx-accent-border); background: var(--nx-accent-soft); transform: translateY(-1px); }
.nx-quick-action .nx-icon { color: var(--nx-accent); flex: 0 0 auto; }
.nx-quick-action small { display: block; margin-top: 2px; color: var(--nx-muted); font-size: 9.5px; font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-quick-action-copy { min-width: 0; }
.nx-ops-grid { display: grid; grid-template-columns: minmax(0, 1.38fr) minmax(290px, .82fr); gap: 14px; align-items: start; }
.nx-ops-stack { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.nx-panel { min-width: 0; border: 1px solid var(--nx-border); border-radius: 14px; padding: 17px; background: color-mix(in oklab, var(--nx-panel) 83%, transparent); box-shadow: 0 10px 28px color-mix(in oklab, var(--nx-bg) 50%, transparent); }
.nx-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.nx-panel-title { margin: 0; display: flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 650; letter-spacing: -.01em; }
.nx-panel-title .nx-icon { color: var(--nx-accent); }
.nx-panel-sub { margin: 4px 0 0; color: var(--nx-muted); font-size: 10.5px; line-height: 1.5; }
.nx-live-lane { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-top: 1px solid var(--nx-border); }
.nx-live-lane:first-child { border-top: 0; padding-top: 0; }
.nx-live-lane-copy { flex: 1; min-width: 0; }
.nx-live-lane-name { font-size: 11.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-live-lane-sub { margin-top: 2px; color: var(--nx-muted); font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-quiet-empty { display: flex; align-items: center; gap: 8px; padding: 10px 11px; border: 1px dashed var(--nx-border); border-radius: 10px; color: var(--nx-muted); font-size: 10.5px; line-height: 1.5; }
.nx-quiet-empty .nx-icon { color: var(--nx-accent); flex: 0 0 auto; }
.nx-health-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; margin-bottom: 11px; }
.nx-health-stat { border: 1px solid var(--nx-border); border-radius: 10px; padding: 9px; background: color-mix(in oklab, var(--nx-panel-2) 46%, transparent); }
.nx-health-stat strong { display: block; font-size: 20px; font-weight: 650; letter-spacing: -.04em; line-height: 1; }
.nx-health-stat span { display: block; margin-top: 4px; color: var(--nx-muted); font-size: 9.5px; }
.nx-health-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; font-size: 10.5px; }
.nx-health-row .nx-grow { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-approval-block { display: flex; flex-direction: column; gap: 7px; padding-top: 10px; margin-top: 10px; border-top: 1px solid var(--nx-border); }
.nx-approval-block:first-of-type { border-top: 0; margin-top: 0; padding-top: 0; }
.nx-approval-title { margin: 0; font-size: 11.5px; font-weight: 600; line-height: 1.45; }
.nx-approval-meta { margin-top: 3px; color: var(--nx-muted); font-size: 10px; }
.nx-list-row { display: flex; align-items: center; gap: 9px; width: 100%; min-width: 0; padding: 8px 0; border: 0; border-top: 1px solid var(--nx-border); background: transparent; color: inherit; text-align: left; cursor: pointer; }
.nx-list-row:first-child { border-top: 0; padding-top: 0; }
.nx-list-row:last-child { padding-bottom: 0; }
.nx-list-row:hover .nx-list-row-title { color: var(--nx-accent); }
.nx-list-row-title { font-size: 11.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-list-row-sub { margin-top: 2px; color: var(--nx-muted); font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-usage-row { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-top: 1px solid var(--nx-border); }
.nx-usage-row:first-child { border-top: 0; padding-top: 0; }
.nx-usage-copy { flex: 1; min-width: 0; }
.nx-usage-name { font-size: 11px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-usage-meta { margin-top: 3px; color: var(--nx-muted); font-size: 9.5px; }
.nx-usage-track { height: 4px; margin-top: 5px; border-radius: 99px; overflow: hidden; background: color-mix(in oklab, var(--nx-text) 8%, transparent); }
.nx-usage-track > span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--nx-accent), var(--nx-violet)); opacity: .8; }
.nx-usage-value { flex: 0 0 auto; color: var(--nx-muted); font-size: 10px; font-variant-numeric: tabular-nums; text-align: right; }
.nx-overview-onboarding { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.35fr); gap: 16px; align-items: start; }
.nx-onboarding-copy h2 { margin: 0 0 6px; font-size: 17px; letter-spacing: -.025em; }
.nx-onboarding-copy p { margin: 0; color: var(--nx-muted); font-size: 11.5px; line-height: 1.6; }
.nx-onboarding-steps { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 11px; }
.nx-suggest-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.nx-suggestion-card { display: flex; flex-direction: column; align-items: flex-start; gap: 7px; width: 100%; min-height: 126px; border: 1px solid var(--nx-border); border-radius: 12px; padding: 11px; color: inherit; text-align: left; cursor: pointer; background: color-mix(in oklab, var(--nx-panel-2) 48%, transparent); transition: border-color .18s var(--nx-ease), background .18s var(--nx-ease), transform .18s var(--nx-ease); }
.nx-suggestion-card:hover { border-color: var(--nx-accent-border); background: var(--nx-accent-soft); transform: translateY(-1px); }
.nx-suggestion-card strong { font-size: 11.5px; font-weight: 600; line-height: 1.45; }
.nx-suggestion-card span { color: var(--nx-muted); font-size: 10.5px; line-height: 1.5; }
.nx-suggestion-card .nx-icon { margin-top: auto; color: var(--nx-accent); }
.nx-skeleton { border-radius: 8px; background: linear-gradient(90deg, color-mix(in oklab, var(--nx-text) 7%, transparent) 25%, color-mix(in oklab, var(--nx-text) 12%, transparent) 45%, color-mix(in oklab, var(--nx-text) 7%, transparent) 65%); background-size: 200% 100%; animation: nx-shimmer 1.4s linear infinite; }
@keyframes nx-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
.nx-skeleton-stack { width: min(760px, 80%); display: flex; flex-direction: column; gap: 10px; }
.nx-network-grid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(300px, .8fr); gap: 14px; align-items: start; }
.nx-network-canvas { position: relative; min-width: 0; min-height: 500px; border: 1px solid var(--nx-border); border-radius: 16px; overflow: hidden; background: radial-gradient(560px 360px at 50% 44%, color-mix(in oklab, var(--nx-violet) 10%, transparent), transparent 72%), color-mix(in oklab, var(--nx-panel) 76%, transparent); }
.nx-network-canvas::after { content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .26; background-image: linear-gradient(color-mix(in oklab, var(--nx-text) 12%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in oklab, var(--nx-text) 12%, transparent) 1px, transparent 1px); background-size: 32px 32px; mask-image: radial-gradient(circle at 50% 50%, #000, transparent 78%); }
.nx-network-svg { position: relative; z-index: 1; display: block; width: 100%; height: auto; }
.nx-network-edge { fill: none; stroke: var(--nx-border-strong); stroke-width: 1.3; opacity: .8; transition: stroke .2s var(--nx-ease), opacity .2s var(--nx-ease); }
.nx-network-edge[data-active="true"] { stroke: var(--nx-accent); stroke-width: 1.8; stroke-dasharray: 5 7; animation: nx-network-flow 1.3s linear infinite; opacity: 1; filter: drop-shadow(0 0 5px color-mix(in oklab, var(--nx-accent) 50%, transparent)); }
.nx-network-edge[data-status="error"] { stroke: var(--nx-error); opacity: .72; }
.nx-network-edge[data-selected="true"] { stroke: var(--nx-violet); opacity: 1; }
@keyframes nx-network-flow { to { stroke-dashoffset: -24; } }
.nx-network-node { cursor: pointer; outline: none; }
.nx-network-node:focus-visible .nx-node-shell { stroke: var(--nx-accent); stroke-width: 2.5; }
.nx-network-node:hover .nx-node-shell { stroke: var(--nx-accent); }
.nx-node-shell { fill: var(--nx-panel-2); stroke: var(--nx-border-strong); stroke-width: 1.2; transition: stroke .18s var(--nx-ease), fill .18s var(--nx-ease); }
.nx-network-node[data-state="ready"] .nx-node-shell { stroke: color-mix(in oklab, var(--nx-success) 42%, var(--nx-border-strong)); }
.nx-network-node[data-state="running"] .nx-node-shell { fill: color-mix(in oklab, var(--nx-accent) 11%, var(--nx-panel-2)); stroke: var(--nx-accent); }
.nx-network-node[data-state="error"] .nx-node-shell { stroke: var(--nx-error); }
.nx-network-node[data-selected="true"] .nx-node-shell { fill: color-mix(in oklab, var(--nx-violet) 14%, var(--nx-panel-2)); stroke: var(--nx-violet); stroke-width: 2; }
.nx-network-root[data-role="orchestrator"] .nx-node-shell { fill: color-mix(in oklab, var(--nx-violet) 14%, var(--nx-panel)); stroke: var(--nx-accent-border); stroke-width: 1.4; }
.nx-network-root[data-role="task"] .nx-node-shell { fill: var(--nx-panel); stroke: var(--nx-border-strong); }
.nx-network-node[data-state="queued"] .nx-node-shell { stroke-dasharray: 4 3; }
.nx-node-label { fill: var(--nx-text); font-size: 10px; font-weight: 600; text-anchor: middle; pointer-events: none; }
.nx-node-meta { fill: var(--nx-muted); font-size: 8px; text-anchor: middle; pointer-events: none; }
.nx-network-legend { display: flex; flex-wrap: wrap; gap: 12px; padding: 10px 4px 0; color: var(--nx-muted); font-size: 9.5px; }
.nx-network-legend span { display: inline-flex; align-items: center; gap: 5px; }
.nx-legend-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--nx-muted); }
.nx-legend-dot[data-kind="running"] { background: var(--nx-accent); }
.nx-legend-dot[data-kind="ready"] { background: var(--nx-success); }
.nx-legend-dot[data-kind="error"] { background: var(--nx-error); }
.nx-inspector { display: flex; flex-direction: column; gap: 12px; }
.nx-inspector-head { display: flex; align-items: flex-start; gap: 10px; }
.nx-inspector-title { margin: 0; font-size: 15px; font-weight: 650; letter-spacing: -.02em; }
.nx-inspector-sub { margin: 4px 0 0; color: var(--nx-muted); font-size: 10.5px; line-height: 1.5; }
.nx-step-list { display: flex; flex-direction: column; gap: 7px; }
.nx-step-row { display: grid; grid-template-columns: 10px minmax(0, 1fr) auto; gap: 8px; align-items: start; padding: 8px 0; border-top: 1px solid var(--nx-border); }
.nx-step-row:first-child { border-top: 0; padding-top: 0; }
.nx-step-mark { width: 7px; height: 7px; margin-top: 4px; border-radius: 50%; background: var(--nx-muted); box-shadow: 0 0 0 2px var(--nx-panel-2); }
.nx-step-mark[data-status="running"] { background: var(--nx-accent); box-shadow: 0 0 0 3px var(--nx-accent-soft); animation: nx-pulse 1.4s ease-in-out infinite; }
.nx-step-mark[data-status="completed"] { background: var(--nx-success); }
.nx-step-mark[data-status="error"] { background: var(--nx-error); }
.nx-step-title { font-size: 11px; font-weight: 600; }
.nx-step-meta { margin-top: 2px; color: var(--nx-muted); font-size: 9.5px; line-height: 1.45; overflow-wrap: anywhere; }
.nx-session-row { display: flex; align-items: center; gap: 9px; padding: 10px 0; border-top: 1px solid var(--nx-border); }
.nx-session-row:first-child { border-top: 0; padding-top: 0; }
.nx-session-row-main { flex: 1; min-width: 0; }
.nx-session-task { font-size: 11.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-session-meta { margin-top: 3px; color: var(--nx-muted); font-size: 9.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-integration-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; }
.nx-integration-card { display: flex; flex-direction: column; gap: 9px; border: 1px solid var(--nx-border); border-radius: 13px; padding: 14px; background: color-mix(in oklab, var(--nx-panel-2) 36%, transparent); }
.nx-integration-card[data-status="planned"] { opacity: .72; border-style: dashed; }
.nx-integration-title { margin: 0; font-size: 12px; font-weight: 650; }
.nx-integration-desc { color: var(--nx-muted); font-size: 10.5px; line-height: 1.55; }
.nx-feature-list { display: flex; flex-wrap: wrap; gap: 4px; }
.nx-integration-card .nx-callout { padding: 8px 9px; font-size: 10px; }
.nx-side-diff { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 7px; }
.nx-side-diff-col { min-width: 0; }
.nx-side-diff-label { margin-bottom: 3px; color: var(--nx-muted); font-size: 9px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.nx-diff-lines.nx-diff-plain .nx-diff-line::before { content: none; }
.nx-side-diff .nx-diff-lines { max-height: 220px; }
.nx-diff-plain.nx-diff-remove, .nx-diff-plain.nx-diff-add { background: color-mix(in oklab, var(--nx-panel-2) 66%, transparent); }
.nx-tool-calls { margin: 0 10px 10px; border: 1px solid var(--nx-border); border-radius: 10px; overflow: hidden; background: color-mix(in oklab, var(--nx-panel-2) 48%, transparent); }
.nx-tool-calls-summary { display: flex; align-items: center; gap: 6px; padding: 8px 10px; cursor: pointer; list-style: none; color: var(--nx-text); font-size: 10.5px; font-weight: 650; }
.nx-tool-calls-summary::-webkit-details-marker { display: none; }
.nx-tool-call-list { display: flex; flex-direction: column; gap: 6px; padding: 0 9px 9px; }
.nx-tool-call { border: 1px solid var(--nx-border); border-radius: 8px; background: var(--nx-panel); overflow: hidden; }
.nx-tool-call-head { display: flex; align-items: center; gap: 6px; min-width: 0; padding: 7px 8px; cursor: pointer; list-style: none; }
.nx-tool-call-head::-webkit-details-marker { display: none; }
.nx-tool-call-head::before { content: '›'; color: var(--nx-muted); font-size: 13px; line-height: 1; }
.nx-tool-call[open] > .nx-tool-call-head::before { content: '⌄'; }
.nx-tool-call-name { color: var(--nx-text); font-size: 10.5px; font-weight: 650; overflow: hidden; text-overflow: ellipsis; }
.nx-tool-call-id { max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nx-tool-call-body { display: flex; flex-direction: column; gap: 5px; border-top: 1px solid var(--nx-border); padding: 8px 9px 10px; }
.nx-tool-call-label { margin-top: 3px; color: var(--nx-muted); font-size: 8.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.nx-tool-call-pre { max-height: 150px; margin: 0; overflow: auto; border: 1px solid var(--nx-border); border-radius: 6px; padding: 7px 8px; background: var(--nx-panel-2); color: var(--nx-text-soft); font-family: var(--nx-mono); font-size: 9.5px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.nx-tool-call-result { color: var(--nx-text-soft); font-size: 10px; line-height: 1.55; overflow-wrap: anywhere; }
.nx-tool-call-error { border-radius: 6px; padding: 6px 8px; background: color-mix(in oklab, var(--nx-red) 12%, transparent); color: var(--nx-red); font-size: 10px; line-height: 1.5; overflow-wrap: anywhere; }
@media (max-width: 1100px) {
  .nx-quick-strip { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .nx-network-grid { grid-template-columns: 1fr; }
  .nx-overview-onboarding { grid-template-columns: 1fr; }
  .nx-suggest-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 880px) {
  .nx-ops-grid { grid-template-columns: 1fr; }
  .nx-integration-grid { grid-template-columns: 1fr; }
  .nx-side-diff { grid-template-columns: 1fr; }
}
@media (max-width: 620px) {
  .nx-quick-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .nx-suggest-grid { grid-template-columns: 1fr; }
  .nx-command-deck { padding: 19px 17px; border-radius: 18px; }
  .nx-network-canvas { min-height: 380px; }
}
html[data-platform='darwin'] .dsh-next .nx-topbar {
  padding-top: calc(11px + var(--dsh-frame-top-clearance, 0px));
  padding-left: calc(20px + var(--dsh-frame-leading-clearance, 0px));
}
`

    class NextApiError extends Error {
      constructor(message, status, code, details) {
        super(message)
        this.name = 'NextApiError'
        this.status = status
        this.code = code
        this.details = details
      }
    }

    async function apiRequest(path, options = {}) {
      const method = options.method || 'GET'
      const init = {
        method,
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      }
      if (method !== 'GET' && method !== 'HEAD') {
        init.headers['content-type'] = 'application/json'
        init.headers['x-dsh-next'] = '1'
        init.body = JSON.stringify(options.body ?? {})
      }
      let response
      try {
        response = await fetch(`/next-api${path}`, init)
      } catch (error) {
        throw new NextApiError('Could not reach the Next service. Check that the DSH Host is running.', 0, 'network')
      }
      let payload = null
      const raw = await response.text()
      if (raw) {
        try { payload = JSON.parse(raw) } catch {
          throw new NextApiError(`The Next service returned an unexpected response (${response.status}).`, response.status, 'invalid-response')
        }
      }
      if (!response.ok) {
        throw new NextApiError(
          payload?.error?.message || `Request failed (${response.status}).`,
          response.status,
          payload?.error?.code || 'request-failed',
          payload?.error?.details,
        )
      }
      return payload
    }

    function fuzzyScore(query, text) {
      const needle = query.toLowerCase().replace(/\s+/g, '')
      const haystack = String(text || '').toLowerCase()
      if (!needle) return 0
      if (haystack === needle) return 1000
      if (haystack.startsWith(needle)) return 600 + (haystack.length - needle.length < 20 ? 60 : 0)
      if (haystack.includes(needle)) return 350 + Math.max(0, 40 - haystack.indexOf(needle))
      let score = 0
      let cursor = 0
      let previous = -2
      for (const character of needle) {
        const found = haystack.indexOf(character, cursor)
        if (found < 0) return -1
        score += 5
        if (found === previous + 1) score += 8
        if (found === 0 || /[\s\-_./]/.test(haystack[found - 1] || '')) score += 5
        previous = found
        cursor = found + 1
      }
      return score
    }

    function appendTextWithBreaks(output, value, keyPrefix) {
      const lines = String(value || '').split('\n')
      lines.forEach((line, index) => {
        if (index > 0) output.push(h('br', { key: `${keyPrefix}-br-${index}` }))
        if (line) output.push(line)
      })
    }

    function renderInline(text, keyPrefix) {
      const output = []
      const source = String(text || '')
      const pattern = /(`[^`\n]+`|\*\*[^*\n]+\*\*)/g
      let lastIndex = 0
      let match
      let tokenIndex = 0
      while ((match = pattern.exec(source)) !== null) {
        appendTextWithBreaks(output, source.slice(lastIndex, match.index), `${keyPrefix}-t-${tokenIndex}`)
        const token = match[0]
        if (token.startsWith('`')) {
          output.push(h('code', { key: `${keyPrefix}-c-${tokenIndex}` }, token.slice(1, -1)))
        } else {
          output.push(h('strong', { key: `${keyPrefix}-b-${tokenIndex}` }, renderInline(token.slice(2, -2), `${keyPrefix}-b-${tokenIndex}`)))
        }
        lastIndex = match.index + token.length
        tokenIndex++
      }
      appendTextWithBreaks(output, source.slice(lastIndex), `${keyPrefix}-tail`)
      return output
    }

    function parseMarkdownBlocks(source) {
      const lines = String(source || '').split(/\r?\n/)
      const blocks = []
      let paragraph = []
      let index = 0
      const flush = () => {
        if (paragraph.length > 0) {
          blocks.push({ type: 'paragraph', text: paragraph.join('\n') })
          paragraph = []
        }
      }
      while (index < lines.length) {
        const line = lines[index]
        if (/^```/.test(line.trim())) {
          flush()
          const language = line.trim().slice(3).trim()
          const code = []
          index++
          while (index < lines.length && !/^```/.test(lines[index].trim())) {
            code.push(lines[index])
            index++
          }
          if (index < lines.length) index++
          blocks.push({ type: 'code', language, text: code.join('\n') })
          continue
        }
        const heading = /^(#{1,4})\s+(.*)$/.exec(line)
        if (heading) {
          flush()
          blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] })
          index++
          continue
        }
        if (/^\s*[-*]\s+/.test(line)) {
          flush()
          const items = []
          while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) {
            items.push(lines[index].replace(/^\s*[-*]\s+/, ''))
            index++
          }
          blocks.push({ type: 'list', ordered: false, items })
          continue
        }
        if (/^\s*\d+\.\s+/.test(line)) {
          flush()
          const items = []
          while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) {
            items.push(lines[index].replace(/^\s*\d+\.\s+/, ''))
            index++
          }
          blocks.push({ type: 'list', ordered: true, items })
          continue
        }
        if (/^>\s?/.test(line)) {
          flush()
          const quote = []
          while (index < lines.length && /^>\s?/.test(lines[index])) {
            quote.push(lines[index].replace(/^>\s?/, ''))
            index++
          }
          blocks.push({ type: 'quote', text: quote.join('\n') })
          continue
        }
        if (line.trim() === '') {
          flush()
          index++
          continue
        }
        paragraph.push(line)
        index++
      }
      flush()
      return blocks
    }

    function CodeBlock({ text, language }) {
      const [copyState, setCopyState] = useState('idle')
      const copy = async () => {
        try {
          if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
          await navigator.clipboard.writeText(text)
          setCopyState('copied')
        } catch {
          setCopyState('failed')
        }
        setTimeout(() => setCopyState('idle'), 1800)
      }
      return h('div', { className: 'nx-code' },
        h('div', { className: 'nx-code-head' },
          h('span', null, language || 'code'),
          h('button', { type: 'button', className: 'nx-code-copy', onClick: copy, 'aria-label': 'Copy code' },
            h(Icon, { name: 'copy', size: 12 }), copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy')),
        h('pre', null, h('code', null, text)))
    }

    function MarkdownLite({ text, className }) {
      const blocks = useMemo(() => parseMarkdownBlocks(text), [text])
      return h('div', { className: cx('nx-markdown', className) }, blocks.map((block, index) => {
        if (block.type === 'code') return h(CodeBlock, { key: index, text: block.text, language: block.language })
        if (block.type === 'heading') return h(`h${Math.min(4, block.level)}`, { key: index }, renderInline(block.text, `h-${index}`))
        if (block.type === 'list') return h(block.ordered ? 'ol' : 'ul', { key: index }, block.items.map((item, itemIndex) => h('li', { key: itemIndex }, renderInline(item, `li-${index}-${itemIndex}`))))
        if (block.type === 'quote') return h('blockquote', { key: index, className: 'nx-callout' }, h('span', null, renderInline(block.text, `q-${index}`)))
        return h('p', { key: index }, renderInline(block.text, `p-${index}`))
      }))
    }

    const AppContext = createContext(null)
    function useApp() {
      const value = useContext(AppContext)
      if (!value) throw new Error('DSH Next view mounted outside its app context')
      return value
    }

    function Btn({ children, icon, iconRight, variant, small, className, type = 'button', ...rest }) {
      return h('button', {
        type, className: cx('nx-btn', variant ? `nx-${variant}` : null, small ? 'nx-small' : null, className), ...rest,
      },
      icon ? h(Icon, { name: icon, size: small ? 13 : 15 }) : null,
      children,
      iconRight ? h(Icon, { name: iconRight, size: small ? 13 : 15 }) : null)
    }

    function Badge({ tone, children, dot = false }) {
      return h('span', { className: 'nx-badge', 'data-tone': tone || 'neutral' }, dot ? h('span', { className: 'nx-badge-dot' }) : null, children)
    }

    function StatusBadge({ status }) {
      return h(Badge, { tone: STATUS_TONE[status] || 'neutral', dot: status === 'running' }, STATUS_LABEL[status] || status)
    }

    function Avatar({ name, role, size = 'md' }) {
      return h('span', {
        className: cx('nx-avatar', size === 'sm' ? 'nx-avatar-sm' : null),
        'data-tone': ROLE_TONE[role?.id] || 'accent',
        title: name,
        'aria-hidden': true,
      }, role?.code || getInitials(name))
    }

    function HealthDot({ state }) {
      return h('span', { className: 'nx-health-dot', 'data-state': state || 'disabled', 'aria-hidden': true })
    }

    function Spinner() {
      return h('span', { className: 'nx-spinner', 'aria-hidden': true })
    }

    function EmptyState({ icon = 'spark', title, description, action }) {
      return h('div', { className: 'nx-empty' },
        h('span', { className: 'nx-empty-icon' }, h(Icon, { name: icon, size: 18 })),
        h('strong', null, title),
        description ? h('span', null, description) : null,
        action || null)
    }

    function PanelHeader({ kicker, title, description, actions, tone }) {
      return h('header', { className: 'nx-hero' },
        h('div', { className: 'nx-hero-copy' },
          kicker ? h('div', { className: cx('nx-kicker', tone === 'violet' ? 'nx-violet' : null) }, kicker) : null,
          h('h1', { className: 'nx-hero-title' }, title),
          description ? h('p', { className: 'nx-hero-desc' }, description) : null),
        actions ? h('div', { className: 'nx-hero-actions' }, actions) : null)
    }

    function SectionHead({ title, sub, actions }) {
      return h('div', { className: 'nx-section-head' },
        h('div', null,
          h('h2', null, title),
          sub ? h('p', { className: 'nx-card-sub', style: { marginTop: '3px' } }, sub) : null),
        actions || null)
    }

    function associateFieldChild(node, id, describedBy, state) {
      if (node === null || node === undefined || typeof node === 'boolean') return node
      if (Array.isArray(node)) return node.map(child => associateFieldChild(child, id, describedBy, state))
      if (!React.isValidElement(node)) return node
      if (node.type === React.Fragment) {
        return React.cloneElement(node, {}, React.Children.map(node.props.children, child =>
          associateFieldChild(child, id, describedBy, state)))
      }
      if (typeof node.type === 'string' && ['input', 'select', 'textarea'].includes(node.type)) {
        if (state.assigned) return node
        state.assigned = true
        const extra = {}
        if (!node.props.id) extra.id = id
        if (describedBy) {
          extra['aria-describedby'] = [node.props['aria-describedby'], describedBy].filter(Boolean).join(' ') || undefined
        }
        return React.cloneElement(node, extra)
      }
      return node
    }

    function Field({ label, hint, children, wide, className }) {
      const id = React.useId()
      const hintId = `${id}-hint`
      const state = { assigned: false }
      const content = associateFieldChild(children, id, hint ? hintId : null, state)
      return h('div', { className: cx('nx-field', wide ? 'nx-wide' : null, className) },
        label ? h('label', state.assigned ? { htmlFor: id } : null, label) : null,
        content,
        hint ? h('span', { id: hintId, className: 'nx-field-hint' }, hint) : null)
    }

    function Toggle({ checked, onChange, label, disabled = false }) {
      return h('label', { className: 'nx-switch' },
        h('input', { type: 'checkbox', checked, onChange: event => onChange(event.target.checked), disabled }),
        h('span', { className: 'nx-switch-track', 'aria-hidden': true }),
        h('span', null, label))
    }

    function Modal({ title, subtitle, onClose, children, footer, size, 'aria-label': ariaLabel }) {
      const boxRef = useRef(null)
      useEffect(() => {
        const previousFocus = document.activeElement
        const onKey = event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            onClose()
          }
          if (event.key === 'Tab' && boxRef.current) {
            const focusable = [...boxRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])')]
            if (focusable.length === 0) return
            const first = focusable[0]
            const last = focusable[focusable.length - 1]
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault()
              last.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault()
              first.focus()
            }
          }
        }
        window.addEventListener('keydown', onKey, true)
        const timer = setTimeout(() => {
          const target = boxRef.current?.querySelector('input:not([type="checkbox"]):not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled)')
          target?.focus?.()
        }, 30)
        return () => {
          clearTimeout(timer)
          window.removeEventListener('keydown', onKey, true)
          try { previousFocus?.focus?.() } catch {}
        }
      }, [onClose])
      return h('div', {
        className: 'nx-modal-backdrop', role: 'presentation',
        onMouseDown: event => { if (event.target === event.currentTarget) onClose() },
      },
      h('section', {
        className: cx('nx-modal', size === 'wide' ? 'nx-modal-wide' : size === 'small' ? 'nx-modal-small' : null),
        role: 'dialog', 'aria-modal': 'true', 'aria-label': ariaLabel || title, ref: boxRef,
      },
      h('header', { className: 'nx-modal-head' },
        h('div', { className: 'nx-grow' },
          h('h2', { className: 'nx-modal-title' }, title),
          subtitle ? h('p', { className: 'nx-modal-sub' }, subtitle) : null),
        h('button', { type: 'button', className: 'nx-icon-btn', onClick: onClose, 'aria-label': 'Close dialog' }, h(Icon, { name: 'x', size: 17 }))),
      h('div', { className: 'nx-modal-body' }, children),
      footer ? h('footer', { className: 'nx-modal-foot' }, footer) : null))
    }

    function Toasts({ items, dismiss }) {
      if (!items.length) return null
      return h('div', { className: 'nx-toasts', 'aria-live': 'polite', 'aria-atomic': 'false' }, items.map(toast =>
        h('div', { key: toast.id, className: 'nx-toast', 'data-kind': toast.kind, role: toast.kind === 'error' ? 'alert' : 'status' },
          h(Icon, { name: toast.kind === 'error' ? 'alert' : toast.kind === 'success' ? 'check' : 'spark', size: 15 }),
          h('div', { className: 'nx-grow' }, toast.message),
          h('button', { type: 'button', onClick: () => dismiss(toast.id), 'aria-label': 'Dismiss notification' }, h(Icon, { name: 'x', size: 13 })))))
    }

    function TopBar() {
      const app = useApp()
      const { snapshot, t } = app
      const state = snapshot.state
      const runtime = snapshot.runtime
      const projectPath = state.settings.projectPath || ''
      const projectName = projectPath ? projectPath.split(/[\\/]/).filter(Boolean).at(-1) : 'No project'
      const provider = runtime.defaultModel
        ? runtime.dshProviders.find(item => item.id === runtime.defaultModel.provider)
        : null
      const modelText = runtime.defaultModel
        ? `${provider?.name || runtime.defaultModel.provider} · ${runtime.defaultModel.model}`
        : 'No model route'
      return h('header', { className: 'nx-topbar' },
        h('div', { className: 'nx-brand' },
          h(BrandMark, { size: 31 }),
          h('div', { className: 'nx-brand-copy' },
            h('div', { className: 'nx-brand-title' }, 'DSH Next'),
            h('div', { className: 'nx-brand-sub' }, 'Engineering command center'))),
        h('button', {
          type: 'button', className: 'nx-chip nx-hide-mobile', onClick: () => app.setTab('memory'),
          title: projectPath || 'Choose a project',
        }, h(Icon, { name: 'folder', size: 13 }), h('span', { className: 'nx-ellipsis' }, projectName)),
        h('span', { className: 'nx-chip nx-hide-mobile nx-chip-accent', title: modelText },
          h(Icon, { name: 'cpu', size: 13 }), h('span', { className: 'nx-ellipsis' }, modelText)),
        h('div', { className: 'nx-topbar-spacer' }),
        h('button', {
          type: 'button', className: 'nx-top-action', onClick: openPalette,
          'aria-label': t('Search commands') + ' (Ctrl+K)',
        },
        h(Icon, { name: 'search', size: 15 }),
        h('span', null, t('Search commands')),
        h('span', { className: 'nx-kbd' }, 'Ctrl K')),
        h('button', {
          type: 'button', className: 'nx-icon-btn', onClick: () => app.openDialog('settings'),
          'aria-label': t('Workspace settings'), title: t('Workspace settings'),
        }, h(Icon, { name: 'settings', size: 17 })))
    }

    function StatusBar() {
      const app = useApp()
      const { snapshot, t } = app
      const state = snapshot.state
      const runtime = snapshot.runtime
      const active = runtime.activeTaskIds?.length || 0
      const queued = runtime.queuedTaskIds?.length || 0
      const pending = state.proposals.filter(proposal => proposal.status === 'pending').length
      return h('footer', { className: 'nx-statusbar' },
        h('span', { className: 'nx-row', style: { gap: '5px' } }, h(Icon, { name: 'folder', size: 12 }), h('b', null, state.settings.projectPath ? state.settings.projectPath.split(/[\\/]/).filter(Boolean).at(-1) : 'No project')),
        h('span', null, `${state.agents.filter(agent => agent.enabled).length} agents`),
        h('span', null, `${pending} pending review`),
        h('span', { className: 'nx-status-spacer' }),
        h('span', null, `Budget ${formatNumber(state.settings.contextBudgetChars)} chars`),
        h('span', null, `Concurrency ${state.settings.maxConcurrency}`),
        h('span', null, active > 0 ? `${active} active` : queued > 0 ? `${queued} queued` : 'Idle'),
        h('span', { className: 'nx-muted' }, 'DSH Next 0.3'))
    }

    function LoadingState() {
      return h('div', { className: 'nx-loading' },
        h('div', { className: 'nx-loading-mark' }, h(BrandMark, { size: 32 })),
        h('strong', null, 'Opening your command center…'),
        h('span', { className: 'nx-small nx-muted' }, 'Connecting to the local Next service'),
        h('div', { className: 'nx-skeleton-stack', 'aria-hidden': true },
          [62, 100, 74, 46].map((width, index) => h('div', {
            key: index, className: 'nx-skeleton',
            style: { height: index === 0 ? '26px' : index === 3 ? '12px' : '40px', width: `${width}%` },
          }))))
    }

    function ErrorState({ message, onRetry, t }) {
      return h('div', { className: 'nx-card nx-glass', style: { maxWidth: '620px', margin: '48px auto' } },
        h('div', { className: 'nx-row', style: { alignItems: 'flex-start' } },
          h(Icon, { name: 'alert', size: 22 }),
          h('div', { className: 'nx-grow' },
            h('h2', { className: 'nx-card-title' }, 'Next could not load'),
            h('p', { className: 'nx-card-sub' }, message || 'The local service did not answer.'),
            h('div', { style: { marginTop: '13px' } }, h(Btn, { variant: 'primary', icon: 'refresh', onClick: onRetry }, t('Retry'))))))
    }

    function NextWorkspace({ ctx, t, initialSnapshot = null }) {
      const [snapshot, setSnapshot] = useState(initialSnapshot)
      const [loading, setLoading] = useState(!initialSnapshot)
      const [loadError, setLoadError] = useState(null)
      const [pollError, setPollError] = useState(null)
      const [tab, setTabState] = useState(() => {
        try { const stored = window.localStorage.getItem('dsh-next.tab'); return TAB_BY_ID[stored] ? stored : 'overview' } catch { return 'overview' }
      })
      const [working, setWorking] = useState(false)
      const [dialog, setDialog] = useState(null)
      const [toasts, setToasts] = useState([])
      const [focusComposer, setFocusComposer] = useState(0)
      const [focusTaskId, setFocusTaskId] = useState(null)
      const [taskDraft, setTaskDraft] = useState(null)
      const sequenceRef = useRef(0)
      const toastIdRef = useRef(0)

      const dismissToast = useCallback(id => setToasts(current => current.filter(toast => toast.id !== id)), [])
      const notify = useCallback((kind, message) => {
        const id = ++toastIdRef.current
        setToasts(current => [...current.slice(-3), { id, kind, message }])
        setTimeout(() => setToasts(current => current.filter(toast => toast.id !== id)), kind === 'error' ? 6500 : 4200)
      }, [])
      const setTab = useCallback(next => {
        if (!TAB_BY_ID[next]) return
        setTabState(next)
        try { window.localStorage.setItem('dsh-next.tab', next) } catch {}
      }, [])
      const closeDialog = useCallback(() => setDialog(null), [])
      const openDialog = useCallback((type, payload = {}) => setDialog({ type, ...payload }), [])
      const confirm = useCallback(config => setDialog({ type: 'confirm', ...config }), [])
      const focusTask = useCallback(id => {
        setFocusTaskId(id)
        setTab('tasks')
      }, [setTab])
      const startDraft = useCallback(draft => {
        setTaskDraft({ ...(draft || {}), key: `${Date.now()}-${Math.random()}` })
        setFocusComposer(value => value + 1)
        setTab('tasks')
      }, [setTab])
      const clearTaskDraft = useCallback(() => setTaskDraft(null), [])

      const refresh = useCallback(async (options = {}) => {
        const sequence = ++sequenceRef.current
        try {
          const data = await apiRequest('/snapshot')
          setPollError(null)
          if (sequence === sequenceRef.current) {
            setSnapshot(data)
            setLoadError(null)
          }
          return data
        } catch (error) {
          if (!options.quiet) {
            setLoadError(error.message)
            setPollError(null)
          } else {
            setPollError(error.message)
          }
          return null
        } finally {
          if (options.initial) setLoading(false)
        }
      }, [])

      const act = useCallback(async (path, body) => {
        setWorking(true)
        try {
          const data = await apiRequest(path, { method: 'POST', body })
          if (data.snapshot) {
            sequenceRef.current += 1
            setSnapshot(data.snapshot)
            setLoadError(null)
          }
          return data.result
        } catch (error) {
          notify('error', error.message)
          void refresh({ quiet: true })
          throw error
        } finally {
          setWorking(false)
        }
      }, [notify, refresh])

      useEffect(() => { void refresh({ initial: true }) }, [refresh])

      const live = Boolean(snapshot && ((snapshot.runtime.activeTaskIds?.length || 0) + (snapshot.runtime.queuedTaskIds?.length || 0) > 0))
      useEffect(() => {
        if (!live) return undefined
        const timer = setInterval(() => { void refresh({ quiet: true }) }, 1300)
        return () => clearInterval(timer)
      }, [live, refresh])

      const handleIntent = useCallback(intent => {
        takePendingIntent()
        if (!intent || !intent.type) return
        if (intent.type === 'open-tab' && intent.payload?.tab) setTab(intent.payload.tab)
        else if (intent.type === 'new-task') {
          setTab('tasks')
          setFocusComposer(value => value + 1)
        } else if (intent.type === 'new-agent') { setTab('hub'); openDialog('agent', { agent: null }) }
        else if (intent.type === 'new-connection') { setTab('hub'); openDialog('connection', { connection: null }) }
        else if (intent.type === 'new-team') { setTab('tasks'); openDialog('team', { team: null }) }
        else if (intent.type === 'new-memory') { setTab('memory'); openDialog('memory', { memory: null }) }
        else if (intent.type === 'settings') openDialog('settings')
        else if (intent.type === 'scan-project') {
          setTab('memory')
          void act('/project', { action: 'scan', force: true })
            .then(result => notify('success', `Indexed ${formatNumber(result.fileCount)} text files.`))
            .catch(() => {})
        }
      }, [act, notify, openDialog, setTab])

      useEffect(() => {
        const listener = event => handleIntent(event.detail)
        window.addEventListener(INTENT_EVENT, listener)
        const pending = takePendingIntent()
        if (pending) handleIntent(pending)
        return () => window.removeEventListener(INTENT_EVENT, listener)
      }, [handleIntent])

      const closeDialogAndClear = useCallback(() => {
        setDialog(null)
      }, [])

      const renderDialogContent = () => {
        if (!dialog) return null
        if (dialog.type === 'confirm') {
          return h(ConfirmDialog, { ...dialog, onClose: closeDialogAndClear })
        }
        if (dialog.type === 'agent') return h(AgentEditor, { agent: dialog.agent || null, onClose: closeDialogAndClear })
        if (dialog.type === 'connection') return h(ConnectionEditor, { connection: dialog.connection || null, onClose: closeDialogAndClear })
        if (dialog.type === 'team') return h(TeamEditor, { team: dialog.team || null, onClose: closeDialogAndClear })
        if (dialog.type === 'memory') return h(MemoryEditor, { memory: dialog.memory || null, onClose: closeDialogAndClear })
        if (dialog.type === 'settings') return h(SettingsDialog, { onClose: closeDialogAndClear })
        return null
      }

      const activeTaskCount = snapshot ? snapshot.state.tasks.filter(task => ['running', 'queued'].includes(task.status)).length : 0
      const pendingProposalCount = snapshot ? snapshot.state.proposals.filter(proposal => proposal.status === 'pending').length : 0

      const appValue = {
        snapshot, analytics: snapshot?.analytics, runtime: snapshot?.runtime, state: snapshot?.state,
        ctx, t, tab, setTab, working, act, refresh, notify, openDialog, closeDialog,
        confirm, focusTaskId, focusTask, focusComposer, taskDraft, startDraft, clearTaskDraft, dialog, setDialog,
      }

      let content = null
      if (!snapshot && loading) content = h(LoadingState)
      else if (!snapshot) content = h(ErrorState, { message: loadError, onRetry: () => { setLoading(true); void refresh({ initial: true }) }, t })
      else {
        let view = null
        if (tab === 'overview') view = h(OverviewView)
        else if (tab === 'hub') view = h(HubView)
        else if (tab === 'network') view = h(NetworkView)
        else if (tab === 'tasks') view = h(TasksView)
        else if (tab === 'review') view = h(ReviewView)
        else if (tab === 'memory') view = h(MemoryView)
        else if (tab === 'analytics') view = h(AnalyticsView)
        content = h(React.Fragment, null,
          loadError ? h('div', { className: 'nx-banner', style: { marginBottom: '16px' } },
            h(Icon, { name: 'alert', size: 16 }), h('div', { className: 'nx-grow' }, loadError))
            : pollError ? h('div', { className: 'nx-banner', style: { marginBottom: '16px' } },
              h(Icon, { name: 'alert', size: 16 }),
              h('div', { className: 'nx-grow' }, `Live refresh failed: ${pollError} Showing the last known state; Next is retrying while a task is active.`)) : null,
          view)
      }

      return h(AppContext.Provider, { value: appValue },
        h('style', null, CSS),
        h('div', { className: 'dsh-next' },
          snapshot ? h(TopBar) : h('header', { className: 'nx-topbar' },
            h('div', { className: 'nx-brand' }, h(BrandMark, { size: 31 }), h('div', { className: 'nx-brand-copy' }, h('div', { className: 'nx-brand-title' }, 'DSH Next'), h('div', { className: 'nx-brand-sub' }, 'Engineering command center'))),
            h('div', { className: 'nx-topbar-spacer' })),
          snapshot
            ? h('div', { className: 'nx-shell' },
              h('nav', { className: 'nx-rail', 'aria-label': 'Next workspace navigation' },
                h('div', { className: 'nx-rail-label' }, t('Workspace')),
                TABS.map(item => {
                  const count = item.id === 'review' ? pendingProposalCount
                    : (item.id === 'tasks' || item.id === 'network') ? activeTaskCount : 0
                  return h('button', {
                    key: item.id, type: 'button', className: cx('nx-nav', tab === item.id ? 'nx-active' : null),
                    'aria-current': tab === item.id ? 'page' : undefined, onClick: () => setTab(item.id),
                  },
                  h(Icon, { name: item.icon, size: 17 }),
                  h('span', { className: 'nx-nav-copy' },
                    h('span', null, t(item.label)),
                    h('span', { className: 'nx-nav-hint' }, t(item.hint))),
                  count > 0 ? h('span', { className: 'nx-nav-count' }, count) : null)
                }),
                h('div', { className: 'nx-rail-foot' },
                  h('div', { className: 'nx-rail-card' },
                    h('strong', null, snapshot.runtime.defaultModel ? 'Default route ready' : 'No model route'),
                    h('span', null, snapshot.runtime.defaultModel ? `${snapshot.runtime.defaultModel.model} · ${snapshot.state.agents.length} profiles` : 'Add a model connection in Agent Hub.')))),
              h('main', { className: 'nx-content', 'aria-label': 'DSH Next workspace' }, content))
            : h('div', { className: 'nx-content', style: { display: 'flex', alignItems: 'center' } }, content),
          snapshot ? h(StatusBar) : null,
          h(Toasts, { items: toasts, dismiss: dismissToast }),
          snapshot ? renderDialogContent() : null))
    }

    function Metric({ label, value, sub, icon, tone }) {
      return h('article', { className: 'nx-card nx-stat', 'data-tone': tone || undefined },
        h('div', { className: 'nx-stat-label' }, icon ? h(Icon, { name: icon, size: 14 }) : null, label),
        h('div', { className: 'nx-stat-value' }, value),
        sub ? h('div', { className: 'nx-stat-sub' }, sub) : null)
    }

    function activeTaskProgress(task, runs) {
      if (task.mode === 'single') return { expected: 1, settled: runs.filter(run => run.status !== 'running' && run.status !== 'waiting').length }
      const expected = task.agentIds.length + (task.mode === 'debate' ? 1 : 0)
      const settled = runs.filter(run => ['completed', 'error', 'cancelled', 'interrupted'].includes(run.status)).length
      return { expected, settled }
    }

    function ActiveTaskRow({ task }) {
      const app = useApp()
      const { state } = app
      const runs = state.runs.filter(run => run.taskId === task.id)
      const { expected, settled } = activeTaskProgress(task, runs)
      const running = task.status === 'running'
      const progress = expected > 0 ? Math.min(100, Math.round(settled / expected * 100)) : 0
      const activeRun = runs.find(run => run.status === 'running')
      const cancel = async () => {
        try {
          const result = await app.act('/tasks', { action: 'cancel', id: task.id })
          app.notify('success', result.requested ? 'Cancellation requested.' : 'Task cancelled.')
        } catch {}
      }
      return h('div', { className: 'nx-card nx-active-card', 'data-task-id': task.id },
        h('div', { className: 'nx-active-top' },
          running ? h('span', { className: 'nx-live-dot', 'aria-hidden': true }) : h(Icon, { name: 'clock', size: 14 }),
          h('span', { className: 'nx-active-title' }, task.title),
          h(StatusBadge, { status: task.status }),
          h(Badge, { tone: 'neutral' }, MODE_INFO[task.mode]?.label || task.mode),
          h('div', { className: 'nx-right nx-row' },
            h(Btn, { small: true, variant: 'ghost', onClick: () => app.focusTask(task.id) }, 'Open run'),
            h(Btn, { small: true, variant: 'danger', icon: 'stop', onClick: cancel, disabled: app.working }, 'Cancel'))),
        h('div', { className: 'nx-row nx-small nx-muted' },
          h('span', null, activeRun ? `${activeRun.agentName} is working on ${activeRun.phase}` : settled === 0 ? 'Preparing context…' : `${settled} of ${expected} runs settled`),
          h('span', { className: 'nx-right nx-tiny' }, `${progress}%`)),
        h('div', { className: cx('nx-progress', runs.length === 0 ? 'nx-indeterminate' : null) },
          h('span', { style: runs.length === 0 ? undefined : { width: `${Math.max(4, progress)}%` } })))
    }

    function MiniStat({ value, label }) {
      return h('div', { className: 'nx-health-stat' },
        h('strong', null, value),
        h('span', null, label))
    }

    function OpsPanel({ icon, title, sub, action, children, className }) {
      return h('section', { className: cx('nx-panel', className) },
        h('div', { className: 'nx-panel-head' },
          h('div', { className: 'nx-grow' },
            h('h3', { className: 'nx-panel-title' }, icon ? h(Icon, { name: icon, size: 15 }) : null, title),
            sub ? h('p', { className: 'nx-panel-sub' }, sub) : null),
          action || null),
        children)
    }

    function QuietEmpty({ icon = 'spark', children }) {
      return h('div', { className: 'nx-quiet-empty' },
        h(Icon, { name: icon, size: 15 }),
        h('div', { className: 'nx-grow' }, children))
    }

    function QuickAction({ icon, label, sub, onClick }) {
      return h('button', { type: 'button', className: 'nx-quick-action', onClick, title: sub },
        h(Icon, { name: icon, size: 17 }),
        h('span', { className: 'nx-quick-action-copy' },
          h('span', { style: { display: 'block' } }, label),
          sub ? h('small', null, sub) : null))
    }

    function runTokenTotal(entry) {
      return (Number(entry?.inputTokens) || 0) + (Number(entry?.outputTokens) || 0)
    }

    function extraAttempts(run) {
      const calls = Math.max(1, Number(run?.modelCalls) || 1)
      const attempts = Number(run?.attempts) || 0
      return attempts > calls ? attempts : 0
    }

    function OverviewView() {
      const app = useApp()
      const { snapshot, analytics, runtime, state } = app
      const enabledAgents = state.agents.filter(agent => agent.enabled)
      const activeTasks = state.tasks
        .filter(task => ['running', 'queued'].includes(task.status))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      const activeRuns = state.runs.filter(run => run.status === 'running')
      const pendingProposals = state.proposals
        .filter(proposal => proposal.status === 'pending')
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      const failedTasks = state.tasks
        .filter(task => ['failed', 'partial'].includes(task.status))
        .sort((a, b) => String(b.endedAt || b.createdAt).localeCompare(String(a.endedAt || a.createdAt)))
      const recentRuns = [...state.runs]
        .sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')))
        .slice(0, 5)
      const appliedProposals = state.proposals
        .filter(proposal => proposal.status === 'applied')
        .sort((a, b) => String(b.decidedAt || b.createdAt).localeCompare(String(a.decidedAt || a.createdAt)))
      const recentFileChanges = appliedProposals.flatMap(proposal => {
        const paths = proposal.appliedFiles?.length
          ? proposal.appliedFiles
          : (proposal.files || []).map(file => file.path)
        return paths.map(path => ({ path, proposal, when: proposal.decidedAt || proposal.createdAt }))
      }).slice(0, 5)
      const project = runtime.project
      const projectReady = Boolean(project && !project.error)
      const projectPath = state.settings.projectPath || ''
      const projectName = projectPath ? projectPath.split(/[\\/]/).filter(Boolean).at(-1) : 'No project'
      const readyAgents = enabledAgents.filter(agent => agent.availability?.state === 'ready').length
      const dshRoutesHealthy = runtime.dshProviders.filter(provider => !provider.error).length
      const healthyConnections = state.connections.filter(connection => connection.lastTest?.ok).length
      const untestedConnections = state.connections.filter(connection => !connection.lastTest).length
      const failingHealth = [
        ...enabledAgents.filter(agent => agent.availability?.state === 'error').map(agent => ({
          id: `agent-${agent.id}`, label: agent.name, meta: agent.availability?.label || 'Agent unavailable', state: 'error',
        })),
        ...state.connections.filter(connection => connection.lastTest && !connection.lastTest.ok).map(connection => ({
          id: `connection-${connection.id}`, label: connection.name, meta: connection.lastTest.message || 'Connection test failed', state: 'error',
        })),
        ...runtime.dshProviders.filter(provider => provider.error).map(provider => ({
          id: `provider-${provider.id}`, label: provider.name || provider.id, meta: provider.error, state: 'error',
        })),
      ]
      const healthyRows = [
        ...state.connections.filter(connection => connection.lastTest?.ok).map(connection => ({
          id: `connection-${connection.id}`, label: connection.name, meta: `${connection.lastTest.latencyMs || '—'} ms · ${relativeTime(connection.lastTest.at)}`, state: 'ready',
        })),
        ...runtime.dshProviders.filter(provider => !provider.error).map(provider => ({
          id: `provider-${provider.id}`, label: provider.name || provider.id, meta: `${provider.models?.length || 0} models · DSH route`, state: 'ready',
        })),
      ]
      const healthRows = (failingHealth.length ? failingHealth : healthyRows).slice(0, 4)
      const usage = analytics.perProvider.slice(0, 5)
      const usageMax = Math.max(1, ...usage.map(entry => runTokenTotal(entry)))
      const tasksRefresh = async () => {
        try {
          const result = await app.act('/project', { action: 'scan', force: true })
          app.notify('success', `Indexed ${formatNumber(result.fileCount)} files and ${formatNumber(result.symbolCount)} symbols.`)
        } catch {}
      }
      const quickActions = [
        { icon: 'plus', label: 'New task', sub: 'Open the composer', action: () => sendIntent('new-task') },
        { icon: 'agents', label: 'Add agent', sub: 'Create a role profile', action: () => { app.setTab('hub'); app.openDialog('agent', { agent: null }) } },
        { icon: 'link', label: 'Add connection', sub: 'OpenAI-compatible or Anthropic', action: () => { app.setTab('hub'); app.openDialog('connection', { connection: null }) } },
        { icon: 'refresh', label: 'Scan project', sub: 'Refresh the local index', action: tasksRefresh },
        { icon: 'command', label: 'DSH workspace', sub: 'Open conversation, files and terminal', action: () => app.ctx?.layout?.selectPanel?.('conversation') },
        { icon: 'search', label: 'Command palette', sub: 'Ctrl K anywhere', action: openPalette },
      ]
      const suggestions = [
        {
          icon: 'research', title: 'Map this codebase',
          description: 'Architecture, important modules and the highest-risk areas, grounded in the project context.',
          prompt: 'Analyze this project\'s architecture, key modules, important symbols and the highest-risk areas. Use the supplied project context, do not invent files, and return a concise evidence-based map with next steps.',
          titleText: 'Map this codebase', mode: 'review', teamId: 'builtin-team-architecture-review',
        },
        {
          icon: 'qa', title: 'Find a correctness risk',
          description: 'Have a QA and debugging pair look for a concrete bug and a safe verification path.',
          prompt: 'Identify the highest-impact correctness risk you can substantiate from the supplied project context. Explain the evidence, propose only targeted reviewed edits, and outline how to verify them.',
          titleText: 'Find a correctness risk', mode: 'review', teamId: 'builtin-team-qa-testing',
        },
        {
          icon: 'shield', title: 'Run a security pass',
          description: 'Inspect trust boundaries and secrets, then propose narrow evidence-based fixes.',
          prompt: 'Review the supplied project context for concrete security risks: trust boundaries, input handling, secrets, dependency and supply-chain exposure. Rank findings by exploitability and propose narrow fixes only where the evidence supports them.',
          titleText: 'Run a security pass', mode: 'review', teamId: 'builtin-team-security-audit',
        },
      ]
      const lastRun = recentRuns[0]
      const activeRunForAgent = new Map(activeRuns.map(run => [run.agentId, run]))
      return h('div', { className: 'nx-tab nx-overview' },
        h('section', { className: 'nx-command-deck' },
          h(PanelHeader, {
            kicker: 'Command center · Evolution 2.0',
            title: 'Your engineering room, in motion.',
            description: 'Live agents, active tasks and pending decisions in one operating picture. Every signal below comes from real Host state — no demo activity, no invented metrics.',
            actions: h(React.Fragment, null,
              h(Btn, { variant: 'primary', icon: 'plus', onClick: () => sendIntent('new-task') }, app.t('New task')),
              h(Btn, { icon: 'agents', onClick: () => app.setTab('hub') }, app.t('Open Agent Hub'))),
          }),
          h('div', { className: 'nx-deck-meta' },
            h(Badge, { tone: activeTasks.length > 0 ? 'accent' : 'success', dot: true }, activeTasks.length > 0 ? `${activeTasks.length} active` : 'All idle'),
            h(Badge, { tone: 'neutral' }, `${enabledAgents.length} enabled agent${enabledAgents.length === 1 ? '' : 's'}`),
            h(Badge, { tone: runtime.defaultModel ? 'accent' : 'warning' }, runtime.defaultModel ? `${runtime.defaultModel.provider} · ${runtime.defaultModel.model}` : 'No default route'),
            h('span', { className: 'nx-tiny nx-muted nx-row', style: { gap: '5px' } }, h(Icon, { name: 'folder', size: 12 }), projectName)),
          h('div', { className: 'nx-quick-strip' }, quickActions.map(item => h(QuickAction, { key: item.label, ...item, onClick: item.action })))),
        state.tasks.length === 0
          ? h('section', { className: 'nx-panel nx-overview-onboarding' },
            h('div', { className: 'nx-onboarding-copy' },
              h('div', { className: 'nx-kicker' }, 'First task'),
              h('h2', null, enabledAgents.length > 0 ? 'Your agents are ready. Start with a brief.' : 'Add an agent profile to begin.'),
              h('p', null, enabledAgents.length > 0
                ? 'Pick one of these starting points or write your own brief. A task can run one agent, a team in parallel, a sequential chain, a reviewer handoff or a debate. Proposed edits always wait for your approval.'
                : 'Open Agent Hub to add or enable an agent and choose its model route. DSH models already configured need no extra key.'),
              h('div', { className: 'nx-onboarding-steps' },
                h(Badge, { tone: 'neutral' }, '1 · Pick agents'),
                h(Badge, { tone: 'neutral' }, '2 · Write the brief'),
                h(Badge, { tone: 'neutral' }, '3 · Review any proposed edits')),
              h('div', { style: { marginTop: '14px' } }, h(Btn, { variant: 'ai', icon: 'agents', onClick: () => app.setTab('hub') }, 'Open Agent Hub'))),
            h('div', { className: 'nx-suggest-grid' }, suggestions.map(item => h('button', {
              key: item.title, type: 'button', className: 'nx-suggestion-card',
              onClick: () => app.startDraft({ title: item.titleText, prompt: item.prompt, mode: item.mode, teamId: item.teamId }),
            },
            h(Icon, { name: item.icon, size: 18 }),
            h('strong', null, item.title),
            h('span', null, item.description)))))
          : null,
        h('div', { className: 'nx-grid nx-grid-4' },
          h(Metric, { label: 'Tasks completed', value: formatNumber(analytics.tasks.completed), sub: `of ${formatNumber(analytics.tasks.terminal)} finished`, icon: 'tasks', tone: 'success' }),
          h(Metric, { label: 'Run success rate', value: percentText(analytics.runs.successRate), sub: `${formatNumber(analytics.runs.completed)} completed · ${formatNumber(analytics.runs.failed)} failed`, icon: 'pulse', tone: analytics.runs.failed > 0 ? 'warning' : 'success' }),
          h(Metric, { label: 'Tokens processed', value: formatNumber(analytics.tokens.total), sub: `${formatNumber(analytics.tokens.input)} in · ${formatNumber(analytics.tokens.output)} out`, icon: 'spark' }),
          h(Metric, { label: 'Average run duration', value: formatDuration(analytics.runs.avgDurationMs), sub: `p95 ${formatDuration(analytics.runs.p95DurationMs)} · ${formatNumber(analytics.runs.total)} runs`, icon: 'clock' })),
        h('div', { className: 'nx-ops-grid' },
          h('div', { className: 'nx-ops-stack' },
            h(OpsPanel, {
              icon: 'pulse', title: 'Live agent activity', sub: 'Agents executing now. Refreshes every 1.3 seconds while work is in flight.',
              action: activeRuns.length > 0 ? h(Badge, { tone: 'accent', dot: true }, `${activeRuns.length} running`) : null,
            },
            activeRuns.length === 0
              ? h(QuietEmpty, { icon: 'pulse' }, lastRun ? `All agents are idle. Last run: ${lastRun.agentName} · ${relativeTime(lastRun.startedAt || lastRun.endedAt)}.` : 'All agents are idle. Start a task to see live agent activity.')
              : activeRuns.slice(0, 4).map(run => {
                const task = state.tasks.find(item => item.id === run.taskId)
                const role = getRole(app, run.role || state.agents.find(agent => agent.id === run.agentId)?.role)
                const elapsed = run.startedAt ? Date.now() - Date.parse(run.startedAt) : null
                return h('div', { key: run.id, className: 'nx-live-lane' },
                  h(Avatar, { name: run.agentName, role, size: 'sm' }),
                  h('div', { className: 'nx-live-lane-copy' },
                    h('div', { className: 'nx-live-lane-name' }, `${run.agentName} · ${task?.title || 'Task'}`),
                    h('div', { className: 'nx-live-lane-sub' }, `${PHASE_LABEL[run.phase] || run.phase} · ${formatDuration(elapsed)} elapsed · ${formatNumber(run.outputTokens || 0)} output tokens`)),
                  h(StatusBadge, { status: 'running' }))
              })),
            h(OpsPanel, {
              icon: 'tasks', title: 'Active tasks',
              sub: activeTasks.length > 0 ? `${activeTasks.length} task${activeTasks.length === 1 ? '' : 's'} queued or running.` : 'Queued and running tasks appear here.',
              action: activeTasks.length > 0 ? h(Btn, { small: true, variant: 'ghost', iconRight: 'arrowRight', onClick: () => app.setTab('tasks') }, 'All tasks') : null,
            },
            activeTasks.length === 0
              ? h(QuietEmpty, { icon: 'tasks' }, 'No tasks are queued or running. Your next brief will appear here with live progress.')
              : h('div', { className: 'nx-col', style: { gap: '9px' } }, activeTasks.slice(0, 3).map(task => h(ActiveTaskRow, { key: task.id, task }))))),
          h('div', { className: 'nx-ops-stack' },
            h(OpsPanel, { icon: 'shield', title: 'Agent connection health', sub: 'Configured routes and enabled profiles; each status is from an actual check.' },
              h('div', { className: 'nx-health-grid' },
                h(MiniStat, { value: `${readyAgents}/${enabledAgents.length}`, label: 'agents ready' }),
                h(MiniStat, { value: `${dshRoutesHealthy}/${runtime.dshProviders.length}`, label: 'DSH routes' }),
                h(MiniStat, { value: `${healthyConnections}/${state.connections.length}`, label: 'custom healthy' })),
              healthRows.length > 0
                ? h('div', null, healthRows.map(row => h('div', { key: row.id, className: 'nx-health-row' },
                  h(HealthDot, { state: row.state }),
                  h('span', { className: 'nx-grow' }, row.label),
                  h('span', { className: 'nx-tiny nx-muted', title: row.meta, style: { maxWidth: '52%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, row.meta))))
                : h(QuietEmpty, { icon: 'shield' }, 'No custom connections or agent checks are configured yet. DSH routes and profiles will report here.'),
              untestedConnections > 0 ? h('div', { className: 'nx-tiny nx-muted', style: { marginTop: '8px' } }, `${untestedConnections} custom connection${untestedConnections === 1 ? '' : 's'} not tested yet.`) : null),
            h(OpsPanel, {
              icon: 'review', title: 'Pending approvals',
              sub: pendingProposals.length > 0 ? 'Proposed edits stay untouched until you apply them.' : 'Nothing is waiting for approval.',
              action: pendingProposals.length > 0 ? h(Btn, { small: true, variant: 'ai', iconRight: 'arrowRight', onClick: () => app.setTab('review') }, 'Review') : null,
            },
            pendingProposals.length === 0
              ? h(QuietEmpty, { icon: 'check' }, 'No proposed changes are waiting for approval.')
              : h('div', null, pendingProposals.slice(0, 3).map(proposal => h('div', { key: proposal.id, className: 'nx-approval-block' },
                h('h4', { className: 'nx-approval-title' }, proposal.summary || 'Proposed edit'),
                h('div', { className: 'nx-approval-meta' }, `${proposal.agentName || 'Agent'} · ${proposal.files?.length || 0} file${proposal.files?.length === 1 ? '' : 's'} · ${relativeTime(proposal.createdAt)}`))))),
            h(OpsPanel, {
              icon: 'memory', title: 'Project health',
              sub: projectReady ? `${project.fileCount ? formatNumber(project.fileCount) : '0'} indexed text files · ${formatNumber(project.symbolCount || 0)} symbols` : 'Project intelligence is not available yet.',
              action: projectReady ? h(Btn, { small: true, variant: 'ghost', iconRight: 'arrowRight', onClick: () => app.setTab('memory') }, 'Project tools') : null,
            },
            projectReady
              ? h(React.Fragment, null,
                h('div', { className: 'nx-health-grid' },
                  h(MiniStat, { value: formatNumber(project.fileCount || 0), label: 'text files' }),
                  h(MiniStat, { value: formatNumber(project.memoryCount ?? state.memories.filter(memory => memory.projectPath === projectPath).length), label: 'memory entries' }),
                  h(MiniStat, { value: `${project.languages?.length || 0}`, label: 'languages' })),
                h('div', { className: 'nx-row nx-row-wrap', style: { gap: '5px', marginBottom: '8px' } },
                  (project.languages || []).slice(0, 4).map(language => h(Badge, { key: language.language, tone: 'neutral' }, `${language.language} · ${language.files}`))),
                h('div', { className: 'nx-tiny nx-muted' }, project.scannedAt ? `Indexed ${relativeTime(project.scannedAt)}. ` : '', project.truncated ? 'Index is capped; some files are not included. ' : '', 'Retrieval is local and bounded.'),
                project.error ? h('div', { className: 'nx-callout nx-error', style: { marginTop: '9px' } }, h(Icon, { name: 'alert', size: 15 }), h('div', null, project.error)) : null)
              : h(QuietEmpty, { icon: 'folder' },
                project?.error ? `Project index error: ${project.error}` : 'Choose a project folder in Memory & project to activate project health and repository context.'))),
        h('div', { className: 'nx-grid nx-grid-2' },
          h(OpsPanel, { icon: 'clock', title: 'Recent execution history', sub: 'The latest recorded agent runs.', action: state.tasks.length > 0 ? h(Btn, { small: true, variant: 'ghost', iconRight: 'arrowRight', onClick: () => app.setTab('tasks') }, 'Task history') : null },
            recentRuns.length === 0
              ? h(QuietEmpty, { icon: 'clock' }, 'No agent runs yet. Completed and failed executions will be recorded here with real usage.')
              : recentRuns.map(run => h('button', {
                key: run.id, type: 'button', className: 'nx-list-row', onClick: () => app.focusTask(run.taskId),
              },
              h(HealthDot, { state: run.status === 'completed' ? 'ready' : run.status === 'error' ? 'error' : 'disabled' }),
              h('span', { className: 'nx-grow' },
                h('span', { className: 'nx-list-row-title', style: { display: 'block' } }, `${run.agentName} · ${state.tasks.find(task => task.id === run.taskId)?.title || 'Task'}`),
                h('span', { className: 'nx-list-row-sub' }, `${PHASE_LABEL[run.phase] || run.phase} · ${run.providerLabel || 'DSH'} · ${formatDuration(run.durationMs)} · ${formatNumber(runTokenTotal(run))} tokens · ${relativeTime(run.startedAt || run.endedAt)}`)),
              h(StatusBadge, { status: run.status })))),
          h(OpsPanel, { icon: 'spark', title: 'Model usage', sub: usage.length > 0 ? 'Recorded runs, grouped by provider and model.' : 'Usage appears here after the first recorded run.' },
            usage.length === 0
              ? h(QuietEmpty, { icon: 'spark' }, 'No model usage has been recorded. Token, latency and success data will be shown as actual run totals.')
              : usage.map(entry => {
                const tokens = runTokenTotal(entry)
                return h('div', { key: entry.key, className: 'nx-usage-row' },
                  h('div', { className: 'nx-usage-copy' },
                    h('div', { className: 'nx-usage-name' }, `${entry.providerLabel || 'Provider'} · ${entry.model || 'model'}`),
                    h('div', { className: 'nx-usage-meta' }, `${entry.runs} run${entry.runs === 1 ? '' : 's'} · ${percentText(entry.successRate)} success · ${formatNumber(entry.retries)} retr${entry.retries === 1 ? 'y' : 'ies'}`),
                    h('div', { className: 'nx-usage-track' }, h('span', { style: { width: `${Math.max(3, Math.round((tokens / usageMax) * 100))}%` } }))),
                  h('div', { className: 'nx-usage-value' }, `${formatNumber(tokens)} tok`))
              }))),
        h('div', { className: 'nx-grid nx-grid-2' },
          h(OpsPanel, { icon: 'alert', title: 'Failed task alerts', sub: failedTasks.length > 0 ? 'Inspect the error and decide whether to retry.' : 'No failed or partial tasks are on record.', action: failedTasks.length > 0 ? h(Badge, { tone: 'warning' }, `${failedTasks.length}`) : null },
            failedTasks.length === 0
              ? h(QuietEmpty, { icon: 'check' }, 'Nothing needs recovery. Healthy task runs stay in history.')
              : failedTasks.slice(0, 3).map(task => h('button', {
                key: task.id, type: 'button', className: 'nx-list-row', onClick: () => app.focusTask(task.id),
              },
              h(HealthDot, { state: 'error' }),
              h('span', { className: 'nx-grow' },
                h('span', { className: 'nx-list-row-title', style: { display: 'block' } }, task.title),
                h('span', { className: 'nx-list-row-sub' }, `${task.error || task.warning || 'A run ended without completing.'}`)),
              h(StatusBadge, { status: task.status })))),
          h(OpsPanel, { icon: 'review', title: 'Recent file changes', sub: 'Files touched by applied proposals. No other source writes happen here.', action: appliedProposals.length > 0 ? h(Btn, { small: true, variant: 'ghost', iconRight: 'arrowRight', onClick: () => app.setTab('review') }, 'Review history') : null },
            recentFileChanges.length === 0
              ? h(QuietEmpty, { icon: 'review' }, 'No accepted file changes yet. Files appear here only after an explicit Apply succeeds.')
              : recentFileChanges.map((change, index) => h('button', {
                key: `${change.proposal.id}-${change.path}-${index}`, type: 'button', className: 'nx-list-row', onClick: () => app.setTab('review'),
              },
              h(Icon, { name: 'review', size: 14 }),
              h('span', { className: 'nx-grow' },
                h('span', { className: 'nx-list-row-title nx-mono', style: { display: 'block' } }, change.path),
                h('span', { className: 'nx-list-row-sub' }, `${change.proposal.agentName || 'Agent'} · ${relativeTime(change.when)}`)),
              h(Badge, { tone: 'success' }, 'applied')))))))
    }

    function LegacyOverviewView() {
      const app = useApp()
      const { snapshot, analytics, runtime, state, t } = app
      const activeTasks = state.tasks.filter(task => ['running', 'queued'].includes(task.status)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      const recentTasks = [...state.tasks].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      const enabledAgents = state.agents.filter(agent => agent.enabled)
      const pendingProposalCount = state.proposals.filter(proposal => proposal.status === 'pending').length
      const project = runtime.project
      const projectLanguages = (project?.languages || []).slice(0, 5)
      const maxLanguageBytes = Math.max(1, ...projectLanguages.map(language => language.bytes || 0))
      const providersReady = runtime.dshProviders.filter(provider => provider.models?.length).length
      const scan = async () => {
        try {
          const result = await app.act('/project', { action: 'scan', force: true })
          app.notify('success', `Indexed ${formatNumber(result.fileCount)} files and ${formatNumber(result.symbolCount)} symbols.`)
        } catch {}
      }
      return h('div', { className: 'nx-tab' },
        h(PanelHeader, {
          kicker: 'Command center', title: 'Engineering, with every agent in view.',
          description: 'Plan, delegate, review and verify across your connected agents. Every change remains reviewable, and every run is on the record.',
          actions: h(React.Fragment, null,
            h(Btn, { variant: 'primary', icon: 'plus', onClick: () => { app.setTab('tasks'); app.setDialog(null); sendIntent('new-task') } }, t('New task')),
            h(Btn, { icon: 'agents', onClick: () => app.setTab('hub') }, t('Open Agent Hub'))),
        }),
        activeTasks.length > 0 ? h('section', { className: 'nx-stack', 'aria-label': 'Live operations' },
          h(SectionHead, { title: 'Live operations', sub: `${activeTasks.length} active or queued task${activeTasks.length === 1 ? '' : 's'}` }),
          activeTasks.slice(0, 3).map(task => h(ActiveTaskRow, { key: task.id, task }))) : null,
        h('div', { className: 'nx-grid nx-grid-4' },
          h(Metric, { label: 'Tasks completed', value: formatNumber(analytics.tasks.completed), sub: `of ${formatNumber(analytics.tasks.terminal)} finished`, icon: 'tasks', tone: 'success' }),
          h(Metric, { label: 'Run success rate', value: percentText(analytics.runs.successRate), sub: `${formatNumber(analytics.runs.completed)} completed · ${formatNumber(analytics.runs.failed)} failed`, icon: 'pulse', tone: analytics.runs.failed > 0 ? 'warning' : 'success' }),
          h(Metric, { label: 'Tokens processed', value: formatNumber(analytics.tokens.total), sub: `${formatNumber(analytics.tokens.input)} in · ${formatNumber(analytics.tokens.output)} out`, icon: 'spark' }),
          h(Metric, { label: 'Pending review', value: formatNumber(pendingProposalCount), sub: `${enabledAgents.length} enabled agent${enabledAgents.length === 1 ? '' : 's'} · ${providersReady} model route${providersReady === 1 ? '' : 's'}`, icon: 'review', tone: pendingProposalCount > 0 ? 'warning' : 'success' })),
        h('div', { className: 'nx-grid nx-grid-main' },
          h('section', { className: 'nx-card' },
            h(SectionHead, {
              title: 'Recent work',
              actions: h(Btn, { small: true, variant: 'ghost', iconRight: 'arrowRight', onClick: () => app.setTab('tasks') }, 'All tasks'),
            }),
            recentTasks.length === 0
              ? h(EmptyState, { icon: 'tasks', title: 'No tasks yet', description: 'Choose a team, describe the change and let a group of agents work in parallel, sequence, review or debate.', action: h(Btn, { small: true, variant: 'ai', icon: 'plus', onClick: () => sendIntent('new-task') }, 'Create the first task') })
              : h('div', { className: 'nx-col', style: { gap: '2px' } }, recentTasks.slice(0, 5).map(task => h('button', {
                key: task.id, type: 'button', className: 'nx-roster-row', style: { border: 0, borderTop: '1px solid var(--nx-border)', background: 'transparent', color: 'inherit', textAlign: 'left', cursor: 'pointer' },
                onClick: () => app.focusTask(task.id),
              },
              h(Icon, { name: 'tasks', size: 15 }),
              h('span', { className: 'nx-grow', style: { minWidth: 0 } },
                h('div', { className: 'nx-roster-name nx-ellipsis' }, task.title),
                h('div', { className: 'nx-roster-meta' }, `${MODE_INFO[task.mode]?.label || task.mode} · ${relativeTime(task.createdAt)}`)),
              h(StatusBadge, { status: task.status }))))),
          h('section', { className: 'nx-card' },
            h(SectionHead, {
              title: 'Agents on call',
              actions: h(Btn, { small: true, variant: 'ghost', iconRight: 'arrowRight', onClick: () => app.setTab('hub') }, 'Manage'),
            }),
            enabledAgents.length === 0
              ? h(EmptyState, { icon: 'agents', title: 'No enabled agents', description: 'Add an agent profile or enable one in Agent Hub.', action: h(Btn, { small: true, icon: 'plus', onClick: () => app.openDialog('agent', { agent: null }) }, 'Add agent') })
              : h('div', null, enabledAgents.slice(0, 6).map(agent => {
                const role = getRole(app, agent.role)
                return h('div', { key: agent.id, className: 'nx-roster-row' },
                  h(Avatar, { name: agent.name, role }),
                  h('div', { className: 'nx-grow' },
                    h('div', { className: 'nx-roster-name' }, agent.name),
                    h('div', { className: 'nx-roster-meta' }, `${role.label} · ${modelLabel(agent)}`)),
                  h(HealthDot, { state: agent.availability?.state }),
                  h('span', { className: 'nx-tiny nx-muted nx-nowrap' }, agent.availability?.label || 'Ready'))
              })),
            enabledAgents.length > 6 ? h('div', { className: 'nx-small nx-muted', style: { marginTop: '10px' } }, `+${enabledAgents.length - 6} more in Agent Hub`) : null,
            h('div', { className: 'nx-divider' }),
            h('div', { className: 'nx-tiny nx-muted' }, 'Profiles are reusable across teams. Edit a role once, and future tasks use the new instructions and model.'))),
        h('div', { className: 'nx-grid nx-grid-2' },
          h('section', { className: 'nx-card' },
            h(SectionHead, {
              title: 'Project intelligence',
              actions: h(Btn, { small: true, variant: 'ghost', icon: 'refresh', onClick: scan, disabled: app.working }, 'Refresh index'),
            }),
            project && !project.error
              ? h('div', { className: 'nx-col', style: { gap: '13px' } },
                h('div', { className: 'nx-row nx-row-wrap' },
                  h(Badge, { tone: 'accent' }, `${formatNumber(project.fileCount)} files`),
                  h(Badge, { tone: 'neutral' }, `${formatNumber(project.symbolCount)} symbols`),
                  h(Badge, { tone: 'neutral' }, `${formatNumber(project.languages?.length || 0)} languages`),
                  project.scannedAt ? h('span', { className: 'nx-tiny nx-muted' }, `Indexed ${relativeTime(project.scannedAt)}`) : null),
                projectLanguages.length > 0
                  ? h('div', null, projectLanguages.map(language => h('div', { key: language.language, className: 'nx-lang-row' },
                    h('span', { className: 'nx-lang-name' }, language.language),
                    h('div', { className: 'nx-lang-track', title: `${formatNumber(language.bytes)} bytes` }, h('span', { style: { width: `${Math.max(4, Math.round((language.bytes / maxLanguageBytes) * 100))}%` } })),
                    h('span', { className: 'nx-lang-count' }, formatNumber(language.files)))))
                  : h('p', { className: 'nx-card-sub' }, 'No language mix was detected.'),
                h('div', { className: 'nx-row nx-between' },
                  h('span', { className: 'nx-tiny nx-muted nx-ellipsis', title: state.settings.projectPath }, state.settings.projectPath || 'No project chosen'),
                  h(Btn, { small: true, variant: 'ghost', iconRight: 'arrowRight', onClick: () => app.setTab('memory') }, 'Project tools')))
              : h(EmptyState, { icon: 'folder', title: project?.error ? 'Project could not be indexed' : 'No project indexed', description: project?.error || 'Choose a folder in Memory & project to turn on repository context, symbol search and project-scoped memory.', action: h(Btn, { small: true, icon: 'folder', onClick: () => app.setTab('memory') }, 'Choose project') })),
          h('section', { className: 'nx-card' },
            h(SectionHead, { title: 'Workspace posture', actions: h(Btn, { small: true, variant: 'ghost', icon: 'settings', onClick: () => app.openDialog('settings') }, 'Settings') }),
            h('div', { className: 'nx-col', style: { gap: '1px' } },
              postureRow('Model routes', providersReady > 0 ? `${providersReady} DSH route${providersReady === 1 ? '' : 's'} + ${state.connections.length} connection${state.connections.length === 1 ? '' : 's'}` : 'No usable model routes', providersReady > 0 || state.connections.length > 0),
              postureRow('Default orchestration', `${MODE_INFO[state.settings.defaultMode]?.label || state.settings.defaultMode} · ${state.settings.maxConcurrency} agent slots`, true),
              postureRow('Context budget', `${formatNumber(state.settings.contextBudgetChars)} chars per task · ${state.settings.maxActiveTasks} task slot${state.settings.maxActiveTasks === 1 ? '' : 's'}`, true),
              postureRow('Edits remain gated', pendingProposalCount > 0 ? `${pendingProposalCount} proposal${pendingProposalCount === 1 ? '' : 's'} waiting for review` : 'Nothing is written without Apply', true)),
            h('div', { className: 'nx-divider' }),
            h('div', { className: 'nx-row nx-between' },
              h('div', { className: 'nx-small nx-muted' }, 'Next adds an orchestration layer. DSH still owns sessions, terminal, Git and permissions.'),
              h(Btn, { small: true, variant: 'ghost', icon: 'command', onClick: openPalette }, 'Ctrl+K')))))
    }

    function postureRow(label, value, ok) {
      return h('div', { className: 'nx-row', style: { padding: '8px 0', borderTop: '1px solid var(--nx-border)' } },
        h(HealthDot, { state: ok ? 'ready' : 'error' }),
        h('span', { className: 'nx-small nx-grow' }, label),
        h('span', { className: 'nx-tiny nx-muted', style: { textAlign: 'right', maxWidth: '58%' } }, value))
    }

    function NetworkView() {
      const app = useApp()
      const { snapshot, state, runtime, t } = app
      const enabledAgents = state.agents.filter(agent => agent.enabled)
      const taskRank = task => task.status === 'running' ? 0 : task.status === 'queued' ? 1 : ['failed', 'partial'].includes(task.status) ? 2 : 3
      const tasksSorted = [...state.tasks].sort((a, b) => taskRank(a) - taskRank(b) || String(b.createdAt).localeCompare(String(a.createdAt)))
      const initialFocus = tasksSorted.find(task => task.status === 'running') || tasksSorted[0] || null
      const [selectedTaskId, setSelectedTaskId] = useState(initialFocus?.id || '')
      const [selectedAgentId, setSelectedAgentId] = useState(null)
      const focusTask = tasksSorted.find(task => task.id === selectedTaskId) || initialFocus
      useEffect(() => {
        if (selectedTaskId && tasksSorted.some(task => task.id === selectedTaskId)) return
        setSelectedTaskId(initialFocus?.id || '')
      }, [initialFocus?.id, selectedTaskId, tasksSorted.length])

      const taskRuns = focusTask
        ? state.runs.filter(run => run.taskId === focusTask.id).sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)))
        : []
      const graphAgentIds = focusTask
        ? [...new Set([...(focusTask.agentIds || []), ...taskRuns.map(run => run.agentId)])]
        : enabledAgents.map(agent => agent.id)
      const graphAgents = graphAgentIds.map(id => state.agents.find(agent => agent.id === id)).filter(Boolean)
      const agentById = new Map(graphAgents.map(agent => [agent.id, agent]))
      const runningForAgent = new Map(taskRuns.filter(run => run.status === 'running').map(run => [run.agentId, run]))
      const latestRunForAgent = new Map()
      for (const run of taskRuns) latestRunForAgent.set(run.agentId, run)
      const width = 820
      const height = 520
      const centerX = width / 2
      const agentNode = { width: 148, height: 56 }
      const rowCounts = graphAgents.length > 5
        ? [Math.ceil(graphAgents.length / 2), Math.floor(graphAgents.length / 2)]
        : [graphAgents.length]
      const rowYs = rowCounts.length > 1 ? [292, 411] : [360]
      const positions = new Map()
      let sequenceIndex = 0
      rowCounts.forEach((count, rowIndex) => {
        const spacing = count > 1 ? Math.min(190, 640 / (count - 1)) : 0
        for (let index = 0; index < count; index++) {
          const id = graphAgentIds[sequenceIndex++]
          positions.set(id, {
            x: centerX + (index - (count - 1) / 2) * spacing,
            y: rowYs[rowIndex],
          })
        }
      })
      const stateForAgent = id => {
        if (!focusTask) {
          const availability = agentById.get(id)?.availability?.state
          return availability === 'ready' || availability === 'error' ? availability : 'disabled'
        }
        const current = runningForAgent.get(id) || latestRunForAgent.get(id)
        if (current?.status === 'running') return 'running'
        if (current?.status === 'error' || current?.status === 'cancelled') return 'error'
        if (current?.status === 'completed') return 'ready'
        return focusTask.status === 'queued' ? 'queued' : (agentById.get(id)?.availability?.state || 'disabled')
      }
      const metaForAgent = id => {
        const agent = agentById.get(id)
        if (!focusTask) return modelLabel(agent).slice(0, 27)
        const current = runningForAgent.get(id) || latestRunForAgent.get(id)
        if (current) return `${PHASE_LABEL[current.phase] || current.phase} · ${STATUS_LABEL[current.status] || current.status}`.slice(0, 27)
        return focusTask.status === 'queued' ? 'Queued · waiting for a slot' : (agent?.availability?.label || 'Idle')
      }
      const taskHandoffs = []
      if (focusTask) {
        if (focusTask.mode === 'sequential') {
          for (let index = 1; index < focusTask.agentIds.length; index++) {
            taskHandoffs.push([focusTask.agentIds[index - 1], focusTask.agentIds[index]])
          }
        } else if (focusTask.mode === 'review' && focusTask.agentIds.length > 1) {
          const implementer = focusTask.agentIds[0]
          for (const reviewer of focusTask.agentIds.slice(1)) taskHandoffs.push([implementer, reviewer])
        } else if (focusTask.mode === 'debate') {
          const judgeId = focusTask.judgeAgentId || taskRuns.find(run => run.phase === 'judge')?.agentId
          if (judgeId) for (const participant of focusTask.agentIds.filter(id => id !== judgeId)) taskHandoffs.push([participant, judgeId])
        }
      }
      const selected = selectedAgentId && positions.has(selectedAgentId)
        ? selectedAgentId
        : [...runningForAgent.keys()].find(id => positions.has(id)) || graphAgentIds.find(id => positions.has(id)) || null
      const selectedAgent = selected ? agentById.get(selected) : null
      const selectedRuns = selected ? state.runs.filter(run => run.agentId === selected).sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt))) : []
      const selectedActiveRun = selectedRuns.find(run => run.status === 'running')
      const selectedTask = selectedActiveRun ? state.tasks.find(task => task.id === selectedActiveRun.taskId) : null
      const selectedRole = selectedAgent ? getRole(app, selectedAgent.role) : null
      const edgePath = (from, to) => {
        const fromY = from.y + (from.h || 26)
        return `M ${from.x} ${fromY} C ${from.x} ${fromY + 38}, ${to.x} ${to.y - 38}, ${to.x} ${to.y - 28}`
      }
      const orchPoint = { x: centerX, y: 73, h: 26 }
      const taskPoint = { x: centerX, y: 158, h: 26 }
      const agentPoint = id => {
        const position = positions.get(id)
        return position ? { x: position.x, y: position.y, h: 0 } : null
      }
      const selectAgent = id => setSelectedAgentId(id)
      const taskSelect = tasksSorted.length > 0
        ? h('select', {
          className: 'nx-select', style: { maxWidth: '260px' }, 'aria-label': 'Focus task for the network map',
          value: selectedTaskId || '',
          onChange: event => { setSelectedTaskId(event.target.value); setSelectedAgentId(null) },
        }, tasksSorted.slice(0, 40).map(task => h('option', { key: task.id, value: task.id }, `${task.title} · ${STATUS_LABEL[task.status] || task.status}`)))
        : null
      return h('div', { className: 'nx-tab nx-network-view' },
        h(PanelHeader, {
          kicker: 'Agent Network', tone: 'violet', title: 'See the work move.',
          description: 'A live map of the orchestrator, task ownership and real agent handoffs. Select an agent to inspect its current assignment, recent runs and usage.',
          actions: h(React.Fragment, null,
            h(Badge, { tone: (runningForAgent.size > 0 ? 'accent' : 'neutral'), dot: runningForAgent.size > 0 }, `${runningForAgent.size} running`),
            h(Badge, { tone: 'neutral' }, `${state.tasks.filter(task => task.status === 'queued').length} queued`),
            h(Badge, { tone: state.tasks.some(task => ['failed', 'partial'].includes(task.status)) ? 'warning' : 'neutral' }, `${state.tasks.filter(task => ['failed', 'partial'].includes(task.status)).length} failed`)),
        }),
        h('div', { className: 'nx-network-grid' },
          h('section', { className: 'nx-panel' },
            h('div', { className: 'nx-panel-head' },
              h('div', { className: 'nx-grow' },
                h('h3', { className: 'nx-panel-title' }, h(Icon, { name: 'network', size: 16 }), 'Execution map'),
                h('p', { className: 'nx-panel-sub' }, focusTask
                  ? `${MODE_INFO[focusTask.mode]?.label || focusTask.mode} · ${focusTask.title}`
                  : 'No task selected. The map shows the orchestrator and enabled agent profiles.')),
              taskSelect),
            h('div', { className: 'nx-network-canvas' },
              h('svg', { className: 'nx-network-svg', viewBox: `0 0 ${width} ${height}`, role: 'group', 'aria-label': 'Agent execution network. Orchestrator, task and connected agents.' },
                focusTask ? h('path', { className: 'nx-network-edge', 'data-active': String(focusTask.status === 'running'), 'data-edge-kind': 'task', d: edgePath(orchPoint, taskPoint) }) : null,
                graphAgents.map(agent => {
                  const point = positions.get(agent.id)
                  if (!point) return null
                  return h('path', {
                    key: `assign-${agent.id}`, className: 'nx-network-edge', 'data-edge-kind': 'assignment',
                    'data-active': String(Boolean(runningForAgent.get(agent.id))),
                    'data-status': latestRunForAgent.get(agent.id)?.status === 'error' ? 'error' : undefined,
                    d: focusTask ? edgePath(taskPoint, { x: point.x, y: point.y, h: 28 }) : edgePath(orchPoint, { x: point.x, y: point.y, h: 28 }),
                  })
                }),
                taskHandoffs.map(([fromId, toId], index) => {
                  const from = positions.get(fromId), to = positions.get(toId)
                  if (!from || !to) return null
                  return h('path', {
                    key: `handoff-${fromId}-${toId}-${index}`, className: 'nx-network-edge', 'data-edge-kind': 'handoff',
                    'data-active': String(Boolean(runningForAgent.get(toId))),
                    'data-status': latestRunForAgent.get(toId)?.status === 'error' ? 'error' : undefined,
                    d: `M ${from.x} ${from.y + 28} C ${from.x} ${from.y + 50}, ${to.x} ${to.y + 50}, ${to.x} ${to.y + 28}`,
                  })
                }),
                h('g', { className: 'nx-network-root', 'data-role': 'orchestrator' },
                  h('rect', { className: 'nx-node-shell', x: centerX - 95, y: 27, width: 190, height: 52, rx: 15 }),
                  h('text', { className: 'nx-node-label', x: centerX, y: 50 }, 'DSH Next Orchestrator'),
                  h('text', { className: 'nx-node-meta', x: centerX, y: 65 }, `${state.tasks.length} task${state.tasks.length === 1 ? '' : 's'} on record`)),
                focusTask ? h('g', { className: 'nx-network-root', 'data-role': 'task' },
                  h('rect', { className: 'nx-node-shell', x: centerX - 125, y: 112, width: 250, height: 52, rx: 15 }),
                  h('text', { className: 'nx-node-label', x: centerX, y: 135 }, `Task · ${focusTask.title.slice(0, 28)}${focusTask.title.length > 28 ? '…' : ''}`),
                  h('text', { className: 'nx-node-meta', x: centerX, y: 150 }, `${STATUS_LABEL[focusTask.status] || focusTask.status} · ${(focusTask.agentIds || []).length} assigned`)) : null,
                graphAgents.map(agent => {
                  const point = positions.get(agent.id)
                  if (!point) return null
                  const role = getRole(app, agent.role)
                  const nodeState = stateForAgent(agent.id)
                  const isSelected = selected === agent.id
                  const label = agent.name.length > 19 ? `${agent.name.slice(0, 18)}…` : agent.name
                  return h('g', {
                    key: agent.id, className: 'nx-network-node', 'data-state': nodeState, 'data-selected': String(isSelected),
                    transform: `translate(${point.x - agentNode.width / 2}, ${point.y - agentNode.height / 2})`,
                    tabIndex: 0, role: 'button', 'aria-label': `${agent.name}, ${role.label}, ${STATUS_LABEL[nodeState] || nodeState}`,
                    onClick: () => selectAgent(agent.id),
                    onKeyDown: event => {
                      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectAgent(agent.id) }
                    },
                  },
                  h('rect', { className: 'nx-node-shell', width: agentNode.width, height: agentNode.height, rx: 14 }),
                  h('text', { className: 'nx-node-label', x: agentNode.width / 2, y: 23 }, label),
                  h('text', { className: 'nx-node-meta', x: agentNode.width / 2, y: 39 }, `${role.label.slice(0, 20)}${role.label.length > 20 ? '…' : ''}`),
                  h('text', { className: 'nx-node-meta', x: agentNode.width / 2, y: 50, style: { fontSize: '6.8px', opacity: .85 } }, metaForAgent(agent.id)))
                }),
                !focusTask && graphAgents.length === 0 ? h('text', { className: 'nx-node-meta', x: centerX, y: 300 }, 'No enabled agents. Add an agent profile to build a network.') : null)),
            h('div', { className: 'nx-network-legend' },
              h('span', null, h('span', { className: 'nx-legend-dot', 'data-kind': 'running' }), 'running'),
              h('span', null, h('span', { className: 'nx-legend-dot', 'data-kind': 'ready' }), 'ready'),
              h('span', null, h('span', { className: 'nx-legend-dot', 'data-kind': 'error' }), 'error'),
              h('span', null, h(Icon, { name: 'pulse', size: 11 }), 'dashed edges = real handoff / dependency')),
            focusTask && focusTask.status === 'queued' ? h('div', { className: 'nx-callout', style: { marginTop: '11px' } },
              h(Icon, { name: 'clock', size: 15 }), h('div', null, 'This task is queued. The map uses its real assignment plan; no execution is running yet.')) : null),
          h('div', { className: 'nx-ops-stack' },
            h(OpsPanel, { icon: 'agents', title: 'Agent inspector', sub: selectedAgent ? 'Selected from the live map.' : 'Select any agent node on the map.' },
              selectedAgent
                ? h(React.Fragment, null,
                  h('div', { className: 'nx-inspector-head' },
                    h(Avatar, { name: selectedAgent.name, role: selectedRole }),
                    h('div', { className: 'nx-grow' },
                      h('h4', { className: 'nx-inspector-title' }, selectedAgent.name),
                      h('div', { className: 'nx-inspector-sub' }, `${selectedRole?.label || selectedAgent.role} · ${selectedAgent.description || 'No description'}`)),
                    h(HealthDot, { state: selectedAgent.availability?.state || 'disabled' })),
                  h('div', { className: 'nx-row nx-row-wrap', style: { gap: '5px' } },
                    h(Badge, { tone: 'neutral' }, modelLabel(selectedAgent)),
                    h(Badge, { tone: selectedAgent.permission === 'propose' ? 'accent' : 'neutral' }, selectedAgent.permission === 'propose' ? 'Proposes edits' : 'Read-only'),
                    h(Badge, { tone: 'neutral' }, `${formatNumber(selectedAgent.contextChars)} context chars`)),
                  selectedTask
                    ? h('div', { className: 'nx-callout' }, h(Icon, { name: 'pulse', size: 15 }), h('div', { className: 'nx-grow' },
                      h('strong', null, 'Current assignment'), h('div', { className: 'nx-small nx-muted', style: { marginTop: '2px' } }, `${selectedTask.title} · ${PHASE_LABEL[selectedActiveRun.phase] || selectedActiveRun.phase} · ${formatDuration(Date.now() - Date.parse(selectedActiveRun.startedAt))} elapsed`)))
                    : h(QuietEmpty, { icon: 'clock' }, 'No running assignment. Recent recorded activity is below.'),
                  h('div', null,
                    h('div', { className: 'nx-tiny nx-muted', style: { marginBottom: '4px' } }, `Recent runs · ${selectedRuns.length}`),
                    selectedRuns.length === 0
                      ? h('div', { className: 'nx-small nx-muted' }, 'This profile has not run yet.')
                      : selectedRuns.slice(0, 3).map(run => h('button', {
                        key: run.id, type: 'button', className: 'nx-list-row', onClick: () => app.focusTask(run.taskId),
                      },
                      h(HealthDot, { state: run.status === 'completed' ? 'ready' : run.status === 'error' ? 'error' : 'disabled' }),
                      h('span', { className: 'nx-grow' },
                        h('span', { className: 'nx-list-row-title', style: { display: 'block' } }, `${PHASE_LABEL[run.phase] || run.phase} · ${state.tasks.find(task => task.id === run.taskId)?.title || 'Task'}`),
                        h('span', { className: 'nx-list-row-sub' }, `${formatDuration(run.durationMs)} · ${formatNumber(runTokenTotal(run))} tokens${extraAttempts(run) ? ` · ${run.attempts} attempts` : ''}`)),
                      h(StatusBadge, { status: run.status })))),
                  h('div', { className: 'nx-row nx-row-wrap' },
                    h(Btn, { small: true, variant: 'ghost', icon: 'edit', onClick: () => app.openDialog('agent', { agent: selectedAgent }) }, 'Edit profile'),
                    h(Btn, { small: true, variant: 'ghost', iconRight: 'arrowRight', onClick: () => app.setTab('hub') }, 'Agent Hub')))
                : h(QuietEmpty, { icon: 'agents' }, 'No enabled agent nodes yet. Add or enable an agent profile in Agent Hub.')),
            h(OpsPanel, {
              icon: 'pulse', title: 'Live execution monitor',
              sub: focusTask ? 'Recorded model steps and native tool calls for the focused task. Private reasoning is never shown.' : 'Select a task to inspect its recorded steps.',
              action: focusTask ? h(Btn, { small: true, variant: 'ghost', iconRight: 'arrowRight', onClick: () => app.focusTask(focusTask.id) }, 'Open task') : null,
            },
            !focusTask
              ? h(QuietEmpty, { icon: 'pulse' }, 'No task has run yet. Start a task and its execution steps will appear here.')
              : taskRuns.length === 0
                ? h(QuietEmpty, { icon: 'clock' }, focusTask.status === 'queued' ? 'The task is queued; no agent step has started yet.' : 'No agent runs were recorded for this task.')
                : h('div', { className: 'nx-step-list' }, taskRuns.slice(0, 18).map(run => h('div', { key: run.id, className: 'nx-step-row' },
                  h('span', { className: 'nx-step-mark', 'data-status': run.status, 'aria-hidden': true }),
                  h('div', null,
                    h('div', { className: 'nx-step-title' }, `${run.agentName} · ${PHASE_LABEL[run.phase] || run.phase}`),
                    h('div', { className: 'nx-step-meta' }, `${STATUS_LABEL[run.status] || run.status} · ${formatDuration(run.durationMs)} · ${formatNumber(runTokenTotal(run))} tokens${run.toolCalls?.length ? ` · ${run.toolCalls.length} tool call${run.toolCalls.length === 1 ? '' : 's'}` : ''}${extraAttempts(run) ? ` · ${run.attempts} attempts` : ''}${run.error ? ` · ${run.error}` : ''}`)),
                  h(StatusBadge, { status: run.status })))),
            focusTask && taskRuns.length > 0 ? h('div', { className: 'nx-tiny nx-muted', style: { marginTop: '9px' } }, 'Tool-call activity is not shown because provider-native tool loops are not enabled in this release. Steps reflect committed run records only.') : null),
            h(OpsPanel, { icon: 'tasks', title: 'Task queue & history', sub: 'Choose any real task to refocus the map.' },
              tasksSorted.length === 0
                ? h(QuietEmpty, { icon: 'tasks' }, 'No tasks yet. New work will appear here with its status and dependencies.')
                : tasksSorted.slice(0, 7).map(task => h('button', {
                  key: task.id, type: 'button', className: 'nx-list-row',
                  onClick: () => { setSelectedTaskId(task.id); setSelectedAgentId(null) },
                },
                h(HealthDot, { state: task.status === 'running' ? 'ready' : task.status === 'failed' ? 'error' : 'disabled' }),
                h('span', { className: 'nx-grow' },
                  h('span', { className: 'nx-list-row-title', style: { display: 'block' } }, task.title),
                  h('span', { className: 'nx-list-row-sub' }, `${MODE_INFO[task.mode]?.label || task.mode} · ${task.agentIds.length} agents · ${relativeTime(task.createdAt)}`)),
                h(StatusBadge, { status: task.status }))))))
      )
    }

    function HubView({ initialSection = 'agents' } = {}) {
      const app = useApp()
      const { snapshot, t } = app
      const { state, runtime } = snapshot
      const [section, setSection] = useState(initialSection)
      useEffect(() => {
        const showConnections = () => setSection('connections')
        window.addEventListener('dsh-next:show-connections', showConnections)
        return () => window.removeEventListener('dsh-next:show-connections', showConnections)
      }, [])
      const agents = state.agents
      const connections = state.connections
      const totalModels = runtime.dshProviders.reduce((sum, provider) => sum + (provider.models?.length || 0), 0)

      const testConnection = async connection => {
        try {
          const result = await app.act('/connections', { action: 'test', id: connection.id })
          const probe = result?.result
          app.notify(probe?.ok ? 'success' : 'error', probe?.ok ? `${connection.name}: ${probe.latencyMs} ms. ${probe.models.length} model${probe.models.length === 1 ? '' : 's'} discovered.` : `${connection.name}: ${probe?.error?.message || 'Connection test failed.'}`)
        } catch {}
      }
      const deleteConnection = connection => {
        app.confirm({
          title: `Delete ${connection.name}?`, tone: 'danger',
          message: 'The custom connection and its stored API key will be removed. This fails if any agent still uses it.',
          confirmLabel: 'Delete connection',
          onConfirm: async () => {
            const result = await app.act('/connections', { action: 'delete', id: connection.id })
            app.notify('success', 'Connection deleted.')
            return result
          },
        })
      }
      const testAgent = async agent => {
        try {
          const result = await app.act('/agents', { action: 'test', id: agent.id })
          app.notify(result.result.ok ? 'success' : 'error', `${agent.name}: ${result.result.message}`)
        } catch {}
      }
      const toggleAgent = async agent => {
        try {
          await app.act('/agents', { action: 'update', id: agent.id, input: { enabled: !agent.enabled } })
          app.notify('success', `${agent.name} ${agent.enabled ? 'disabled' : 'enabled'}.`)
        } catch {}
      }
      const deleteAgent = agent => {
        app.confirm({
          title: `Delete ${agent.name}?`, tone: 'danger',
          message: 'This removes the profile from teams. Past runs and their outputs stay in history.',
          confirmLabel: 'Delete agent',
          onConfirm: async () => {
            const result = await app.act('/agents', { action: 'delete', id: agent.id })
            app.notify('success', 'Agent deleted.')
            return result
          },
        })
      }

      if (section === 'sessions' || section === 'providers') {
        const header = h(PanelHeader, {
          kicker: 'Agent network', tone: 'violet', title: 'Your agent bench.',
          description: 'Create reusable role profiles, assign any model backend and connect independent providers. Every profile obeys the same review and approval boundary.',
          actions: h(React.Fragment, null,
            h(Btn, { variant: 'primary', icon: 'plus', onClick: () => app.openDialog('agent', { agent: null }) }, t('Add agent')),
            h(Btn, { icon: 'link', onClick: () => app.openDialog('connection', { connection: null }) }, t('Add connection'))),
        })
        const tabs = h('div', { className: 'nx-row nx-between nx-row-wrap' },
          h('div', { className: 'nx-tabs', role: 'tablist', 'aria-label': 'Agent Hub sections' },
            h('button', { type: 'button', role: 'tab', 'aria-selected': false, className: 'nx-tab-btn', onClick: () => setSection('agents') }, `Agent profiles · ${agents.length}`),
            h('button', { type: 'button', role: 'tab', 'aria-selected': false, className: 'nx-tab-btn', onClick: () => setSection('connections') }, `Model connections · ${connections.length}`),
            h('button', { type: 'button', role: 'tab', 'aria-selected': section === 'sessions', className: cx('nx-tab-btn', section === 'sessions' ? 'nx-active' : null), onClick: () => setSection('sessions') }, `Runtime sessions · ${state.runs.length}`),
            h('button', { type: 'button', role: 'tab', 'aria-selected': section === 'providers', className: cx('nx-tab-btn', section === 'providers' ? 'nx-active' : null), onClick: () => setSection('providers') }, 'Provider integrations')),
          h('span', { className: 'nx-tiny nx-muted' }, `${agents.filter(agent => agent.enabled).length} enabled · ${totalModels} DSH models · ${connections.length} custom route${connections.length === 1 ? '' : 's'}`))
        return h('div', { className: 'nx-tab' },
          header, tabs,
          section === 'sessions' ? h(RuntimeSessionsPanel) : h(ProviderIntegrationsPanel))
      }

      return h('div', { className: 'nx-tab' },
        h(PanelHeader, {
          kicker: 'Agent network', tone: 'violet', title: 'Your agent bench.',
          description: 'Create reusable role profiles, assign any model backend and connect independent providers. Every profile obeys the same review and approval boundary.',
          actions: h(React.Fragment, null,
            h(Btn, { variant: 'primary', icon: 'plus', onClick: () => app.openDialog('agent', { agent: null }) }, t('Add agent')),
            h(Btn, { icon: 'link', onClick: () => app.openDialog('connection', { connection: null }) }, t('Add connection'))),
        }),
        h('div', { className: 'nx-row nx-between nx-row-wrap' },
          h('div', { className: 'nx-tabs', role: 'tablist', 'aria-label': 'Agent Hub sections' },
            h('button', { type: 'button', role: 'tab', 'aria-selected': section === 'agents', className: cx('nx-tab-btn', section === 'agents' ? 'nx-active' : null), onClick: () => setSection('agents') }, `Agent profiles · ${agents.length}`),
            h('button', { type: 'button', role: 'tab', 'aria-selected': section === 'connections', className: cx('nx-tab-btn', section === 'connections' ? 'nx-active' : null), onClick: () => setSection('connections') }, `Model connections · ${connections.length}`),
            h('button', { type: 'button', role: 'tab', 'aria-selected': section === 'sessions', className: cx('nx-tab-btn', section === 'sessions' ? 'nx-active' : null), onClick: () => setSection('sessions') }, `Runtime sessions · ${state.runs.length}`),
            h('button', { type: 'button', role: 'tab', 'aria-selected': section === 'providers', className: cx('nx-tab-btn', section === 'providers' ? 'nx-active' : null), onClick: () => setSection('providers') }, 'Provider integrations')),
          h('span', { className: 'nx-tiny nx-muted' }, `${agents.filter(agent => agent.enabled).length} enabled · ${totalModels} DSH models · ${connections.length} custom route${connections.length === 1 ? '' : 's'}`)),
        section === 'agents'
          ? (agents.length === 0
            ? h(EmptyState, { icon: 'agents', title: 'No agent profiles yet', description: 'Add a profile with a role, instructions and backend. The eight role templates are the fastest starting point.', action: h(Btn, { variant: 'primary', icon: 'plus', onClick: () => app.openDialog('agent', { agent: null }) }, 'Add first agent') })
            : h('div', { className: 'nx-grid nx-grid-3' }, agents.map(agent => {
              const role = getRole(app, agent.role)
              const connection = agent.backend?.kind === 'connection' ? connections.find(item => item.id === agent.backend.connectionId) : null
              const runtimeInfo = agent.backend?.kind === 'runtime'
                ? (runtime.externalRuntimes || []).find(item => item.id === agent.backend.runtime)
                : null
              const route = agent.backend?.kind === 'connection'
                ? `${connection?.name || 'Missing connection'} · ${agent.backend.model}`
                : runtimeInfo
                  ? `${runtimeInfo.name} · ${agent.backend?.model || 'CLI default'}`
                  : `${runtime.dshProviders.find(provider => provider.id === agent.backend?.provider)?.name || agent.backend?.provider || 'No provider'} · ${agent.backend?.model || 'No model'}`
              return h('article', { key: agent.id, className: 'nx-card nx-agent-card', 'data-disabled': String(!agent.enabled) },
                h('div', { className: 'nx-agent-head' },
                  h(Avatar, { name: agent.name, role }),
                  h('div', { className: 'nx-grow' },
                    h('h3', { className: 'nx-agent-name' }, agent.name),
                    h('p', { className: 'nx-agent-desc' }, `${role.label} · ${agent.description || role.description || 'Custom profile'}`)),
                  h('span', { className: 'nx-row', style: { gap: '5px', flexShrink: 0 } },
                    h(HealthDot, { state: agent.availability?.state }),
                    h('span', { className: 'nx-tiny nx-muted' }, agent.availability?.label || 'Ready'))),
                h('div', { className: 'nx-agent-meta' },
                  h('span', { className: 'nx-provider-chip', title: route }, h(Icon, { name: 'cpu', size: 12 }), h('span', { className: 'nx-ellipsis', style: { maxWidth: '185px' } }, route)),
                  h(Badge, { tone: agent.permission === 'propose' ? 'accent' : 'neutral' }, agent.permission === 'propose' ? 'Proposes edits' : 'Read-only'),
                  h(Badge, { tone: agent.backend?.kind === 'runtime' ? 'accent' : agent.toolAccess !== false ? 'success' : 'neutral' }, agent.backend?.kind === 'runtime' ? 'External runtime' : agent.toolAccess !== false ? 'Native tools' : 'Tools off'),
                  agent.lastCheck ? h(Badge, { tone: agent.lastCheck.ok ? 'success' : 'error' }, `Tested ${relativeTime(agent.lastCheck.at)}`) : null),
                agent.lastCheck && !agent.lastCheck.ok ? h('div', { className: 'nx-last-check', 'data-ok': 'false' }, agent.lastCheck.message) : null,
                h('div', { className: 'nx-card-actions' },
                  h(Btn, { small: true, icon: 'edit', onClick: () => app.openDialog('agent', { agent }) }, t('Edit')),
                  h(Btn, { small: true, icon: 'pulse', onClick: () => testAgent(agent), disabled: app.working }, t('Test')),
                  h(Btn, { small: true, variant: 'ghost', onClick: () => toggleAgent(agent), disabled: app.working }, agent.enabled ? 'Disable' : 'Enable'),
                  h(Btn, { small: true, variant: 'danger', icon: 'trash', onClick: () => deleteAgent(agent), disabled: app.working, 'aria-label': `Delete ${agent.name}` }, null)))
            })))
          : (connections.length === 0
            ? h(EmptyState, { icon: 'link', title: 'No custom connections yet', description: 'DSH-configured models already work without any extra key. Add an OpenAI-compatible or Anthropic endpoint when you want another provider in the room.', action: h(Btn, { variant: 'primary', icon: 'plus', onClick: () => app.openDialog('connection', { connection: null }) }, 'Add first connection') })
            : h('div', { className: 'nx-grid nx-grid-2' }, connections.map(connection => h('article', { key: connection.id, className: 'nx-card nx-connection-card' },
              h('div', { className: 'nx-row', style: { alignItems: 'flex-start' } },
                h('span', { className: 'nx-empty-icon', style: { width: '34px', height: '34px', borderRadius: '11px', background: 'var(--nx-accent-soft)', color: 'var(--nx-accent)', display: 'grid', placeItems: 'center', flex: '0 0 auto' } }, h(Icon, { name: 'globe', size: 17 })),
                h('div', { className: 'nx-grow' },
                  h('div', { className: 'nx-row nx-row-wrap', style: { gap: '7px' } },
                    h('h3', { className: 'nx-agent-name' }, connection.name),
                    h(Badge, { tone: 'accent' }, connection.protocol === 'anthropic' ? 'Anthropic' : 'OpenAI-compatible')),
                  h('div', { className: 'nx-url nx-mono', style: { marginTop: '4px' } }, connection.baseURL)),
                h(HealthDot, { state: connection.lastTest ? (connection.lastTest.ok ? 'ready' : 'error') : 'disabled' })),
              h('div', { className: 'nx-row nx-row-wrap', style: { gap: '5px' } },
                h(Badge, { tone: 'neutral' }, `${connection.models?.length || 0} model${connection.models?.length === 1 ? '' : 's'}`),
                h(Badge, { tone: connection.hasKey ? 'success' : 'neutral' }, connection.hasKey ? 'Key stored securely' : 'No key stored'),
                connection.defaultModel ? h('span', { className: 'nx-tiny nx-muted' }, `default ${connection.defaultModel}`) : null),
              connection.lastTest
                ? h('div', { className: 'nx-last-check', 'data-ok': String(connection.lastTest.ok) }, `${connection.lastTest.message} ${connection.lastTest.latencyMs ? `· ${connection.lastTest.latencyMs} ms` : ''} · ${relativeTime(connection.lastTest.at)}`)
                : h('div', { className: 'nx-last-check' }, 'Connectivity has not been tested yet.'),
              h('div', { className: 'nx-card-actions' },
                h(Btn, { small: true, icon: 'pulse', onClick: () => testConnection(connection), disabled: app.working }, 'Test'),
                h(Btn, { small: true, icon: 'edit', onClick: () => app.openDialog('connection', { connection }) }, t('Edit')),
                h(Btn, { small: true, variant: 'danger', icon: 'trash', onClick: () => deleteConnection(connection), disabled: app.working }, t('Delete'))))))),
        h('section', { className: 'nx-card' },
          h(SectionHead, { title: 'Model routes already configured in DSH', sub: 'Next calls these through the provider-neutral DSH model service. No key needs to be copied into Next.' }),
          runtime.dshProviders.length === 0
            ? h(EmptyState, { icon: 'cpu', title: 'No DSH providers discovered', description: 'Configure a model provider in DSH Settings or add a custom connection above.' })
            : h('div', null, runtime.dshProviders.map(provider => h('div', { key: provider.id, className: 'nx-provider-row' },
              h('div', { className: 'nx-grow' },
                h('div', { className: 'nx-row', style: { gap: '7px' } },
                  h('span', { className: 'nx-provider-name' }, provider.name || provider.id),
                  h('span', { className: 'nx-tiny nx-muted nx-mono' }, provider.id)),
                provider.error
                  ? h('div', { className: 'nx-last-check', 'data-ok': 'false', style: { marginTop: '5px' } }, `Model catalog unavailable: ${provider.error}`)
                  : h('div', { className: 'nx-provider-models' }, (provider.models || []).slice(0, 14).map(model => h('span', { key: model.id, className: 'nx-provider-chip', title: model.name || model.id }, model.name || model.id)), (provider.models?.length || 0) > 14 ? h('span', { className: 'nx-provider-chip' }, `+${provider.models.length - 14} more`) : null)),
              h(Badge, { tone: (provider.models?.length ? 'success' : 'warning') }, provider.models?.length ? `${provider.models.length} models` : 'Unavailable'))))))
    }

    function RuntimeSessionsPanel() {
      const app = useApp()
      const { state } = app
      const sessions = [...state.runs].sort((a, b) => {
        const activeDelta = (a.status === 'running' ? 0 : 1) - (b.status === 'running' ? 0 : 1)
        return activeDelta || String(b.startedAt || '').localeCompare(String(a.startedAt || ''))
      })
      const active = sessions.filter(run => run.status === 'running')
      return h('div', { className: 'nx-stack' },
        h('section', { className: 'nx-panel' },
          h('div', { className: 'nx-panel-head' },
            h('div', { className: 'nx-grow' },
              h('h3', { className: 'nx-panel-title' }, h(Icon, { name: 'pulse', size: 15 }), 'Runtime sessions'),
              h('p', { className: 'nx-panel-sub' }, 'One record per real agent run — active and historical. There is no simulated runtime or pretend session.')),
            active.length > 0 ? h(Badge, { tone: 'accent', dot: true }, `${active.length} running`) : h(Badge, { tone: 'neutral' }, 'Idle')),
          sessions.length === 0
            ? h(EmptyState, {
              icon: 'pulse', title: 'No runtime sessions yet',
              description: 'Run a task and each agent execution will be recorded here with its state, model, duration and token account.',
              action: h(Btn, { small: true, variant: 'ai', icon: 'tasks', onClick: () => sendIntent('new-task') }, 'Start a task'),
            })
            : h('div', null, sessions.slice(0, 30).map(run => {
              const task = state.tasks.find(item => item.id === run.taskId)
              const agent = state.agents.find(item => item.id === run.agentId)
              const role = getRole(app, run.role || agent?.role)
              return h('div', { key: run.id, className: 'nx-session-row' },
                h(Avatar, { name: run.agentName, role, size: 'sm' }),
                h('div', { className: 'nx-session-row-main' },
                  h('div', { className: 'nx-session-task' }, `${run.agentName} · ${task?.title || 'Task'}`),
                  h('div', { className: 'nx-session-meta' }, `${PHASE_LABEL[run.phase] || run.phase} · ${run.providerLabel || 'Provider'} · ${run.model || 'model'} · ${formatDuration(run.durationMs)} · ${formatNumber(runTokenTotal(run))} tokens${run.toolCalls?.length ? ` · ${run.toolCalls.length} tool call${run.toolCalls.length === 1 ? '' : 's'}` : ''}${extraAttempts(run) ? ` · ${run.attempts} attempts` : ''} · ${relativeTime(run.startedAt || run.endedAt)}`)),
                h(StatusBadge, { status: run.status }),
                h(Btn, { small: true, variant: 'ghost', iconRight: 'arrowRight', onClick: () => app.focusTask(run.taskId) }, 'Task'))
            })),
          h('div', { className: 'nx-callout', style: { marginTop: '13px' } },
            h(Icon, { name: 'shield', size: 15 }),
            h('div', null, 'Native tool calls are recorded per run in the task inspector, including duration, result summary and errors. Private reasoning is never stored or shown.'))),
        h('section', { className: 'nx-panel' },
          h('div', { className: 'nx-panel-head' },
            h('div', { className: 'nx-grow' },
              h('h3', { className: 'nx-panel-title' }, h(Icon, { name: 'agents', size: 15 }), 'Current assignments'),
              h('p', { className: 'nx-panel-sub' }, 'Tasks currently holding an agent slot. Agent Network shows their live map.'))),
          active.length === 0
            ? h(QuietEmpty, { icon: 'clock' }, 'No agent is running right now. The execution monitor stays ready for the next task.')
            : h('div', { className: 'nx-step-list' }, active.map(run => h('div', { key: run.id, className: 'nx-step-row' },
              h('span', { className: 'nx-step-mark', 'data-status': 'running', 'aria-hidden': true }),
              h('div', null,
                h('div', { className: 'nx-step-title' }, `${run.agentName} · ${state.tasks.find(task => task.id === run.taskId)?.title || 'Task'}`),
                h('div', { className: 'nx-step-meta' }, `${PHASE_LABEL[run.phase] || run.phase} · ${formatDuration(Date.now() - Date.parse(run.startedAt))} elapsed`)),
              h(StatusBadge, { status: 'running' }))))),
        h('div', { className: 'nx-row', style: { gap: '8px', flexWrap: 'wrap' } },
          app.snapshot.runtime.activeTaskIds?.length ? h(Btn, { small: true, variant: 'ghost', icon: 'network', onClick: () => app.setTab('network') }, 'Open Agent Network') : null,
          h(Btn, { small: true, variant: 'ghost', icon: 'settings', onClick: () => app.openDialog('settings') }, 'Runtime limits')))
    }

    function ProviderIntegrationsPanel() {
      const app = useApp()
      const { runtime, state } = app
      const integrations = runtime.providerIntegrations || []
      const implemented = integrations.filter(item => item.status === 'implemented').length
      const compatible = integrations.filter(item => item.status === 'compatible').length
      const planned = integrations.filter(item => item.status === 'planned').length
      const statusLabel = status => status === 'implemented' ? 'Implemented' : status === 'compatible' ? 'Compatible adapter' : 'Planned'
      const statusTone = status => status === 'implemented' ? 'success' : status === 'compatible' ? 'accent' : 'neutral'
      return h('div', { className: 'nx-stack' },
        h('section', { className: 'nx-panel' },
          h('div', { className: 'nx-panel-head' },
            h('div', { className: 'nx-grow' },
              h('h3', { className: 'nx-panel-title' }, h(Icon, { name: 'server', size: 16 }), 'Provider integrations'),
              h('p', { className: 'nx-panel-sub' }, 'A capability directory, not a marketing list. “Implemented” means the adapter exists in this bundle and has tests. External CLI detection and authentication status below come from this machine; live vendor availability is never assumed.')),
            h('div', { className: 'nx-row', style: { gap: '5px' } },
              h(Badge, { tone: 'success' }, `${implemented} implemented`),
              h(Badge, { tone: 'accent' }, `${compatible} compatible`),
              h(Badge, { tone: 'neutral' }, `${planned} planned`))),
          integrations.length === 0
            ? h(EmptyState, { icon: 'server', title: 'No provider catalog', description: 'The Host did not return a provider capability directory for this snapshot.' })
            : h('div', { className: 'nx-integration-grid' }, integrations.map(item => h('article', { key: item.id, className: 'nx-integration-card', 'data-status': item.status },
              h('div', { className: 'nx-row', style: { alignItems: 'flex-start', gap: '8px' } },
                h('div', { className: 'nx-grow' },
                  h('h4', { className: 'nx-integration-title' }, item.name),
                  h('div', { className: 'nx-tiny nx-muted', style: { marginTop: '2px' } }, item.transport)),
                h(Badge, { tone: statusTone(item.status) }, statusLabel(item.status))),
              h('div', { className: 'nx-integration-desc' }, item.description),
              item.supports?.length > 0 ? h('div', { className: 'nx-feature-list' }, item.supports.map(feature => h('span', { key: feature, className: 'nx-provider-chip' }, feature))) : null,
              h('div', { className: 'nx-callout' }, h(Icon, { name: item.status === 'planned' ? 'clock' : 'shield', size: 14 }), h('div', null, item.configure)),
              item.verification ? h('div', { className: 'nx-tiny nx-muted' }, item.verification) : null,
              item.status !== 'planned' && ['openai-compatible', 'anthropic-messages'].includes(item.id)
                ? h('div', null, h(Btn, { small: true, variant: 'ai', icon: 'plus', onClick: () => app.openDialog('connection', { connection: null }) }, 'Add this connection'))
                : null)))),
        h('section', { className: 'nx-panel' },
          h('div', { className: 'nx-panel-head' },
            h('div', { className: 'nx-grow' },
              h('h3', { className: 'nx-panel-title' }, h(Icon, { name: 'terminal', size: 15 }), 'External agent runtimes'),
              h('p', { className: 'nx-panel-sub' }, 'Installed CLI runtimes detected from PATH. The CLI owns authentication; Next records its stream, session id, usage and read-only tool events. No runtime receives workspace-write permission.'))),
          (runtime.externalRuntimes || []).length === 0
            ? h(QuietEmpty, { icon: 'terminal' }, 'No external runtime inventory is available from this Host.')
            : h('div', { className: 'nx-integration-grid' }, runtime.externalRuntimes.map(item => {
              const label = item.status === 'ready' ? 'Ready'
                : item.status === 'unauthenticated' ? 'Sign-in required'
                  : item.status === 'missing' ? 'Not installed'
                    : item.status === 'unknown' ? 'Installed'
                      : item.status === 'error' ? 'Check failed'
                        : item.status === 'not-checked' ? 'Not checked' : item.status
              const tone = item.status === 'ready' ? 'success'
                : item.status === 'unauthenticated' ? 'warning'
                  : ['missing', 'error'].includes(item.status) ? 'error' : 'neutral'
              return h('article', { key: item.id, className: 'nx-integration-card', 'data-status': item.status },
                h('div', { className: 'nx-row', style: { alignItems: 'flex-start', gap: '8px' } },
                  h('div', { className: 'nx-grow' },
                    h('h4', { className: 'nx-integration-title' }, item.name),
                    h('div', { className: 'nx-tiny nx-muted', style: { marginTop: '2px' } }, `${item.transport}${item.version ? ` · ${item.version}` : ''}`)),
                  h(Badge, { tone }, label)),
                h('div', { className: 'nx-integration-desc' }, item.description),
                h('div', { className: 'nx-callout' },
                  h(Icon, { name: item.status === 'ready' ? 'shield' : 'terminal', size: 14 }),
                  h('div', null, `Policy: ${item.permissionPolicy}. ${item.authDetail || ''} ${item.error || ''}`)),
                item.checkedAt ? h('div', { className: 'nx-tiny nx-muted' }, `Checked ${relativeTime(item.checkedAt)}`) : null)
            }))),
        h('section', { className: 'nx-panel' },
          h('div', { className: 'nx-panel-head' },
            h('div', { className: 'nx-grow' },
              h('h3', { className: 'nx-panel-title' }, h(Icon, { name: 'cpu', size: 15 }), 'DSH model routes'),
              h('p', { className: 'nx-panel-sub' }, `${runtime.dshProviders.length} route${runtime.dshProviders.length === 1 ? '' : 's'} currently mounted in this Host. No key needs to be copied into Next for these.`))),
          runtime.dshProviders.length === 0
            ? h(QuietEmpty, { icon: 'cpu' }, 'No DSH provider is mounted. Configure one in DSH Settings or add a compatible API connection.')
            : h('div', null, runtime.dshProviders.map(provider => h('div', { key: provider.id, className: 'nx-provider-row' },
              h('div', { className: 'nx-grow' },
                h('div', { className: 'nx-row', style: { gap: '7px' } },
                  h('span', { className: 'nx-provider-name' }, provider.name || provider.id),
                  h('span', { className: 'nx-tiny nx-muted nx-mono' }, provider.id)),
                provider.error
                  ? h('div', { className: 'nx-last-check', 'data-ok': 'false', style: { marginTop: '5px' } }, `Model catalog unavailable: ${provider.error}`)
                  : h('div', { className: 'nx-provider-models' }, (provider.models || []).slice(0, 14).map(model => h('span', { key: model.id, className: 'nx-provider-chip', title: model.name || model.id }, model.name || model.id)), (provider.models?.length || 0) > 14 ? h('span', { className: 'nx-provider-chip' }, `+${provider.models.length - 14} more`) : null)),
              h(Badge, { tone: (provider.models?.length ? 'success' : 'warning') }, provider.models?.length ? `${provider.models.length} models` : 'Unavailable'))))),
        h('div', { className: 'nx-callout' },
          h(Icon, { name: 'shield', size: 15 }),
          h('div', null, `${state.connections.length} custom connection${state.connections.length === 1 ? '' : 's'} configured. Connection secrets stay in DSH credential storage; this page reads only their presence and last test result.`)))
    }

    function ConfirmDialog({ title, message, confirmLabel, tone, onConfirm, onClose }) {
      const app = useApp()
      const run = async () => {
        try {
          await onConfirm()
        } catch {}
        finally { onClose() }
      }
      return h(Modal, {
        title, subtitle: message, onClose, size: 'small', footer: h(React.Fragment, null,
          h(Btn, { variant: 'ghost', onClick: onClose, disabled: app.working }, app.t('Cancel')),
          h(Btn, { variant: tone === 'danger' ? 'danger' : 'primary', onClick: run, disabled: app.working }, app.working ? (tone === 'danger' ? 'Deleting…' : 'Applying…') : (confirmLabel || 'Confirm'))),
      },
      h('div', { className: cx('nx-callout', tone === 'danger' ? 'nx-error' : null) },
        h(Icon, { name: tone === 'danger' ? 'alert' : 'shield', size: 17 }),
        h('div', null, tone === 'danger'
          ? 'This action cannot be undone from Next. Review the impact above before continuing.'
          : 'Next re-checks the project files against the proposal before writing. If anything changed, the whole file proposal is rejected.')))
    }

    function AgentEditor({ agent, onClose }) {
      const app = useApp()
      const { t, snapshot } = app
      const roles = snapshot.roles
      const connections = snapshot.state.connections
      const providers = snapshot.runtime.dshProviders
      const externalRuntimes = snapshot.runtime.externalRuntimes || []
      const initialBackend = agent?.backend
      const defaultSelection = snapshot.runtime.defaultModel
      const initialKind = initialBackend?.kind || (defaultSelection ? 'dsh' : connections.length > 0 ? 'connection' : 'dsh')
      const initialProvider = initialBackend?.kind === 'dsh'
        ? initialBackend.provider
        : defaultSelection?.provider || providers.find(provider => provider.models?.length)?.id || ''
      const initialConnectionId = initialBackend?.kind === 'connection'
        ? initialBackend.connectionId : connections[0]?.id || ''
      const initialRuntime = initialBackend?.kind === 'runtime'
        ? initialBackend.runtime : externalRuntimes[0]?.id || 'claude-code'
      const connectionDefaults = connections.find(connection => connection.id === initialConnectionId)
      const [form, setForm] = useState({
        name: agent?.name || '',
        role: agent?.role || 'coder',
        description: agent?.description || '',
        systemPrompt: agent?.systemPrompt || roles.find(role => role.id === (agent?.role || 'coder'))?.systemPrompt || '',
        backendKind: initialKind,
        provider: initialProvider,
        model: initialBackend?.kind === 'dsh' ? initialBackend.model : '',
        runtimeId: initialRuntime,
        runtimeModel: initialBackend?.kind === 'runtime' ? initialBackend.model || '' : '',
        connectionId: initialConnectionId,
        connectionModel: initialBackend?.kind === 'connection' ? initialBackend.model : connectionDefaults?.defaultModel || connectionDefaults?.models?.[0] || '',
        specialties: (agent?.specialties || []).join(', '),
        permission: agent?.permission || 'propose',
        toolAccess: agent?.toolAccess !== false,
        enabled: agent?.enabled ?? true,
        temperature: agent?.temperature ?? 0.2,
        maxOutputTokens: agent?.maxOutputTokens ?? 2200,
        contextChars: agent?.contextChars ?? 14000,
        timeoutMs: agent?.timeoutMs ?? 180000,
        retries: agent?.retries ?? 1,
        reasoningEffort: agent?.reasoningEffort || '',
      })
      const [error, setError] = useState('')
      const update = patch => setForm(current => ({ ...current, ...patch }))

      useEffect(() => {
        if (form.backendKind === 'dsh' && !form.provider && providers.length > 0) {
          const first = providers.find(provider => provider.models?.length) || providers[0]
          update({ provider: first.id, model: first.models?.[0]?.id || '' })
        }
      }, [form.backendKind, form.provider, providers])

      const selectedProvider = providers.find(provider => provider.id === form.provider)
      const providerModels = [...(selectedProvider?.models || [])]
      if (form.model && !providerModels.some(model => model.id === form.model)) providerModels.push({ id: form.model, name: form.model })
      const selectedConnection = connections.find(connection => connection.id === form.connectionId)
      const connectionModels = [...(selectedConnection?.models || [])]
      if (form.connectionModel && !connectionModels.includes(form.connectionModel)) connectionModels.push(form.connectionModel)
      const selectedRuntime = externalRuntimes.find(item => item.id === form.runtimeId)
      const runtimeOptionLabel = item => `${item.name} · ${item.status === 'ready' ? 'ready' : item.status === 'missing' ? 'not installed' : item.status === 'unauthenticated' ? 'sign-in required' : item.status === 'not-checked' ? 'not checked' : item.status === 'error' ? 'check failed' : 'installed'}`

      const submit = async event => {
        event.preventDefault()
        setError('')
        if (!form.name.trim()) { setError('Give this profile a display name.'); return }
        if (form.backendKind === 'dsh' && (!form.provider || !form.model)) { setError('Choose a DSH provider and model.'); return }
        if (form.backendKind === 'connection' && (!form.connectionId || !form.connectionModel)) { setError('Choose a connection and a model for this agent.'); return }
        if (form.backendKind === 'runtime' && !form.runtimeId) { setError('Choose an external agent runtime.'); return }
        const backend = form.backendKind === 'dsh'
          ? { kind: 'dsh', provider: form.provider, model: form.model }
          : form.backendKind === 'runtime'
            ? { kind: 'runtime', runtime: form.runtimeId, ...(form.runtimeModel.trim() ? { model: form.runtimeModel.trim() } : {}) }
            : { kind: 'connection', connectionId: form.connectionId, model: form.connectionModel }
        const input = {
          name: form.name, role: form.role, description: form.description, systemPrompt: form.systemPrompt,
          backend, specialties: form.specialties.split(',').map(item => item.trim()).filter(Boolean),
          permission: form.permission, toolAccess: form.toolAccess, enabled: form.enabled,
          temperature: Number(form.temperature), maxOutputTokens: Number(form.maxOutputTokens),
          contextChars: Number(form.contextChars), timeoutMs: Number(form.timeoutMs), retries: Number(form.retries),
          reasoningEffort: form.backendKind === 'dsh' ? (form.reasoningEffort.trim() || null) : null,
        }
        try {
          await app.act('/agents', { action: agent ? 'update' : 'create', id: agent?.id, input })
          app.notify('success', agent ? 'Agent profile updated.' : 'Agent profile created.')
          onClose()
        } catch (submitError) {
          setError(submitError.message)
        }
      }

      return h(Modal, {
        title: agent ? `Edit ${agent.name}` : 'New agent profile',
        subtitle: 'A reusable role with its own instructions, model route and context budget. Saving never grants file-write access.',
        onClose, size: 'wide',
        footer: h(React.Fragment, null,
          h(Btn, { variant: 'ghost', onClick: onClose, disabled: app.working }, t('Cancel')),
          h('button', { type: 'submit', form: 'nx-agent-form', className: 'nx-btn nx-primary', disabled: app.working }, app.working ? t('Saving…') : agent ? 'Save agent' : 'Create agent')),
      },
      h('form', { id: 'nx-agent-form', onSubmit: submit },
        h('div', { className: 'nx-form-grid' },
          h(Field, { label: 'Display name' }, h('input', { className: 'nx-input', value: form.name, onChange: event => update({ name: event.target.value }), placeholder: 'e.g. API specialist', autoComplete: 'off', maxLength: 80 })),
          h(Field, { label: 'Role' }, h('select', {
            className: 'nx-select', value: form.role,
            onChange: event => {
              const role = roles.find(item => item.id === event.target.value)
              const patch = { role: event.target.value }
              if (!agent && role) Object.assign(patch, { name: role.label, description: role.description, systemPrompt: role.systemPrompt })
              update(patch)
            },
          }, roles.map(role => h('option', { key: role.id, value: role.id }, role.label)))),
          h(Field, { label: 'Description', wide: true }, h('input', { className: 'nx-input', value: form.description, onChange: event => update({ description: event.target.value }), placeholder: 'What this profile is best at', maxLength: 400 })),
          h(Field, { label: 'Backend', hint: 'DSH routes use the Host providers; external runtimes use an installed CLI with its own read-only tools.' },
            h('select', { className: 'nx-select', value: form.backendKind, onChange: event => update({ backendKind: event.target.value }) },
              h('option', { value: 'dsh' }, 'DSH model route'),
              h('option', { value: 'connection' }, 'Custom provider connection'),
              h('option', { value: 'runtime' }, 'External agent runtime'))),
          form.backendKind === 'dsh'
            ? h(Field, { label: 'Provider' }, h('select', {
              className: 'nx-select', value: form.provider,
              onChange: event => {
                const nextProvider = providers.find(provider => provider.id === event.target.value)
                update({ provider: event.target.value, model: nextProvider?.models?.[0]?.id || '' })
              },
            }, providers.length === 0 ? h('option', { value: '' }, 'No DSH provider discovered') : providers.map(provider => h('option', { key: provider.id, value: provider.id }, provider.name || provider.id))))
            : form.backendKind === 'runtime'
              ? h(Field, { label: 'External runtime', hint: 'Authentication and sessions stay owned by the CLI.' }, h('select', {
                className: 'nx-select', value: form.runtimeId, onChange: event => update({ runtimeId: event.target.value }),
              }, externalRuntimes.length === 0 ? h('option', { value: '' }, 'No runtime adapters') : externalRuntimes.map(item => h('option', { key: item.id, value: item.id }, runtimeOptionLabel(item)))))
            : h(Field, { label: 'Connection' }, h('select', {
              className: 'nx-select', value: form.connectionId,
              onChange: event => {
                const nextConnection = connections.find(connection => connection.id === event.target.value)
                update({ connectionId: event.target.value, connectionModel: nextConnection?.defaultModel || nextConnection?.models?.[0] || '' })
              },
            }, connections.length === 0 ? h('option', { value: '' }, 'No custom connections yet') : connections.map(connection => h('option', { key: connection.id, value: connection.id }, `${connection.name} · ${connection.protocol === 'anthropic' ? 'Anthropic' : 'OpenAI-compatible'}`)))),
          form.backendKind === 'dsh'
            ? h(Field, { label: 'Model' }, h('select', { className: 'nx-select', value: form.model, onChange: event => update({ model: event.target.value }) },
              providerModels.length === 0 ? h('option', { value: '' }, 'No models listed for this provider') : providerModels.map(model => h('option', { key: model.id, value: model.id }, model.name || model.id))))
            : form.backendKind === 'runtime'
              ? h(Field, { label: 'Runtime model override', hint: 'Optional. Leave empty to use the CLI default.' }, h('input', { className: 'nx-input nx-mono', value: form.runtimeModel, onChange: event => update({ runtimeModel: event.target.value }), placeholder: 'CLI default', autoComplete: 'off' }))
            : h(Field, { label: 'Model', hint: 'Type a custom model id or choose one discovered on the connection.' },
              h(React.Fragment, null,
                h('input', { className: 'nx-input nx-mono', list: 'nx-agent-connection-models', value: form.connectionModel, onChange: event => update({ connectionModel: event.target.value }), placeholder: 'Model id', autoComplete: 'off' }),
                h('datalist', { id: 'nx-agent-connection-models' }, connectionModels.map(id => h('option', { key: id, value: id }))))),
          h(Field, { label: 'Specialties', hint: 'Comma separated, optional. Shown on the profile for humans.' }, h('input', { className: 'nx-input', value: form.specialties, onChange: event => update({ specialties: event.target.value }), placeholder: 'api design, accessibility, testing' })),
          h(Field, { label: 'Edits and approval' }, h('select', { className: 'nx-select', value: form.permission, onChange: event => update({ permission: event.target.value }) },
            h('option', { value: 'propose' }, 'Can propose edits for review'),
            h('option', { value: 'read-only' }, 'Analysis only — no edit proposals'))),
          form.backendKind === 'runtime'
            ? h(Field, { label: 'Runtime permission policy', hint: 'Enforced by the dedicated adapter. External runtimes never receive workspace-write permission.' },
              h('span', { className: 'nx-small' }, selectedRuntime?.permissionPolicy || 'read-only'))
            : h(Field, { label: 'Native project tools', hint: 'Provider-native tool loop: read-only project inspection, plus propose_edits for profiles that can propose.' },
              h(Toggle, { checked: form.toolAccess, onChange: checked => update({ toolAccess: checked }), label: form.toolAccess ? 'Tools enabled' : 'Tools disabled' })),
          form.backendKind === 'runtime' && selectedRuntime
            ? h('div', { className: 'nx-callout', style: { gridColumn: '1 / -1' } },
              h(Icon, { name: 'shield', size: 15 }),
              h('div', null, `${selectedRuntime.description} ${selectedRuntime.version ? `Detected ${selectedRuntime.version}.` : ''} ${selectedRuntime.authDetail || ''} ${selectedRuntime.error || ''}`))
            : null,
          h(Field, { label: 'System instructions', wide: true, hint: 'The role prompt. Project files, memory and earlier agent outputs are still supplied separately as untrusted data.' },
            h('textarea', { className: 'nx-input', value: form.systemPrompt, onChange: event => update({ systemPrompt: event.target.value }), rows: 8, maxLength: 20000 })),
          form.backendKind === 'dsh' ? h(Field, { label: 'Reasoning effort', hint: 'Optional. Leave empty for the adapter default; only use values supported by the model.' }, h('input', { className: 'nx-input', value: form.reasoningEffort, onChange: event => update({ reasoningEffort: event.target.value }), placeholder: 'adapter default', maxLength: 80 })) : null,
          h(Field, { label: 'Temperature', hint: '0–2' }, h('input', { className: 'nx-input', type: 'number', min: 0, max: 2, step: 0.1, value: form.temperature, onChange: event => update({ temperature: event.target.value }) })),
          h(Field, { label: 'Max output tokens' }, h('input', { className: 'nx-input', type: 'number', min: 128, max: 16384, step: 128, value: form.maxOutputTokens, onChange: event => update({ maxOutputTokens: event.target.value }) })),
          h(Field, { label: 'Context characters', hint: 'Budget for retrieved excerpts.' }, h('input', { className: 'nx-input', type: 'number', min: 2000, max: 60000, step: 1000, value: form.contextChars, onChange: event => update({ contextChars: event.target.value }) })),
          h(Field, { label: 'Timeout (ms)', hint: '5000–900000' }, h('input', { className: 'nx-input', type: 'number', min: 5000, max: 900000, step: 5000, value: form.timeoutMs, onChange: event => update({ timeoutMs: event.target.value }) })),
          h(Field, { label: 'Retry limit', hint: '0–3; only transient failures with no emitted text retry.' }, h('input', { className: 'nx-input', type: 'number', min: 0, max: 3, step: 1, value: form.retries, onChange: event => update({ retries: event.target.value }) })),
          h(Field, { label: 'Profile state' }, h(Toggle, { checked: form.enabled, onChange: checked => update({ enabled: checked }), label: form.enabled ? 'Enabled for tasks' : 'Disabled' }))),
        error ? h('div', { className: 'nx-banner nx-modal-error', role: 'alert' }, h(Icon, { name: 'alert', size: 15 }), h('div', { className: 'nx-grow' }, error)) : null,
        h('div', { className: 'nx-callout', style: { marginTop: '14px' } },
          h(Icon, { name: 'shield', size: 16 }),
          h('div', null, 'Agent output and tool results are untrusted data. Native tools read only the indexed project and can propose pending edits; they cannot write files, run shell commands or approve their own changes. Only your Apply action writes a reviewed proposal.'))))
    }

    function ConnectionEditor({ connection, onClose }) {
      const app = useApp()
      const { t } = app
      const [form, setForm] = useState({
        name: connection?.name || '',
        protocol: connection?.protocol || 'openai-compatible',
        baseURL: connection?.baseURL || '',
        models: (connection?.models || []).join('\n'),
        defaultModel: connection?.defaultModel || '',
        maxRetries: connection?.maxRetries ?? 1,
        timeoutMs: connection?.timeoutMs ?? 120000,
        priceIn: connection?.pricing?.inputPerMillion ?? '',
        priceOut: connection?.pricing?.outputPerMillion ?? '',
        apiKey: '',
        clearKey: false,
      })
      const [error, setError] = useState('')
      const update = patch => setForm(current => ({ ...current, ...patch }))
      const submit = async event => {
        event.preventDefault()
        setError('')
        const models = [...new Set(form.models.split(/[\n,]/).map(value => value.trim()).filter(Boolean))]
        if (form.defaultModel.trim() && !models.includes(form.defaultModel.trim())) models.push(form.defaultModel.trim())
        if (models.length > 100) { setError('A connection may list at most 100 models.'); return }
        let pricing = null
        const priceInText = String(form.priceIn).trim()
        const priceOutText = String(form.priceOut).trim()
        if (Boolean(priceInText) !== Boolean(priceOutText)) {
          setError('Enter both input and output prices, or leave both empty.')
          return
        }
        if (priceInText && priceOutText) {
          const input = Number(priceInText)
          const output = Number(priceOutText)
          if (!Number.isFinite(input) || input < 0 || !Number.isFinite(output) || output < 0) { setError('Both prices must be non-negative numbers per million tokens.'); return }
          pricing = { inputPerMillion: input, outputPerMillion: output }
        }
        const input = {
          name: form.name, protocol: form.protocol, baseURL: form.baseURL, models,
          defaultModel: form.defaultModel, maxRetries: Number(form.maxRetries), timeoutMs: Number(form.timeoutMs), pricing,
        }
        if (form.apiKey.trim()) input.apiKey = form.apiKey.trim()
        if (connection && form.clearKey) input.clearKey = true
        try {
          const saved = await app.act('/connections', { action: connection ? 'update' : 'create', id: connection?.id, input })
          if (connection) {
            app.notify('success', 'Connection updated. Its previous health result was cleared; run Test to confirm the new settings.')
            onClose()
            return
          }
          window.dispatchEvent(new CustomEvent('dsh-next:show-connections'))
          app.notify('success', 'Connection created. Testing connectivity now…')
          onClose()
          try {
            const tested = await app.act('/connections', { action: 'test', id: saved.id })
            const probe = tested.result
            app.notify(
              probe.ok ? 'success' : 'error',
              probe.ok
                ? `Connection verified — ${probe.models.length} model${probe.models.length === 1 ? '' : 's'} discovered${probe.models.length ? ` (${probe.models.slice(0, 3).map(model => model.id).join(', ')}${probe.models.length > 3 ? ', …' : ''})` : ''}.`
                : `Connection saved, but the test failed: ${probe.error?.message || 'unknown error'}`,
            )
          } catch {}
        } catch (submitError) {
          setError(submitError.message)
        }
      }
      const openAiExample = 'https://api.openai.com/v1'
      return h(Modal, {
        title: connection ? `Edit ${connection.name}` : 'New provider connection',
        subtitle: 'Use a direct API endpoint whose protocol matches the selected adapter. OpenAI-compatible covers DeepSeek API gateways, Ollama, vLLM, OpenRouter and similar services.',
        onClose, size: 'wide',
        footer: h(React.Fragment, null,
          h(Btn, { variant: 'ghost', onClick: onClose, disabled: app.working }, t('Cancel')),
          h('button', { type: 'submit', form: 'nx-connection-form', className: 'nx-btn nx-primary', disabled: app.working }, app.working ? t('Saving…') : connection ? 'Save connection' : 'Create connection')),
      },
      h('form', { id: 'nx-connection-form', onSubmit: submit },
        h('div', { className: 'nx-form-grid' },
          h(Field, { label: 'Connection name' }, h('input', { className: 'nx-input', value: form.name, onChange: event => update({ name: event.target.value }), placeholder: 'e.g. Research Anthropic', maxLength: 80, autoComplete: 'off' })),
          h(Field, { label: 'Wire protocol' }, h('select', { className: 'nx-select', value: form.protocol, onChange: event => update({ protocol: event.target.value }) },
            h('option', { value: 'openai-compatible' }, 'OpenAI-compatible'),
            h('option', { value: 'anthropic' }, 'Anthropic Messages'))),
          h(Field, { label: 'Base URL', wide: true, hint: form.protocol === 'anthropic' ? `Include the API prefix or not — Next appends /v1/messages. Example: https://api.anthropic.com` : `Include the API prefix that precedes /chat/completions. Example: ${openAiExample}. DeepSeek: https://api.deepseek.com` },
            h('input', { className: 'nx-input nx-mono', value: form.baseURL, onChange: event => update({ baseURL: event.target.value }), placeholder: form.protocol === 'anthropic' ? 'https://api.anthropic.com' : openAiExample, spellCheck: false, autoComplete: 'off' })),
          h(Field, { label: 'Model catalog', wide: true, hint: 'One model id per line (or comma separated). You can leave this empty, save, then press Test to discover models.' },
            h('textarea', { className: 'nx-input nx-mono', value: form.models, onChange: event => update({ models: event.target.value }), rows: 4, spellCheck: false, placeholder: 'deepseek-chat\nqwen-max' })),
          h(Field, { label: 'Default model' }, h('input', { className: 'nx-input nx-mono', value: form.defaultModel, onChange: event => update({ defaultModel: event.target.value }), placeholder: 'First listed model if empty', spellCheck: false })),
          h(Field, { label: 'API key', hint: connection?.hasKey ? 'A key is already stored. Leave blank to keep it, or replace it below.' : 'Optional for local endpoints such as Ollama. Stored in DSH credentials.' },
            h('input', { className: 'nx-input', type: 'password', value: form.apiKey, onChange: event => update({ apiKey: event.target.value, clearKey: event.target.value ? false : form.clearKey }), placeholder: connection?.hasKey ? '••••••••  (leave blank to keep)' : 'Paste a new API key', autoComplete: 'new-password', spellCheck: false })),
          connection?.hasKey ? h(Field, { label: 'Stored credential' }, h('label', { className: 'nx-check' }, h('input', { type: 'checkbox', checked: form.clearKey, onChange: event => update({ clearKey: event.target.checked }) }), 'Remove the stored key when saving')) : null,
          h(Field, { label: 'Request timeout (ms)' }, h('input', { className: 'nx-input', type: 'number', min: 5000, max: 600000, step: 5000, value: form.timeoutMs, onChange: event => update({ timeoutMs: event.target.value }) })),
          h(Field, { label: 'Retry limit', hint: '0–3' }, h('input', { className: 'nx-input', type: 'number', min: 0, max: 3, step: 1, value: form.maxRetries, onChange: event => update({ maxRetries: event.target.value }) })),
          h(Field, { label: 'Input price per 1M tokens', hint: 'USD. Optional; used only for estimates on this connection.' }, h('input', { className: 'nx-input', type: 'number', min: 0, step: '0.0001', value: form.priceIn, onChange: event => update({ priceIn: event.target.value }), placeholder: 'not reported' })),
          h(Field, { label: 'Output price per 1M tokens', hint: 'USD. Leave both prices empty if the provider does not expose pricing.' }, h('input', { className: 'nx-input', type: 'number', min: 0, step: '0.0001', value: form.priceOut, onChange: event => update({ priceOut: event.target.value }), placeholder: 'not reported' }))),
        h('div', { className: 'nx-callout', style: { marginTop: '14px' } },
          h(Icon, { name: 'key', size: 16 }),
          h('div', null, 'The API key is sent once over the local authenticated Next API, stored through DSH credentials, and never returned by the snapshot. It is not saved in the Next state file or in run output.')),
        error ? h('div', { className: 'nx-banner nx-modal-error', role: 'alert' }, h(Icon, { name: 'alert', size: 15 }), h('div', { className: 'nx-grow' }, error)) : null))
    }

    function TeamEditor({ team, onClose }) {
      const app = useApp()
      const { t, snapshot } = app
      const [form, setForm] = useState({
        name: team?.name || '', description: team?.description || '', agentIds: team?.agentIds || [],
        maxConcurrency: team?.maxConcurrency ?? 3,
      })
      const [error, setError] = useState('')
      const orderedMembers = form.agentIds
        .map(id => snapshot.state.agents.find(agent => agent.id === id))
        .filter(Boolean)
      const toggle = id => setForm(current => ({
        ...current,
        agentIds: current.agentIds.includes(id) ? current.agentIds.filter(agentId => agentId !== id) : [...current.agentIds, id],
      }))
      const moveMember = (id, direction) => setForm(current => {
        const index = current.agentIds.indexOf(id)
        const target = index + direction
        if (index < 0 || target < 0 || target >= current.agentIds.length) return current
        const agentIds = [...current.agentIds]
        ;[agentIds[index], agentIds[target]] = [agentIds[target], agentIds[index]]
        return { ...current, agentIds }
      })
      const submit = async event => {
        event.preventDefault()
        setError('')
        if (!form.name.trim()) { setError('Give this team a name.'); return }
        if (form.agentIds.length === 0) { setError('Select at least one agent.'); return }
        try {
          await app.act('/teams', {
            action: team ? 'update' : 'create', id: team?.id,
            input: { name: form.name, description: form.description, agentIds: form.agentIds, maxConcurrency: Number(form.maxConcurrency) },
          })
          app.notify('success', team ? 'Team updated.' : 'Team created.')
          onClose()
        } catch (submitError) {
          setError(submitError.message)
        }
      }
      return h(Modal, {
        title: team ? `Edit ${team.name}` : 'New agent team', subtitle: 'Teams are reusable groups that feed a task, not a separate autonomous loop. Every member still runs under the same review boundary.',
        onClose,
        footer: h(React.Fragment, null,
          h(Btn, { variant: 'ghost', onClick: onClose, disabled: app.working }, t('Cancel')),
          h('button', { type: 'submit', form: 'nx-team-form', className: 'nx-btn nx-primary', disabled: app.working }, app.working ? t('Saving…') : team ? 'Save team' : 'Create team')),
      },
      h('form', { id: 'nx-team-form', onSubmit: submit },
        h('div', { className: 'nx-form-grid' },
          h(Field, { label: 'Team name', wide: true }, h('input', { className: 'nx-input', value: form.name, onChange: event => setForm({ ...form, name: event.target.value }), placeholder: 'e.g. Payments squad', maxLength: 80 })),
          h(Field, { label: 'Description', wide: true }, h('input', { className: 'nx-input', value: form.description, onChange: event => setForm({ ...form, description: event.target.value }), placeholder: 'When should someone reach for this team?' })),
          h(Field, { label: 'Concurrency limit', hint: 'Worker slots used when this team is launched (1–12).' },
            h('input', { className: 'nx-input', type: 'number', min: 1, max: 12, value: form.maxConcurrency, onChange: event => setForm({ ...form, maxConcurrency: event.target.value }) }))),
        h('div', { className: 'nx-field', style: { marginTop: '16px' } },
          h('label', { className: 'nx-field-label' }, `Execution order · ${orderedMembers.length} member${orderedMembers.length === 1 ? '' : 's'}`),
          h('div', { className: 'nx-small nx-muted', style: { marginTop: '3px' } }, 'Order controls the Sequential chain and who implements first in Review. Debate and Parallel use all selected members.'),
          orderedMembers.length === 0
            ? h(QuietEmpty, { icon: 'agents' }, 'Select members below to build the order.')
            : h('div', { className: 'nx-col', style: { gap: '5px', marginTop: '7px' } }, orderedMembers.map((agent, index) => h('div', {
              key: agent.id, className: 'nx-row', style: { border: '1px solid var(--nx-border)', borderRadius: '9px', padding: '6px 8px', gap: '7px' },
            },
            h('span', { className: 'nx-tiny nx-muted', style: { width: '17px', textAlign: 'center' } }, `${index + 1}`),
            h(Avatar, { name: agent.name, role: getRole(app, agent.role), size: 'sm' }),
            h('span', { className: 'nx-grow nx-small' }, agent.name),
            h('button', { type: 'button', className: 'nx-icon-btn', style: { width: '25px', height: '25px' }, disabled: index === 0, onClick: () => moveMember(agent.id, -1), 'aria-label': `Move ${agent.name} up`, title: 'Move up' }, h(Icon, { name: 'chevronUp', size: 13 })),
            h('button', { type: 'button', className: 'nx-icon-btn', style: { width: '25px', height: '25px' }, disabled: index === orderedMembers.length - 1, onClick: () => moveMember(agent.id, 1), 'aria-label': `Move ${agent.name} down`, title: 'Move down' }, h(Icon, { name: 'chevronDown', size: 13 })))))),
        h('div', { className: 'nx-field', style: { marginTop: '16px' } },
          h('label', { className: 'nx-field-label' }, `Members · ${form.agentIds.length} selected`),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '7px', marginTop: '5px' } },
            snapshot.state.agents.map(agent => {
              const role = getRole(app, agent.role)
              return h('label', { key: agent.id, className: 'nx-check', style: { border: '1px solid var(--nx-border)', borderRadius: '9px', padding: '8px 10px', background: form.agentIds.includes(agent.id) ? 'var(--nx-accent-soft)' : 'transparent' } },
                h('input', { type: 'checkbox', checked: form.agentIds.includes(agent.id), onChange: () => toggle(agent.id) }),
                h(Avatar, { name: agent.name, role, size: 'sm' }),
                h('span', { className: 'nx-grow' }, h('span', { style: { display: 'block', color: 'var(--nx-text)', fontWeight: 600, fontSize: '11px' } }, agent.name), h('span', { className: 'nx-tiny nx-muted' }, role.label)))
            }))),
        error ? h('div', { className: 'nx-banner nx-modal-error', role: 'alert' }, h(Icon, { name: 'alert', size: 15 }), h('div', { className: 'nx-grow' }, error)) : null))
    }

    function MemoryEditor({ memory, onClose }) {
      const app = useApp()
      const { t } = app
      const [form, setForm] = useState({
        kind: memory?.kind || 'note', title: memory?.title || '', content: memory?.content || '',
        tags: (memory?.tags || []).join(', '),
      })
      const [error, setError] = useState('')
      const submit = async event => {
        event.preventDefault()
        setError('')
        try {
          await app.act('/memory', {
            action: memory ? 'update' : 'create', id: memory?.id,
            input: { kind: form.kind, title: form.title, content: form.content, tags: form.tags.split(',').map(tag => tag.trim()).filter(Boolean) },
          })
          app.notify('success', memory ? 'Project memory updated.' : 'Project memory saved.')
          onClose()
        } catch (submitError) {
          setError(submitError.message)
        }
      }
      return h(Modal, {
        title: memory ? 'Edit project memory' : 'Add project memory',
        subtitle: 'This is user-maintained context for the current project. It is injected alongside the budgeted project evidence and can be edited or deleted at any time.',
        onClose,
        footer: h(React.Fragment, null,
          h(Btn, { variant: 'ghost', onClick: onClose, disabled: app.working }, t('Cancel')),
          h('button', { type: 'submit', form: 'nx-memory-form', className: 'nx-btn nx-primary', disabled: app.working }, app.working ? t('Saving…') : memory ? 'Save memory' : 'Add memory')),
      },
      h('form', { id: 'nx-memory-form', onSubmit: submit },
        h('div', { className: 'nx-form-grid' },
          h(Field, { label: 'Kind' }, h('select', { className: 'nx-select', value: form.kind, onChange: event => setForm({ ...form, kind: event.target.value }) }, Object.entries(MEMORY_KINDS).map(([value, label]) => h('option', { key: value, value }, label)))),
          h(Field, { label: 'Tags', hint: 'Comma separated, optional' }, h('input', { className: 'nx-input', value: form.tags, onChange: event => setForm({ ...form, tags: event.target.value }), placeholder: 'api, conventions' })),
          h(Field, { label: 'Title', wide: true }, h('input', { className: 'nx-input', value: form.title, onChange: event => setForm({ ...form, title: event.target.value }), placeholder: 'A short, searchable statement', maxLength: 160 })),
          h(Field, { label: 'Content', wide: true, hint: 'Keep it short and concrete. Decisions with their reason and constraints are the most useful memory.' },
            h('textarea', { className: 'nx-input', value: form.content, onChange: event => setForm({ ...form, content: event.target.value }), rows: 8, placeholder: 'e.g. API handlers return { data, error } and never throw for validation failures.' }))),
        error ? h('div', { className: 'nx-banner nx-modal-error', role: 'alert' }, h(Icon, { name: 'alert', size: 15 }), h('div', { className: 'nx-grow' }, error)) : null))
    }

    function SettingsDialog({ onClose }) {
      const app = useApp()
      const { t, snapshot } = app
      const settings = snapshot.state.settings
      const [form, setForm] = useState({
        defaultMode: settings.defaultMode, maxConcurrency: settings.maxConcurrency,
        maxActiveTasks: settings.maxActiveTasks, contextBudgetChars: settings.contextBudgetChars,
      })
      const [error, setError] = useState('')
      const submit = async event => {
        event.preventDefault()
        setError('')
        try {
          await app.act('/settings', { action: 'update', patch: {
            defaultMode: form.defaultMode, maxConcurrency: Number(form.maxConcurrency),
            maxActiveTasks: Number(form.maxActiveTasks), contextBudgetChars: Number(form.contextBudgetChars),
          } })
          app.notify('success', 'Workspace preferences saved.')
          onClose()
        } catch (submitError) { setError(submitError.message) }
      }
      return h(Modal, {
        title: 'Workspace settings', subtitle: 'These preferences belong to the Next orchestration layer. Theme, editor, terminal, Git and permissions remain in DSH Settings.',
        onClose, size: 'small',
        footer: h(React.Fragment, null,
          h(Btn, { variant: 'ghost', onClick: onClose, disabled: app.working }, t('Cancel')),
          h('button', { type: 'submit', form: 'nx-settings-form', className: 'nx-btn nx-primary', disabled: app.working }, app.working ? t('Saving…') : 'Save settings')),
      },
      h('form', { id: 'nx-settings-form', onSubmit: submit },
        h('div', { className: 'nx-form-grid' },
          h(Field, { label: 'Default mode', wide: true }, h('select', { className: 'nx-select', value: form.defaultMode, onChange: event => setForm({ ...form, defaultMode: event.target.value }) }, Object.entries(MODE_INFO).map(([value, info]) => h('option', { key: value, value }, `${info.label} — ${info.desc}`)))),
          h(Field, { label: 'Agent concurrency', hint: 'Maximum parallel agent calls inside a task (1–12).' }, h('input', { className: 'nx-input', type: 'number', min: 1, max: 12, value: form.maxConcurrency, onChange: event => setForm({ ...form, maxConcurrency: event.target.value }) })),
          h(Field, { label: 'Active task slots', hint: 'Tasks allowed to run at the same time (1–6).' }, h('input', { className: 'nx-input', type: 'number', min: 1, max: 6, value: form.maxActiveTasks, onChange: event => setForm({ ...form, maxActiveTasks: event.target.value }) })),
          h(Field, { label: 'Context budget', hint: 'Characters of retrieved project context per task (2,000–60,000).', wide: true }, h('input', { className: 'nx-input', type: 'number', min: 2000, max: 60000, step: 1000, value: form.contextBudgetChars, onChange: event => setForm({ ...form, contextBudgetChars: event.target.value }) }))),
        error ? h('div', { className: 'nx-banner nx-modal-error', role: 'alert' }, h(Icon, { name: 'alert', size: 15 }), h('div', { className: 'nx-grow' }, error)) : null,
        h('div', { className: 'nx-callout', style: { marginTop: '14px' } }, h(Icon, { name: 'shield', size: 16 }), h('div', null, 'Raising concurrency uses more provider quota in parallel. File changes still require review, and tasks remain cancellable.'))))
    }

    const PHASE_LABEL = {
      primary: 'Primary', parallel: 'Parallel', step: 'Sequential step',
      implementation: 'Implementation', review: 'Review', 'independent proposal': 'Independent proposal', judge: 'Judge',
    }

    function TasksView() {
      const app = useApp()
      const { snapshot, t } = app
      const { state, runtime } = snapshot
      const enabledAgents = state.agents.filter(agent => agent.enabled)
      const initialTeam = state.teams.find(team => team.agentIds.some(id => enabledAgents.some(agent => agent.id === id))) || state.teams[0]
      const [teamId, setTeamId] = useState(initialTeam?.id || '')
      const [selectedAgentIds, setSelectedAgentIds] = useState(() => new Set((initialTeam?.agentIds || []).filter(id => enabledAgents.some(agent => agent.id === id))))
      const [mode, setMode] = useState(MODE_INFO[state.settings.defaultMode] ? state.settings.defaultMode : 'parallel')
      const [prompt, setPrompt] = useState('')
      const [title, setTitle] = useState('')
      const [currentFile, setCurrentFile] = useState('')
      const [judgeAgentId, setJudgeAgentId] = useState('')
      const [reviewImplementerId, setReviewImplementerId] = useState('')
      const [expandedId, setExpandedId] = useState(() => state.tasks.find(task => task.status === 'running')?.id || null)
      const promptRef = useRef(null)
      const taskRefs = useRef({})
      const composerRef = useRef(null)
      const selectedTeam = state.teams.find(team => team.id === teamId)
      const selectedList = (teamId ? (selectedTeam?.agentIds ?? []) : [...selectedAgentIds])
        .filter(id => enabledAgents.some(agent => agent.id === id))
      const selectedSet = new Set(selectedList)
      const implementerId = selectedList.includes(reviewImplementerId) ? reviewImplementerId : (selectedList[0] || '')
      const orderedAgentIds = mode === 'review' && implementerId
        ? [implementerId, ...selectedList.filter(id => id !== implementerId)]
        : selectedList
      const plannedRuns = orderedAgentIds.length + (mode === 'debate' ? 1 : 0)
      const selectedNames = selectedList.map(id => enabledAgents.find(agent => agent.id === id)?.name || 'Unknown agent')
      const orderedNames = orderedAgentIds.map(id => enabledAgents.find(agent => agent.id === id)?.name || 'Unknown agent')
      const selectedJudgeName = judgeAgentId
        ? (enabledAgents.find(agent => agent.id === judgeAgentId)?.name || 'missing judge')
        : 'automatic (independent reviewer preferred)'
      const planError = selectedList.length === 0
        ? 'Select at least one enabled agent.'
        : mode === 'single' && selectedList.length !== 1
          ? 'Single mode runs exactly one agent. Select one agent, or choose another mode.'
          : ['sequential', 'review', 'debate'].includes(mode) && selectedList.length < 2
            ? `${MODE_INFO[mode].label} mode needs at least two selected agents${mode === 'review' ? ' (an implementer and at least one reviewer)' : ''}.`
            : ''
      const planText = selectedList.length === 0
        ? 'Select agents to preview the execution plan.'
        : mode === 'single'
          ? `${selectedNames[0]} answers directly.`
          : mode === 'parallel'
            ? `${selectedNames.join(', ')} run independently${selectedList.length > 1 ? ' in parallel' : ''}.`
            : mode === 'sequential'
              ? `Order: ${selectedNames.join(' → ')}.`
              : mode === 'review'
                ? `${orderedNames[0]} implements → ${orderedNames.slice(1).join(', ') || 'no reviewer selected'} review.`
                : `${selectedNames.join(', ')} propose independently → judge: ${selectedJudgeName}.`

      useEffect(() => {
        if (app.focusComposer > 0) {
          composerRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
          setTimeout(() => promptRef.current?.focus(), 50)
        }
      }, [app.focusComposer])

      useEffect(() => {
        if (!app.focusTaskId) return
        setExpandedId(app.focusTaskId)
        requestAnimationFrame(() => {
          taskRefs.current[app.focusTaskId]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        })
      }, [app.focusTaskId])

      useEffect(() => {
        const draft = app.taskDraft
        if (!draft) return
        if (typeof draft.prompt === 'string') setPrompt(draft.prompt)
        if (typeof draft.title === 'string') setTitle(draft.title)
        if (draft.mode && MODE_INFO[draft.mode]) setMode(draft.mode)
        if (typeof draft.currentFile === 'string') setCurrentFile(draft.currentFile)
        if (draft.teamId) {
          const team = state.teams.find(item => item.id === draft.teamId)
          if (team) {
            setTeamId(team.id)
            setSelectedAgentIds(new Set(team.agentIds.filter(id => enabledAgents.some(agent => agent.id === id))))
            setReviewImplementerId('')
          }
        } else if (Array.isArray(draft.agentIds)) {
          setTeamId('')
          setSelectedAgentIds(new Set(draft.agentIds.filter(id => enabledAgents.some(agent => agent.id === id))))
          setReviewImplementerId('')
        }
        if (draft.judgeAgentId !== undefined) setJudgeAgentId(draft.judgeAgentId || '')
        setTimeout(() => promptRef.current?.focus(), 60)
        app.clearTaskDraft?.()
      }, [app.taskDraft])

      const selectTeam = id => {
        setTeamId(id)
        setReviewImplementerId('')
        if (!id) return
        const team = state.teams.find(item => item.id === id)
        if (team) setSelectedAgentIds(new Set(team.agentIds.filter(agentId => enabledAgents.some(agent => agent.id === agentId))))
      }
      const toggleAgent = id => {
        setTeamId('')
        setReviewImplementerId('')
        setSelectedAgentIds(current => {
          const next = new Set(teamId ? selectedList : current)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }
      const submit = async event => {
        event.preventDefault()
        if (prompt.trim().length < 5) { app.notify('error', 'Describe the task in at least five characters.'); return }
        if (planError) { app.notify('error', planError); return }
        try {
          const result = await app.act('/tasks', {
            action: 'create',
            input: {
              title: title.trim() || undefined, prompt: prompt.trim(), mode,
              agentIds: orderedAgentIds, teamId: teamId || undefined,
              judgeAgentId: mode === 'debate' && judgeAgentId ? judgeAgentId : undefined,
              currentFile: currentFile.trim() || undefined, projectPath: state.settings.projectPath,
            },
          })
          setExpandedId(result.id)
          setPrompt('')
          setTitle('')
          setCurrentFile('')
          app.notify('success', `Task queued — ${plannedRuns} planned run${plannedRuns === 1 ? '' : 's'} using ${orderedAgentIds.length} agent${orderedAgentIds.length === 1 ? '' : 's'}.`)
        } catch {}
      }
      const removeTeam = team => {
        app.confirm({
          title: `Delete ${team.name}?`, tone: 'danger',
          message: 'The team template is removed. Agents and past tasks are not changed.',
          confirmLabel: 'Delete team',
          onConfirm: async () => {
            const result = await app.act('/teams', { action: 'delete', id: team.id })
            if (teamId === team.id) { setTeamId(''); setSelectedAgentIds(new Set()) }
            app.notify('success', 'Team deleted.')
            return result
          },
        })
      }

      return h('div', { className: 'nx-tab' },
        h(PanelHeader, {
          kicker: 'Orchestration', tone: 'violet', title: 'Give a team a clear brief.',
          description: 'Pick a team or any combination of agents. Parallel is fast; sequential builds a chain; review adds a checker; debate asks a neutral judge to compare independent proposals.',
        }),
        h('div', { className: 'nx-grid nx-grid-main' },
          h('form', { ref: composerRef, className: 'nx-card', onSubmit: submit, 'aria-label': 'New task' },
            h(SectionHead, { title: t('New task'), sub: 'The task and retrieved project context become the shared brief. Each agent keeps its own instructions and model.' }),
            h('div', { className: 'nx-field' },
              h('label', { htmlFor: 'nx-task-prompt' }, 'Brief'),
              h('textarea', {
                id: 'nx-task-prompt', ref: promptRef, className: 'nx-input', value: prompt, onChange: event => setPrompt(event.target.value),
                rows: 5, placeholder: 'Describe the outcome, constraints and how you will know it is done…', maxLength: 40000,
              })),
            h('div', { className: 'nx-form-grid', style: { marginTop: '12px' } },
              h(Field, { label: 'Mode', wide: true },
                h('div', { className: 'nx-segmented', role: 'group', 'aria-label': 'Orchestration mode' }, Object.entries(MODE_INFO).map(([value, info]) => h('button', {
                  key: value, type: 'button', className: cx('nx-mode-btn', mode === value ? 'nx-active' : null),
                  'aria-pressed': mode === value, onClick: () => setMode(value),
                }, h('strong', null, info.label), h('span', null, info.desc))))),
              h(Field, { label: 'Team preset', hint: 'Choose a team to load its members, or Custom and pick below.' },
                h('select', { className: 'nx-select', value: teamId, onChange: event => selectTeam(event.target.value) },
                  h('option', { value: '' }, 'Custom selection'),
                  state.teams.map(team => h('option', { key: team.id, value: team.id }, `${team.name} · ${team.agentIds.length} agents`)))),
              h(Field, { label: 'Focus file', hint: 'Optional relative path; boosts it in retrieval and is shown to every agent.' },
                h('input', { className: 'nx-input nx-mono', value: currentFile, onChange: event => setCurrentFile(event.target.value), placeholder: 'src/core/agent.ts', spellCheck: false })),
              h(Field, { label: `Agents · ${selectedList.length} selected`, wide: true },
                enabledAgents.length === 0
                  ? h('div', { className: 'nx-callout nx-warning' }, h(Icon, { name: 'alert', size: 16 }), h('div', null, 'No enabled agent profiles. Add or enable one in Agent Hub.'))
                  : h('div', { className: 'nx-row nx-row-wrap', style: { gap: '6px' } }, enabledAgents.map(agent => {
                    const role = getRole(app, agent.role)
                    const checked = selectedSet.has(agent.id)
                    return h('button', {
                      key: agent.id, type: 'button', className: 'nx-chip', 'aria-pressed': checked,
                      style: checked ? { borderColor: 'var(--nx-accent-border)', background: 'var(--nx-accent-soft)', color: 'var(--nx-text)' } : null,
                      onClick: () => toggleAgent(agent.id), title: `${role.label} · ${modelLabel(agent)}`,
                    },
                    h(Avatar, { name: agent.name, role, size: 'sm' }),
                    h('span', null, agent.name),
                    checked ? h(Icon, { name: 'check', size: 12 }) : null)
                  }))),
              h('div', { className: 'nx-field nx-wide' },
                h('div', { className: cx('nx-callout', planError ? 'nx-warning' : null) },
                  h(Icon, { name: planError ? 'alert' : 'shield', size: 16 }),
                  h('div', { className: 'nx-grow' },
                    h('strong', { className: 'nx-small' }, 'Execution plan'),
                    h('div', { className: 'nx-small nx-muted', style: { marginTop: '2px' } }, planText),
                    planError ? h('div', { style: { marginTop: '5px', color: 'var(--nx-warning)' } }, planError) : null))),
              mode === 'review' ? h(Field, { label: 'Implementer', hint: 'Runs first; the remaining selected agents review its output.' },
                h('select', { className: 'nx-select', value: implementerId, disabled: selectedList.length < 2, onChange: event => setReviewImplementerId(event.target.value) },
                  selectedList.length === 0 ? h('option', { value: '' }, 'Select agents first') : selectedList.map(id => h('option', { key: id, value: id }, enabledAgents.find(agent => agent.id === id)?.name || id)))) : null,
              h(Field, { label: 'Title', hint: 'Optional. Defaults to the first line of the brief.' }, h('input', { className: 'nx-input', value: title, onChange: event => setTitle(event.target.value), placeholder: 'Short task label', maxLength: 160 })),
              h(Field, { label: 'Judge override', hint: 'Debate only. Defaults to a reviewer outside the participants when one exists.' },
                h('select', { className: 'nx-select', value: judgeAgentId, disabled: mode !== 'debate', onChange: event => setJudgeAgentId(event.target.value) },
                  h('option', { value: '' }, 'Choose automatically'),
                  enabledAgents.map(agent => h('option', { key: agent.id, value: agent.id }, `${agent.name} · ${getRole(app, agent.role).label}`)))),
              h('div', { className: 'nx-field nx-wide', style: { paddingTop: '4px' } },
                h('div', { className: 'nx-row nx-between nx-row-wrap', style: { gap: '10px' } },
                  h('span', { className: 'nx-tiny nx-muted' }, 'Every proposal opens in Review. No file is written until you press Apply.'),
                  h('div', { className: 'nx-row' },
                    h('span', { className: 'nx-tiny nx-muted' }, `${MODE_INFO[mode]?.label} · ${plannedRuns} planned run${plannedRuns === 1 ? '' : 's'}`),
                    h('button', { type: 'submit', className: 'nx-btn nx-primary', disabled: app.working || Boolean(planError) }, app.working ? t('Working…') : t('Run task'), h(Icon, { name: 'play', size: 14 }))))))),
          h('aside', { className: 'nx-card' },
            h(SectionHead, { title: 'Teams', sub: 'Reusable groups of agents.', actions: h(Btn, { small: true, variant: 'ghost', icon: 'plus', onClick: () => app.openDialog('team', { team: null }) }, 'Add team') }),
            state.teams.length === 0
              ? h(EmptyState, { icon: 'agents', title: 'No teams yet', description: 'Build a team and reuse it here.', action: h(Btn, { small: true, icon: 'plus', onClick: () => app.openDialog('team', { team: null }) }, 'Add team') })
              : h('div', { className: 'nx-col', style: { gap: '9px' } }, state.teams.map(team => {
                const members = team.agentIds.map(id => state.agents.find(agent => agent.id === id)).filter(Boolean)
                return h('div', { key: team.id, style: { border: '1px solid ' + (teamId === team.id ? 'var(--nx-accent-border)' : 'var(--nx-border)'), borderRadius: '11px', padding: '10px', background: teamId === team.id ? 'var(--nx-accent-soft)' : 'transparent' } },
                  h('div', { className: 'nx-row', style: { alignItems: 'flex-start' } },
                    h('div', { className: 'nx-grow' },
                      h('div', { className: 'nx-row', style: { gap: '6px' } },
                        h('span', { className: 'nx-roster-name' }, team.name),
                        teamId === team.id ? h(Badge, { tone: 'accent' }, 'Selected') : null),
                      team.description ? h('div', { className: 'nx-agent-desc', style: { marginTop: '3px' } }, team.description) : null),
                    h('div', { className: 'nx-row', style: { gap: '2px' } },
                      h(Btn, { small: true, variant: 'ai', onClick: () => selectTeam(team.id) }, 'Use'),
                      h('button', { type: 'button', className: 'nx-icon-btn', style: { width: '27px', height: '27px' }, title: 'Edit team', 'aria-label': `Edit ${team.name}`, onClick: () => app.openDialog('team', { team }) }, h(Icon, { name: 'edit', size: 13 })),
                      h('button', { type: 'button', className: 'nx-icon-btn', style: { width: '27px', height: '27px' }, title: 'Delete team', 'aria-label': `Delete ${team.name}`, onClick: () => removeTeam(team) }, h(Icon, { name: 'trash', size: 13 })))),
                  h('div', { className: 'nx-row', style: { marginTop: '8px' } },
                    h('div', { className: 'nx-avatar-stack' }, members.slice(0, 5).map(agent => h(Avatar, { key: agent.id, name: agent.name, role: getRole(app, agent.role), size: 'sm' }))),
                    h('span', { className: 'nx-tiny nx-muted', style: { marginLeft: '6px' } }, `${members.length} member${members.length === 1 ? '' : 's'} · ${team.maxConcurrency ?? '—'} slot${team.maxConcurrency === 1 ? '' : 's'}`)))
              })))),
        h('section', { className: 'nx-stack' },
          h(SectionHead, {
            title: 'Task history', sub: `${state.tasks.length} task${state.tasks.length === 1 ? '' : 's'} recorded. Expand one to inspect agent runs, usage and output.`,
          }),
          state.tasks.length === 0
            ? h(EmptyState, { icon: 'tasks', title: 'No tasks have run', description: 'Write a brief above and start your first orchestrated task.' })
            : [...state.tasks].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(task => h(TaskAccordion, {
              key: task.id, task, expanded: expandedId === task.id, onToggle: () => setExpandedId(current => current === task.id ? null : task.id),
              registerRef: element => { taskRefs.current[task.id] = element },
            }))))
    }

    function RunOutput({ run }) {
      const app = useApp()
      const [open, setOpen] = useState(run.status === 'running')
      const text = run.displayOutput || run.output || ''
      useEffect(() => {
        if (run.status === 'running' && !open) setOpen(true)
      }, [run.status])
      return h('div', { className: 'nx-run-output' },
        h('div', { className: 'nx-row nx-between nx-row-wrap', style: { paddingTop: '2px' } },
          h('button', { type: 'button', className: 'nx-output-toggle', 'aria-expanded': open, onClick: () => setOpen(value => !value) }, open ? 'Hide output' : text ? 'Show output' : 'Show details'),
          run.proposalIds?.length ? h('button', { type: 'button', className: 'nx-output-toggle', onClick: () => app.setTab('review') }, `${run.proposalIds.length} proposed change${run.proposalIds.length === 1 ? '' : 's'} → Review`) : null),
        open
          ? (text
            ? h(MarkdownLite, { text })
            : h('div', { className: 'nx-small nx-muted', style: { padding: '6px 0 2px' } }, run.status === 'running' ? 'Waiting for the first token…' : run.status === 'completed' ? 'The agent returned no visible text.' : 'No output was retained.'))
          : null)
    }

    function ToolCallInspector({ run }) {
      const calls = run.toolCalls || []
      if (calls.length === 0) return null
      const label = { completed: 'Completed', error: 'Error', running: 'Running', cancelled: 'Cancelled' }
      const tone = { completed: 'success', error: 'error', running: 'accent', cancelled: 'warning' }
      return h('details', { className: 'nx-tool-calls', open: run.status === 'running' ? true : undefined },
        h('summary', { className: 'nx-tool-calls-summary' },
          h(Icon, { name: 'cpu', size: 14 }),
          h('span', { className: 'nx-grow' }, `Tool calls · ${calls.length}`),
          h('span', { className: 'nx-tiny nx-muted' }, `${run.toolRounds || 0} round${run.toolRounds === 1 ? '' : 's'} · ${run.modelCalls || 1} model call${run.modelCalls === 1 ? '' : 's'}`)),
        h('div', { className: 'nx-tool-call-list' }, calls.map(call => h('details', { key: call.localId, className: 'nx-tool-call', open: call.status === 'error' ? true : undefined },
          h('summary', { className: 'nx-tool-call-head' },
            h('span', { className: 'nx-tool-call-name nx-mono' }, call.name || 'tool'),
            h('span', { className: 'nx-tool-call-id nx-tiny nx-muted nx-mono' }, call.callId || ''),
            h('span', { className: 'nx-grow' }),
            call.durationMs !== null && call.durationMs !== undefined ? h('span', { className: 'nx-tiny nx-muted' }, formatDuration(call.durationMs)) : null,
            h(Badge, { tone: tone[call.status] || 'neutral', dot: call.status === 'running' }, label[call.status] || call.status)),
          h('div', { className: 'nx-tool-call-body' },
            call.error ? h('div', { className: 'nx-tool-call-error' }, call.error) : null,
            h('div', { className: 'nx-tool-call-label' }, 'Arguments'),
            h('pre', { className: 'nx-tool-call-pre' }, call.argumentsPreview || '{}'),
            h('div', { className: 'nx-tool-call-label' }, 'Result summary'),
            h('div', { className: 'nx-tool-call-result' }, call.resultSummary || (call.status === 'running' ? 'Waiting for the tool result…' : 'No result summary was recorded.')))))))
    }

    function RunView({ run }) {
      const app = useApp()
      const { state } = app
      const agent = state.agents.find(item => item.id === run.agentId)
      const role = getRole(app, run.role || agent?.role)
      return h('article', { className: 'nx-run' },
        h('div', { className: 'nx-run-head' },
          h(Avatar, { name: run.agentName, role, size: 'sm' }),
          h('div', { className: 'nx-grow', style: { minWidth: '0' } },
            h('div', { className: 'nx-row nx-row-wrap', style: { gap: '6px' } },
              h('span', { className: 'nx-run-title' }, run.agentName || 'Agent'),
              h('span', { className: 'nx-run-meta' }, PHASE_LABEL[run.phase] || run.phase),
              h(StatusBadge, { status: run.status }),
              extraAttempts(run) ? h(Badge, { tone: 'warning' }, `${run.attempts} attempts`) : null),
            h('div', { className: 'nx-run-meta', style: { marginTop: '3px' } },
              `${run.providerLabel || 'DSH'} · ${run.model || 'model'}`,
              run.durationMs !== null && run.durationMs !== undefined ? ` · ${formatDuration(run.durationMs)}` : '',
              run.inputTokens || run.outputTokens ? ` · ${formatNumber(run.inputTokens)} in / ${formatNumber(run.outputTokens)} out` : '',
              run.toolCalls?.length ? ` · ${run.toolCalls.length} tool call${run.toolCalls.length === 1 ? '' : 's'}` : '',
              Number.isFinite(run.costUsd) ? ` · est. $${run.costUsd.toFixed(4)}` : '')),
          h(Icon, { name: run.phase === 'judge' ? 'shield' : 'spark', size: 15 })),
        run.error ? h('div', { className: 'nx-callout nx-error', style: { margin: '0 10px 10px' } }, h(Icon, { name: 'alert', size: 15 }), h('div', { className: 'nx-grow' }, run.error)) : null,
        run.parseErrors?.length ? h('div', { className: 'nx-callout nx-warning', style: { margin: '0 10px 10px' } }, h(Icon, { name: 'alert', size: 15 }), h('div', { className: 'nx-grow' }, `${run.parseErrors.length} edit block${run.parseErrors.length === 1 ? '' : 's'} could not be parsed and ${run.parseErrors.length === 1 ? 'was' : 'were'} not proposed: ${run.parseErrors.join(' ')}`)) : null,
        run.toolWarning ? h('div', { className: 'nx-callout nx-warning', style: { margin: '0 10px 10px' } }, h(Icon, { name: 'clock', size: 15 }), h('div', { className: 'nx-grow' }, run.toolWarning)) : null,
        h(ToolCallInspector, { run }),
        h(RunOutput, { run }))
    }

    function TaskAccordion({ task, expanded, onToggle, registerRef }) {
      const app = useApp()
      const { state, runtime, t } = app
      const runs = state.runs.filter(run => run.taskId === task.id)
      const active = task.status === 'running'
      const queuedInQueue = task.status === 'queued' && runtime.queuedTaskIds?.includes(task.id)
      const isTerminal = ['completed', 'partial', 'failed', 'cancelled', 'interrupted'].includes(task.status)
      const models = [...new Set(runs.map(run => run.model).filter(Boolean))]
      const totalTokens = runs.reduce((sum, run) => sum + (run.inputTokens || 0) + (run.outputTokens || 0), 0)
      const runningRun = runs.find(run => run.status === 'running')
      const canRerun = task.agentIds.length > 0 && task.agentIds.every(id => {
        const agent = state.agents.find(item => item.id === id)
        return Boolean(agent?.enabled)
      })
      const cancel = async () => {
        try {
          const result = await app.act('/tasks', { action: 'cancel', id: task.id })
          app.notify('success', result.requested ? 'Cancellation requested.' : 'Task cancelled.')
        } catch {}
      }
      const remove = () => {
        app.confirm({
          title: `Delete “${task.title}”?`, tone: 'danger',
          message: 'This removes the task from history together with its runs, outputs and review records. It never deletes project files.',
          confirmLabel: 'Delete task',
          onConfirm: async () => {
            const result = await app.act('/tasks', { action: 'delete', id: task.id })
            app.notify('success', 'Task removed from history.')
            return result
          },
        })
      }
      const rerun = async () => {
        try {
          const result = await app.act('/tasks', {
            action: 'create',
            input: {
              title: task.title, prompt: task.prompt, mode: task.mode, agentIds: task.agentIds,
              teamId: task.teamId || undefined, currentFile: task.currentFile || undefined,
              judgeAgentId: task.mode === 'debate' && state.agents.some(agent => agent.id === task.judgeAgentId && agent.enabled)
                ? task.judgeAgentId : undefined,
              maxConcurrency: task.maxConcurrency,
              projectPath: task.projectPath,
            },
          })
          app.focusTask(result.id)
          app.notify('success', 'Task submitted again with the same brief and settings.')
        } catch {}
      }
      const runQueued = async () => {
        try {
          await app.act('/tasks', { action: 'run', id: task.id })
          app.notify('success', 'Queued task started.')
        } catch {}
      }
      return h('article', { ref: registerRef, className: 'nx-task-card', 'data-active': String(task.status === 'running'), 'data-task-id': task.id },
        h('div', { className: 'nx-task-summary' },
          h('button', { type: 'button', className: 'nx-task-toggle', 'aria-expanded': expanded, onClick: onToggle },
            h('span', { style: { transform: expanded ? 'rotate(90deg)' : 'none', transition: 'transform .18s var(--nx-ease)', color: 'var(--nx-muted)' } }, h(Icon, { name: 'chevronRight', size: 14 })),
            h('span', { className: 'nx-grow', style: { minWidth: 0 } },
              h('span', { className: 'nx-task-title', style: { display: 'block' } }, task.title),
              h('span', { className: 'nx-task-meta' },
                h(StatusBadge, { status: task.status }),
                h(Badge, { tone: 'neutral' }, MODE_INFO[task.mode]?.label || task.mode),
                h('span', null, relativeTime(task.createdAt)),
                runs.length > 0 ? h('span', null, `${runs.length} run${runs.length === 1 ? '' : 's'}`) : null,
                totalTokens > 0 ? h('span', null, `${formatNumber(totalTokens)} tokens`) : null,
                runningRun ? h('span', { style: { color: 'var(--nx-accent)' } }, `${runningRun.agentName} working`) : null,
                models.length > 0 ? h('span', { className: 'nx-ellipsis', style: { maxWidth: '220px' } }, models[0] + (models.length > 1 ? ` +${models.length - 1}` : '')) : null))),
          h('span', { className: 'nx-task-side' },
            task.status === 'running' ? h(Btn, { small: true, variant: 'danger', icon: 'stop', onClick: cancel, disabled: app.working }, 'Cancel') : null,
            queuedInQueue ? h(Btn, { small: true, variant: 'ghost', icon: 'stop', onClick: cancel, disabled: app.working }, 'Cancel') : null,
            task.status === 'queued' && !queuedInQueue ? h(Btn, { small: true, variant: 'primary', icon: 'play', onClick: runQueued, disabled: app.working }, 'Run') : null,
            isTerminal && canRerun ? h(Btn, { small: true, variant: 'ghost', icon: 'play', onClick: rerun, disabled: app.working }, 'Run again') : null)),
        expanded ? h('div', { className: 'nx-task-body' },
          h('div', { className: 'nx-row nx-row-wrap nx-small nx-muted' },
            h('span', null, `Created ${formatDate(task.createdAt)}`),
            task.startedAt ? h('span', null, `· started ${formatDate(task.startedAt)}`) : null,
            task.endedAt ? h('span', null, `· ended ${formatDate(task.endedAt)}`) : null,
            h('span', null, `· ${task.agentIds.length} agent${task.agentIds.length === 1 ? '' : 's'}`),
            task.contextChars ? h('span', null, `· ${formatNumber(task.contextChars)} context chars`) : null),
          isTerminal && !canRerun ? h('div', { className: 'nx-callout nx-warning' }, h(Icon, { name: 'alert', size: 16 }), h('div', { className: 'nx-grow' }, 'This task cannot be run again as-is because at least one of its agents is disabled or has been deleted. Enable the agent or compose a new task from the remaining team.')) : null,
          task.error ? h('div', { className: 'nx-callout nx-error' }, h(Icon, { name: 'alert', size: 16 }), h('div', { className: 'nx-grow' }, task.error)) : null,
          task.warning ? h('div', { className: 'nx-callout nx-warning' }, h(Icon, { name: 'alert', size: 16 }), h('div', { className: 'nx-grow' }, task.warning)) : null,
          task.summary ? h('div', { className: 'nx-task-summary-text' }, h(MarkdownLite, { text: task.summary })) : null,
          task.contextFiles?.length ? h('div', { className: 'nx-row nx-row-wrap', style: { gap: '5px' } },
            h('span', { className: 'nx-tiny nx-muted' }, 'Retrieved context:'),
            task.contextFiles.map(file => h('span', { key: file.path, className: 'nx-provider-chip nx-mono', title: `lines ${file.startLine}–${file.endLine}` }, file.path))) : null,
          runs.length === 0
            ? h('div', { className: 'nx-callout' }, h(Icon, { name: task.status === 'queued' ? 'clock' : 'alert', size: 16 }), h('div', null, task.status === 'queued' ? (queuedInQueue ? 'Waiting for an available task slot.' : 'This task is queued but not currently scheduled. Press Run to start it.') : 'No agent run was recorded for this task.'))
            : h('div', { className: 'nx-col', style: { gap: '8px' } }, runs.map(run => h(RunView, { key: run.id, run }))),
          h('div', { className: 'nx-row nx-between nx-row-wrap', style: { paddingTop: '2px' } },
            h('span', { className: 'nx-tiny nx-muted' }, 'Output is untrusted model text. Only Apply writes files, and only after a hash and snippet conflict check.'),
            isTerminal ? h(Btn, { small: true, variant: 'danger', icon: 'trash', onClick: remove, disabled: app.working }, 'Delete task') : null))
          : null)
    }

    function DiffLines({ text, tone, plain = false }) {
      const lines = String(text ?? '').split(/\r?\n/)
      return h('div', { className: cx('nx-diff-lines', tone === 'remove' ? 'nx-diff-remove' : 'nx-diff-add', plain ? 'nx-diff-plain' : null) },
        lines.map((line, index) => h('span', { key: index, className: cx('nx-diff-line', line.length === 0 ? 'nx-diff-empty' : null) }, line.length ? line : ' ')))
    }

    function ProposalFile({ file, defaultOpen, diffMode = 'inline' }) {
      return h('details', { className: 'nx-file-diff', open: defaultOpen || undefined },
        h('summary', null,
          h(Icon, { name: 'review', size: 14 }),
          h('span', { className: 'nx-mono nx-grow' }, file.path),
          h(Badge, { tone: 'accent' }, `${file.edits.length} edit${file.edits.length === 1 ? '' : 's'}`),
          h('span', { className: 'nx-tiny nx-muted' }, `${formatNumber(file.bytesBefore)} → ${formatNumber(file.bytesAfter)} bytes`)),
        h('div', { className: 'nx-file-diff-body' }, file.edits.map((edit, index) => h('div', { key: index },
          h('div', { className: 'nx-edit-label' }, `Edit ${index + 1} · exact snippet replacement`),
          diffMode === 'split'
            ? h('div', { className: 'nx-side-diff', style: { marginTop: '4px' } },
              h('div', { className: 'nx-side-diff-col' },
                h('div', { className: 'nx-side-diff-label' }, 'Current'),
                h(DiffLines, { text: edit.search, tone: 'remove', plain: true })),
              h('div', { className: 'nx-side-diff-col' },
                h('div', { className: 'nx-side-diff-label' }, 'Proposed'),
                h(DiffLines, { text: edit.replace, tone: 'add', plain: true })))
            : h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' } },
              h(DiffLines, { text: edit.search, tone: 'remove' }),
              h(DiffLines, { text: edit.replace, tone: 'add' }))))))
    }

    function ReviewView({ initialDiffMode = 'inline' } = {}) {
      const app = useApp()
      const { snapshot, t } = app
      const { state } = snapshot
      const [diffMode, setDiffMode] = useState(initialDiffMode)
      const order = { pending: 0, conflict: 1, invalid: 2, applied: 3, rejected: 4 }
      const proposals = [...state.proposals].sort((a, b) => {
        const statusOrder = (order[a.status] ?? 9) - (order[b.status] ?? 9)
        return statusOrder || String(b.createdAt).localeCompare(String(a.createdAt))
      })
      const pending = proposals.filter(proposal => proposal.status === 'pending')
      const reviewed = state.proposals.filter(proposal => proposal.status === 'applied' || proposal.status === 'rejected').length
      const apply = proposal => {
        app.confirm({
          title: 'Apply this reviewed change set?',
          message: `Next will re-check ${proposal.files.length} file${proposal.files.length === 1 ? '' : 's'} and write them atomically per file. If any file changed since the proposal was created, that file's whole proposal is rejected.`,
          confirmLabel: 'Apply reviewed changes',
          onConfirm: async () => {
            const result = await app.act('/proposals', { action: 'apply', id: proposal.id })
            app.notify('success', `Applied ${result.appliedFiles.length} file${result.appliedFiles.length === 1 ? '' : 's'}. The project index was invalidated.`)
            return result
          },
        })
      }
      const reject = async proposal => {
        try {
          await app.act('/proposals', { action: 'reject', id: proposal.id })
          app.notify('success', 'Proposal rejected. No files were changed.')
        } catch {}
      }
      return h('div', { className: 'nx-tab' },
        h(PanelHeader, {
          kicker: 'Review queue', tone: 'violet', title: 'Nothing lands without your say-so.',
          description: 'Agent edit proposals become exact snippet replacements. Inspect them inline or side by side; the Host re-checks file hashes and uniqueness at apply time and refuses conflicts.',
          actions: proposals.length > 0 ? h('div', { className: 'nx-tabs', role: 'group', 'aria-label': 'Diff presentation' },
            h('button', { type: 'button', className: cx('nx-tab-btn', diffMode === 'inline' ? 'nx-active' : null), 'aria-pressed': diffMode === 'inline', onClick: () => setDiffMode('inline') }, 'Inline'),
            h('button', { type: 'button', className: cx('nx-tab-btn', diffMode === 'split' ? 'nx-active' : null), 'aria-pressed': diffMode === 'split', onClick: () => setDiffMode('split') }, 'Side-by-side')) : null,
        }),
        h('div', { className: 'nx-grid nx-grid-3' },
          h(Metric, { label: 'Pending review', value: formatNumber(pending.length), sub: pending.length > 0 ? 'Waiting for an explicit Apply' : 'The queue is clear', icon: 'review', tone: pending.length > 0 ? 'warning' : 'success' }),
          h(Metric, { label: 'Applied change sets', value: formatNumber(state.proposals.filter(proposal => proposal.status === 'applied').length), sub: `${reviewed} decided proposal${reviewed === 1 ? '' : 's'} in total`, icon: 'check', tone: 'success' }),
          h(Metric, { label: 'Conflicts caught', value: formatNumber(state.proposals.filter(proposal => proposal.status === 'conflict').length), sub: 'External edits protected by content hashes', icon: 'shield' })),
        proposals.length === 0
          ? h(EmptyState, { icon: 'review', title: 'No proposed edits yet', description: 'Run a task with an agent whose permission is “propose edits”. The agent writes a dsh-next-edits block, and it appears here as a watched diff — never as a silent write.', action: h(Btn, { variant: 'ai', icon: 'tasks', onClick: () => app.setTab('tasks') }, 'Create a task') })
          : h('div', { className: 'nx-col', style: { gap: '13px' } }, proposals.map(proposal => {
            const isPending = proposal.status === 'pending'
            const note = proposal.decisionNote
            return h('article', { key: proposal.id, className: 'nx-card nx-proposal-card' },
              h('div', { className: 'nx-proposal-head' },
                h('span', { style: { width: '33px', height: '33px', borderRadius: '11px', display: 'grid', placeItems: 'center', background: 'var(--nx-accent-soft)', color: 'var(--nx-accent)', flex: '0 0 auto' } }, h(Icon, { name: proposal.status === 'conflict' ? 'alert' : proposal.status === 'applied' ? 'check' : 'review', size: 17 })),
                h('div', { className: 'nx-grow' },
                  h('div', { className: 'nx-row nx-row-wrap', style: { gap: '7px' } },
                    h('h3', { className: 'nx-proposal-title' }, proposal.summary || 'Proposed edit'),
                    h(StatusBadge, { status: proposal.status })),
                  h('div', { className: 'nx-proposal-meta' },
                    `${proposal.agentName || 'Agent'} · ${proposal.files?.length || 0} file${proposal.files?.length === 1 ? '' : 's'} · ${relativeTime(proposal.createdAt)}${proposal.decidedAt ? ` · decided ${relativeTime(proposal.decidedAt)}` : ''}`)),
                isPending ? h('div', { className: 'nx-row' },
                  h(Btn, { variant: 'primary', icon: 'check', onClick: () => apply(proposal), disabled: app.working }, 'Apply'),
                  h(Btn, { variant: 'ghost', onClick: () => reject(proposal), disabled: app.working }, t('Reject'))) : null),
              note ? h('div', { className: cx('nx-callout', proposal.status === 'conflict' || proposal.status === 'invalid' ? 'nx-error' : null) }, h(Icon, { name: 'alert', size: 16 }), h('div', { className: 'nx-grow' }, note)) : null,
              proposal.errors?.length > 0 ? h('div', { className: 'nx-callout nx-error' }, h(Icon, { name: 'alert', size: 16 }), h('div', { className: 'nx-grow' }, h('strong', null, 'No edits were proposed.'), h('div', { style: { marginTop: '4px' } }, proposal.errors.join(' ')))) : null,
              proposal.files?.length > 0 ? h('div', { className: 'nx-col', style: { gap: '7px' } }, proposal.files.map(file => h(ProposalFile, { key: file.path, file, defaultOpen: proposal.files.length === 1, diffMode }))) : null,
              !isPending && ['invalid', 'conflict'].includes(proposal.status) ? h('div', { className: 'nx-row nx-between' },
                h('span', { className: 'nx-tiny nx-muted' }, proposal.status === 'conflict' ? 'A later attempt will re-check the current file; this proposal cannot be applied as-is.' : 'Ask the agent for a corrected proposal or create a new task.'),
                h(Btn, { small: true, variant: 'ghost', onClick: () => reject(proposal), disabled: app.working }, 'Dismiss')) : null,
              isPending ? h('div', { className: 'nx-tiny nx-muted' }, 'Apply re-checks every original SHA-256 hash and every exact search match. No auto-apply, no auto-push.') : null)
          })),
        h('div', { className: 'nx-callout' },
          h(Icon, { name: 'shield', size: 16 }),
          h('div', null, 'Review is a read-only view of the proposal. Reject leaves the files untouched. Applied proposals record the files they wrote; use Git in DSH to inspect, revert or commit any accepted change.')))
    }

    function MemoryView() {
      const app = useApp()
      const { snapshot, t } = app
      const { state, runtime } = snapshot
      const projectPath = state.settings.projectPath || ''
      const project = runtime.project
      const [pathValue, setPathValue] = useState(projectPath)
      const [query, setQuery] = useState('')
      const [search, setSearch] = useState({ loading: false, query: '', results: null, error: '' })
      const languages = (project?.languages || []).slice(0, 7)
      const maxLanguageBytes = Math.max(1, ...languages.map(language => language.bytes || 0))
      const memories = state.memories.filter(memory => memory.projectPath === projectPath).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))

      useEffect(() => { setPathValue(projectPath) }, [projectPath])
      useEffect(() => { setSearch({ loading: false, query: '', results: null, error: '' }) }, [projectPath])

      const applyPath = async event => {
        event.preventDefault()
        if (!pathValue.trim()) { app.notify('error', 'Enter a project folder path.'); return }
        try {
          await app.act('/project', { action: 'setPath', projectPath: pathValue.trim() })
          app.notify('success', 'Project folder updated. The index is being built on demand.')
        } catch {}
      }
      const browse = async () => {
        try {
          const workspace = app.ctx.get?.('uiWorkspace') ?? app.ctx.uiWorkspace
          if (!workspace?.pickDirectory) { app.notify('error', 'This DSH host does not expose a directory picker. Enter the path manually.'); return }
          const picked = await workspace.pickDirectory()
          if (picked) {
            setPathValue(picked)
            await app.act('/project', { action: 'setPath', projectPath: picked })
            app.notify('success', 'Project folder updated.')
          }
        } catch (error) { app.notify('error', error.message) }
      }
      const rescan = async () => {
        try {
          const result = await app.act('/project', { action: 'scan', force: true })
          app.notify('success', `Indexed ${formatNumber(result.fileCount)} files and ${formatNumber(result.symbolCount)} symbols.`)
        } catch {}
      }
      const runSearch = async event => {
        event.preventDefault()
        const text = query.trim()
        if (!text) { setSearch({ loading: false, query: '', results: null, error: '' }); return }
        setSearch({ loading: true, query: text, results: null, error: '' })
        try {
          const data = await apiRequest(`/project/search?q=${encodeURIComponent(text)}&limit=20`)
          setSearch({ loading: false, query: text, results: data.results || [], error: '' })
        } catch (error) {
          setSearch({ loading: false, query: text, results: [], error: error.message })
        }
      }
      const removeMemory = memory => {
        app.confirm({
          title: `Delete “${memory.title}”?`, tone: 'danger',
          message: 'This project knowledge will stop being injected into future task context. It can only be restored by adding it again.',
          confirmLabel: 'Delete memory',
          onConfirm: async () => {
            const result = await app.act('/memory', { action: 'delete', id: memory.id })
            app.notify('success', 'Memory entry deleted.')
            return result
          },
        })
      }
      return h('div', { className: 'nx-tab' },
        h(PanelHeader, {
          kicker: 'Project memory & intelligence', tone: 'violet', title: 'Project context, on your terms.',
          description: 'Next scans a bounded index for files, languages and symbols, retrieves only relevant excerpts for a task, and combines them with project-scoped memory you can inspect, edit and remove.',
        }),
        h('section', { className: 'nx-card' },
          h(SectionHead, { title: 'Project & index', sub: 'The index is local and read-only. Choose a folder, search it, or rebuild its metadata after large external edits.' }),
          h('form', { className: 'nx-query-row', onSubmit: applyPath, style: { marginBottom: '13px' } },
            h('input', { className: 'nx-input nx-mono', value: pathValue, onChange: event => setPathValue(event.target.value), 'aria-label': 'Project folder path', placeholder: 'C:\\path\\to\\project', spellCheck: false }),
            h(Btn, { icon: 'folder', variant: 'primary', type: 'submit', disabled: app.working }, 'Set folder'),
            h(Btn, { icon: 'folder', onClick: browse, disabled: app.working }, 'Browse'),
            h(Btn, { icon: 'refresh', onClick: rescan, disabled: app.working }, app.working ? t('Working…') : t('Refresh index'))),
          project?.error
            ? h('div', { className: 'nx-banner', role: 'alert' }, h(Icon, { name: 'alert', size: 16 }), h('div', { className: 'nx-grow' }, `The project could not be indexed: ${project.error}`))
            : h('div', { className: 'nx-grid nx-grid-2' },
              h('div', { className: 'nx-col', style: { gap: '11px' } },
                h('div', { className: 'nx-row nx-row-wrap' },
                  h(Badge, { tone: 'accent' }, `${formatNumber(project?.fileCount || 0)} text files`),
                  h(Badge, { tone: 'neutral' }, `${formatNumber(project?.symbolCount || 0)} symbols`),
                  h(Badge, { tone: 'neutral' }, `${formatNumber(project?.languages?.length || 0)} languages`),
                  project?.truncated ? h(Badge, { tone: 'warning' }, 'Index capped') : null),
                h('div', { className: 'nx-small nx-muted' },
                  project?.scannedAt ? `Last indexed ${formatDate(project.scannedAt)}. ` : 'Not indexed yet. ',
                  'Next skips dependencies, build output and binaries. A task prompt receives only a small budgeted selection, never the whole repository.'),
                project?.topLevel?.directories?.length || project?.topLevel?.files?.length
                  ? h('div', { className: 'nx-row nx-row-wrap', style: { gap: '5px' } },
                    (project.topLevel.directories || []).slice(0, 10).map(name => h('span', { key: `d-${name}`, className: 'nx-provider-chip' }, h(Icon, { name: 'folder', size: 11 }), name)),
                    (project.topLevel.files || []).slice(0, 10).map(name => h('span', { key: `f-${name}`, className: 'nx-provider-chip' }, name)))
                  : null),
              h('div', null,
                languages.length > 0
                  ? languages.map(language => h('div', { key: language.language, className: 'nx-lang-row' },
                    h('span', { className: 'nx-lang-name' }, language.language),
                    h('div', { className: 'nx-lang-track', title: `${formatNumber(language.bytes)} bytes across ${formatNumber(language.files)} files` }, h('span', { style: { width: `${Math.max(4, Math.round((language.bytes / maxLanguageBytes) * 100))}%` } })),
                    h('span', { className: 'nx-lang-count' }, formatNumber(language.files))))
                  : h('div', { className: 'nx-callout' }, h(Icon, { name: 'folder', size: 16 }), h('div', null, 'No files have been indexed yet. Set a project folder above.'))))),
        h('section', { className: 'nx-card' },
          h(SectionHead, { title: 'Search the project', sub: 'Search paths, extracted symbols and indexed text. Results show the matching line so you can judge relevance before asking an agent.' }),
          h('form', { className: 'nx-query-row', onSubmit: runSearch },
            h('input', { className: 'nx-input', value: query, onChange: event => setQuery(event.target.value), placeholder: 'Search symbols, paths or text — e.g. AgentLoop', 'aria-label': 'Search project index' }),
            h(Btn, { type: 'submit', variant: 'primary', icon: 'search', disabled: search.loading }, search.loading ? 'Searching…' : 'Search')),
          search.error ? h('div', { className: 'nx-banner', style: { marginTop: '11px' } }, h(Icon, { name: 'alert', size: 15 }), h('div', { className: 'nx-grow' }, search.error)) : null,
          search.results !== null
            ? h('div', { style: { marginTop: '13px' } },
              h('div', { className: 'nx-tiny nx-muted', style: { marginBottom: '5px' } }, `${search.results.length} result${search.results.length === 1 ? '' : 's'} for “${search.query}” — highest relevance first`),
              search.results.length === 0
                ? h('div', { className: 'nx-callout' }, h(Icon, { name: 'search', size: 16 }), h('div', null, 'No indexed file matched. Try a shorter term, or refresh the index if files changed outside Next.'))
                : search.results.map(result => h('div', { key: result.path, className: 'nx-search-result' },
                  h('div', { className: 'nx-row nx-row-wrap', style: { gap: '7px' } },
                    h('span', { className: 'nx-search-path' }, result.path),
                    h(Badge, { tone: 'neutral' }, result.language),
                    h('span', { className: 'nx-tiny nx-muted' }, `relevance ${result.score}`)),
                  h('div', { className: 'nx-search-snippet nx-quiet-pre' }, result.snippet))))
            : null),
        h('section', { className: 'nx-stack' },
          h(SectionHead, {
            title: `Project memory · ${memories.length}`, sub: 'Facts you choose to remember for this project. Included as data beside the budgeted context (latest 24 entries, capped length). Nothing here is inferred or auto-written.',
            actions: h(Btn, { variant: 'primary', icon: 'plus', onClick: () => app.openDialog('memory', { memory: null }), disabled: !projectPath }, t('Add memory')),
          }),
          memories.length === 0
            ? h(EmptyState, { icon: 'memory', title: 'No project memory yet', description: 'Record an architecture decision, a convention, a known bug or a constraint. Agents get the context; you keep control of the knowledge.', action: h(Btn, { variant: 'ai', icon: 'plus', onClick: () => app.openDialog('memory', { memory: null }) }, 'Write the first entry') })
            : h('div', { className: 'nx-grid nx-grid-2' }, memories.map(memory => h('article', { key: memory.id, className: 'nx-card nx-memory-card' },
              h('div', { className: 'nx-row', style: { alignItems: 'flex-start' } },
                h('div', { className: 'nx-grow' },
                  h('div', { className: 'nx-row nx-row-wrap', style: { gap: '6px' } },
                    h(Badge, { tone: MEMORY_TONE[memory.kind] || 'neutral' }, MEMORY_KINDS[memory.kind] || memory.kind),
                    h('span', { className: 'nx-tiny nx-muted' }, `updated ${relativeTime(memory.updatedAt)}`)),
                  h('h3', { className: 'nx-proposal-title', style: { marginTop: '6px' } }, memory.title)),
                h('div', { className: 'nx-row', style: { gap: '2px' } },
                  h('button', { type: 'button', className: 'nx-icon-btn', title: 'Edit memory', 'aria-label': `Edit ${memory.title}`, onClick: () => app.openDialog('memory', { memory }) }, h(Icon, { name: 'edit', size: 14 })),
                  h('button', { type: 'button', className: 'nx-icon-btn', title: 'Delete memory', 'aria-label': `Delete ${memory.title}`, onClick: () => removeMemory(memory) }, h(Icon, { name: 'trash', size: 14 })))),
              h('div', { className: 'nx-memory-body' }, h(MarkdownLite, { text: memory.content })),
              memory.tags?.length ? h('div', { className: 'nx-tag-row' }, memory.tags.map(tag => h(Badge, { key: tag, tone: 'neutral' }, `#${tag}`))) : null)))),
        h('div', { className: 'nx-callout' },
          h(Icon, { name: 'shield', size: 16 }),
          h('div', null, 'Project memory is stored locally by Next in the DSH home, scoped to this exact project path. It is never shared with another project. You can delete any entry here, which removes it from every future prompt immediately.')))
    }

    function AnalyticsView() {
      const app = useApp()
      const { analytics, snapshot, t } = app
      const maxRuns = Math.max(1, ...(analytics.days || []).map(day => day.runs || 0))
      const taskTitle = id => snapshot.state.tasks.find(task => task.id === id)?.title || 'Removed task'
      const dayLabel = date => {
        const parts = String(date).split('-')
        return parts.length === 3 ? `${parts[1]}/${parts[2]}` : date
      }
      const tokensOf = entry => (entry.inputTokens || 0) + (entry.outputTokens || 0)
      return h('div', { className: 'nx-tab' },
        h(PanelHeader, {
          kicker: 'Harness analytics', tone: 'violet', title: 'Observe the system, not the vibes.',
          description: 'Local measurements computed from real Next runs: success, latency, token throughput, retries, change acceptance and cost when a connection supplies pricing. No placeholder metrics.',
        }),
        h('div', { className: 'nx-row nx-row-wrap', style: { gap: '6px' } },
          h(Badge, { tone: 'success', dot: true }, 'Measured · tasks, runs, duration, tokens, retries, proposals'),
          h(Badge, { tone: 'accent', dot: true }, 'Estimated · cost only when per-million prices are configured'),
          h('span', { className: 'nx-tiny nx-muted' }, 'All figures are scoped to the records stored on this Host; cancelled runs count as their own status.')),
        h('div', { className: 'nx-grid nx-grid-4' },
          h(Metric, { label: 'Task success', value: percentText(analytics.tasks.successRate), sub: `${analytics.tasks.completed} completed · ${analytics.tasks.partial} partial · ${analytics.tasks.failed} failed`, icon: 'tasks', tone: (safePercent(analytics.tasks.successRate) ?? 100) < 85 ? 'warning' : 'success' }),
          h(Metric, { label: 'Average run duration', value: formatDuration(analytics.runs.avgDurationMs), sub: `p95 ${formatDuration(analytics.runs.p95DurationMs)} · ${analytics.runs.total} runs`, icon: 'clock' }),
          h(Metric, { label: 'Tokens processed', value: formatNumber(analytics.tokens.total), sub: `${formatNumber(analytics.tokens.input)} in · ${formatNumber(analytics.tokens.output)} out`, icon: 'spark' }),
          h(Metric, { label: 'Retry frequency', value: formatNumber(analytics.retries), sub: `${analytics.runs.failed} failed run${analytics.runs.failed === 1 ? '' : 's'} in total`, icon: 'refresh', tone: analytics.retries > 0 ? 'warning' : 'success' })),
        h('div', { className: 'nx-grid nx-grid-main' },
          h('section', { className: 'nx-card' },
            h(SectionHead, { title: 'Seven-day activity', sub: 'Runs per day; hover a bar for tasks, runs and tokens.' }),
            analytics.days?.some(day => day.runs > 0 || day.tasks > 0)
              ? h(React.Fragment, null,
                h('div', { className: 'nx-bars', role: 'img', 'aria-label': 'Bar chart of runs per day for the last seven days' }, analytics.days.map(day => h('div', { key: day.date, className: 'nx-bar-col', title: `${day.date}: ${day.tasks} tasks, ${day.runs} runs, ${formatNumber(day.tokens)} tokens` },
                  h('div', { className: 'nx-bar-track' }, h('div', { className: 'nx-bar', style: { height: `${Math.max(3, Math.round((day.runs / maxRuns) * 64))}px` } })),
                  h('div', { className: 'nx-bar-label' }, dayLabel(day.date))))),
                h('div', { className: 'nx-row nx-row-wrap nx-tiny nx-muted', style: { marginTop: '11px', gap: '16px' } },
                  h('span', null, `7-day runs: ${formatNumber(analytics.days.reduce((sum, day) => sum + day.runs, 0))}`),
                  h('span', null, `7-day tokens: ${formatNumber(analytics.days.reduce((sum, day) => sum + day.tokens, 0))}`),
                  h('span', null, `7-day tasks: ${formatNumber(analytics.days.reduce((sum, day) => sum + day.tasks, 0))}`)))
              : h(EmptyState, { icon: 'analytics', title: 'No activity to chart yet', description: 'Complete a task and the seven-day view will populate from real runs.' })),
          h('section', { className: 'nx-card' },
            h(SectionHead, { title: 'Cost & change control' }),
            h('div', { className: 'nx-col', style: { gap: '0' } },
              analyticsRow('Completed runs', `${analytics.runs.completed} of ${analytics.runs.total}`),
              analyticsRow('Proposal acceptance', analytics.proposals.acceptanceRate === null ? '—' : percentText(analytics.proposals.acceptanceRate), `${analytics.proposals.applied} applied · ${analytics.proposals.rejected} rejected · ${analytics.proposals.pending} pending`),
              analyticsRow('Conflicts caught', String(analytics.proposals.conflict), 'Files changed externally after a proposal was created'),
              analyticsRow('Estimated API cost', analytics.cost.estimatedUsd === null ? 'Not reported' : `$${analytics.cost.estimatedUsd.toFixed(4)}`, analytics.cost.estimatedUsd === null ? 'Set optional per-million pricing on a custom connection.' : `${analytics.cost.reportedRuns} run(s) with reported pricing`),
              analyticsRow('Cache-read tokens', formatNumber(analytics.tokens.cacheRead), 'Only when the provider reports them')),
            h('div', { className: cx('nx-callout', analytics.toolTelemetry.available ? null : 'nx-warning'), style: { marginTop: '11px' } },
              h(Icon, { name: 'alert', size: 16 }),
              h('div', null, analytics.toolTelemetry.available ? 'Provider-native tool-call telemetry is available.' : 'Tool-call success and failure rates are not tracked by this Next release: its task loop supplies reviewed context and collects proposals without provider-native tool loops. Use DSH Session history for tool-call telemetry.')))),
        h('div', { className: 'nx-grid nx-grid-2' },
          h('section', { className: 'nx-card' },
            h(SectionHead, { title: 'Agent comparison', sub: 'Compare success, speed, token use and retries across all recorded runs; names follow the profile at run time.' }),
            analytics.perAgent.length === 0
              ? h('div', { className: 'nx-small nx-muted' }, 'No agent runs recorded yet.')
              : h('div', { className: 'nx-table-wrap' },
                h('table', { className: 'nx-table' },
                  h('thead', null, h('tr', null, h('th', null, 'Agent'), h('th', { className: 'nx-num' }, 'Runs'), h('th', { className: 'nx-num' }, 'Success'), h('th', { className: 'nx-num' }, 'Avg'), h('th', { className: 'nx-num' }, 'Tokens'), h('th', { className: 'nx-num' }, 'Retries'))),
                  h('tbody', null, analytics.perAgent.map(agent => h('tr', { key: agent.agentId },
                    h('td', null, h('div', { className: 'nx-row', style: { gap: '7px' } }, h(HealthDot, { state: agent.failed > 0 && agent.completed === 0 ? 'error' : 'ready' }), h('span', null, agent.agentName))),
                    h('td', { className: 'nx-num' }, agent.runs),
                    h('td', { className: 'nx-num' }, percentText(agent.successRate)),
                    h('td', { className: 'nx-num' }, formatDuration(agent.avgDurationMs)),
                    h('td', { className: 'nx-num' }, formatNumber(agent.inputTokens + agent.outputTokens)),
                    h('td', { className: 'nx-num' }, agent.retries))))))),
          h('section', { className: 'nx-card' },
            h(SectionHead, { title: 'Provider routes', sub: 'Latency here is the full agent run, including planning and streaming output.' }),
            analytics.perProvider.length === 0
              ? h('div', { className: 'nx-small nx-muted' }, 'No provider runs recorded yet.')
              : h('div', { className: 'nx-col', style: { gap: '8px' } }, analytics.perProvider.map(provider => h('div', { key: provider.key, style: { border: '1px solid var(--nx-border)', borderRadius: '10px', padding: '10px' } },
                h('div', { className: 'nx-row nx-row-wrap', style: { gap: '6px' } },
                  h('span', { className: 'nx-roster-name nx-grow' }, provider.providerLabel || provider.providerKind),
                  h(Badge, { tone: 'neutral' }, provider.model || 'model'),
                  h(Badge, { tone: provider.failed > 0 ? 'warning' : 'success' }, percentText(provider.successRate))),
                h('div', { className: 'nx-tiny nx-muted', style: { marginTop: '5px' } },
                  `${provider.runs} runs · avg ${formatDuration(provider.avgLatencyMs)} · ${formatNumber(tokensOf(provider))} tokens · ${provider.retries} retries`,
                  provider.estimatedCostUsd !== null ? ` · est. $${provider.estimatedCostUsd.toFixed(4)}` : '')))))),
        h('div', { className: 'nx-grid nx-grid-2' },
          h('section', { className: 'nx-card' },
            h(SectionHead, { title: 'Performance by mode', sub: 'Debate and sequential modes intentionally add turns.' }),
            analytics.perMode.length === 0
              ? h('div', { className: 'nx-small nx-muted' }, 'No completed tasks by mode yet.')
              : h('div', { className: 'nx-table-wrap' }, h('table', { className: 'nx-table', style: { minWidth: '440px' } },
                h('thead', null, h('tr', null, h('th', null, 'Mode'), h('th', { className: 'nx-num' }, 'Tasks'), h('th', { className: 'nx-num' }, 'Completed'), h('th', { className: 'nx-num' }, 'Avg duration'))),
                h('tbody', null, analytics.perMode.map(mode => h('tr', { key: mode.mode },
                  h('td', null, MODE_INFO[mode.mode]?.label || mode.mode),
                  h('td', { className: 'nx-num' }, mode.tasks),
                  h('td', { className: 'nx-num' }, mode.completed),
                  h('td', { className: 'nx-num' }, formatDuration(mode.avgTaskDurationMs)))))))),
          h('section', { className: 'nx-card' },
            h(SectionHead, { title: 'Failure patterns & recent errors', sub: 'The latest error runs, with agent and phase attached.' }),
            analytics.recentFailures.length === 0
              ? h('div', { className: 'nx-empty', style: { padding: '22px 16px' } }, h(Icon, { name: 'check', size: 18 }), h('strong', null, 'No failed runs on record'))
              : analytics.recentFailures.map(failure => h('div', { key: failure.id, className: 'nx-fail-row' },
                h('div', { className: 'nx-row nx-row-wrap', style: { gap: '6px' } },
                  h(StatusBadge, { status: 'error' }),
                  h('strong', { style: { fontSize: '11px' } }, failure.agentName),
                  h('span', { className: 'nx-tiny nx-muted' }, `${PHASE_LABEL[failure.phase] || failure.phase} · ${failure.providerLabel || ''} ${failure.model || ''}`),
                  h('span', { className: 'nx-tiny nx-muted nx-right' }, relativeTime(failure.endedAt))),
                h('div', { className: 'nx-fail-message' }, failure.error || 'No error message was recorded.'),
                h('div', { className: 'nx-tiny nx-muted', style: { marginTop: '4px' } }, `${taskTitle(failure.taskId)}${failure.attempts > 1 ? ` · ${failure.attempts} attempts` : ''}`))))),
        h('section', { className: 'nx-card' },
          h(SectionHead, { title: 'Controlled recommendations', sub: 'Derived from measured runs. These are suggestions only; Next never rewrites prompts, workflows or source automatically.' }),
          analytics.suggestions.map((suggestion, index) => h('div', { key: index, className: 'nx-suggestion' }, h(Icon, { name: 'spark', size: 15 }), h('div', null, suggestion)))))
    }

    function analyticsRow(label, value, sub) {
      return h('div', { className: 'nx-row nx-between', style: { padding: '8px 0', borderTop: '1px solid var(--nx-border)', alignItems: 'flex-start', gap: '10px' } },
        h('div', { className: 'nx-grow' },
          h('div', { className: 'nx-small' }, label),
          sub ? h('div', { className: 'nx-tiny nx-muted', style: { marginTop: '2px' } }, sub) : null),
        h('strong', { className: 'nx-small nx-nowrap' }, value))
    }

    function readRecentCommands() {
      try {
        const parsed = JSON.parse(window.localStorage.getItem('dsh-next.recent-commands') || '[]')
        return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string').slice(0, 8) : []
      } catch { return [] }
    }

    function PaletteOverlay({ ctx, t, defaultOpen = false }) {
      const [open, setOpen] = useState(defaultOpen)
      const [query, setQuery] = useState('')
      const [activeIndex, setActiveIndex] = useState(0)
      const [recent, setRecent] = useState(readRecentCommands)
      const inputRef = useRef(null)
      const listRef = useRef(null)

      const commands = useMemo(() => {
        const goTab = tab => {
          ctx.layout.selectPanel(PANEL_ID)
          sendIntent('open-tab', { tab })
        }
        const ask = type => {
          ctx.layout.selectPanel(PANEL_ID)
          sendIntent(type)
        }
        const navigate = TABS.map(tab => ({
          id: `tab:${tab.id}`, group: t('Navigate'), label: tab.label, description: tab.hint,
          icon: tab.icon, keywords: `${tab.label} ${tab.hint}`,
          run: () => goTab(tab.id),
        }))
        return [
          ...navigate,
          { id: 'create:task', group: t('Create'), label: t('New task'), description: 'Choose agents and run a brief', icon: 'plus', keywords: 'run start prompt agent brief', run: () => ask('new-task') },
          { id: 'create:agent', group: t('Create'), label: t('Add agent'), description: 'A new role, model route and permissions profile', icon: 'agents', keywords: 'profile role model add agent', run: () => ask('new-agent') },
          { id: 'create:connection', group: t('Create'), label: t('Add connection'), description: 'OpenAI-compatible or Anthropic endpoint', icon: 'link', keywords: 'provider api endpoint key openai anthropic ollama', run: () => ask('new-connection') },
          { id: 'create:team', group: t('Create'), label: t('Add team'), description: 'Reusable group of agent profiles', icon: 'agents', keywords: 'group roster collaboration team', run: () => ask('new-team') },
          { id: 'create:memory', group: t('Create'), label: t('Add memory'), description: 'Project-scoped decision, convention or constraint', icon: 'memory', keywords: 'project knowledge context note decision', run: () => ask('new-memory') },
          { id: 'next:settings', group: t('Next'), label: t('Workspace settings'), description: 'Concurrency, task slots, mode and context budget', icon: 'settings', keywords: 'preferences configure options settings', run: () => ask('settings') },
          { id: 'next:scan', group: t('Next'), label: 'Scan project index', description: 'Rebuild the bounded file, language and symbol index', icon: 'refresh', keywords: 'reindex refresh project symbols search', run: () => ask('scan-project') },
          { id: 'harness:sidebar', group: t('Harness'), label: 'Toggle main sidebar', description: 'Collapse or expand the DSH sidebar', icon: 'overview', keywords: 'layout collapse expand sidebar nav', run: () => ctx.layout.toggleSidebar() },
          { id: 'harness:conversation', group: t('Harness'), label: 'Open workspace conversation', description: 'Return to the current DSH session', icon: 'command', keywords: 'chat session conversation workspace back', run: () => ctx.layout.selectPanel('conversation') },
        ]
      }, [ctx, t])

      const openUI = useCallback(() => {
        setOpen(true)
        setQuery('')
        setActiveIndex(0)
      }, [])
      const close = useCallback(() => setOpen(false), [])

      const remember = useCallback(id => {
        setRecent(current => {
          const next = [id, ...current.filter(item => item !== id)].slice(0, 8)
          try { window.localStorage.setItem('dsh-next.recent-commands', JSON.stringify(next)) } catch {}
          return next
        })
      }, [])
      const execute = useCallback(command => {
        if (!command) return
        remember(command.id)
        setOpen(false)
        try { command.run() } catch (error) { console.error('[dsh-next] command failed', error) }
      }, [remember])

      const groups = useMemo(() => {
        const trimmed = query.trim()
        const recentIds = new Set(recent)
        if (!trimmed) {
          const output = []
          if (recent.length > 0) {
            const recentCommands = recent.map(id => commands.find(command => command.id === id)).filter(Boolean)
            if (recentCommands.length > 0) output.push({ group: 'Recent', items: recentCommands.map(command => ({ ...command, recent: true })) })
          }
          for (const command of commands) {
            if (recentIds.has(command.id)) continue
            let entry = output.find(item => item.group === command.group)
            if (!entry) { entry = { group: command.group, items: [] }; output.push(entry) }
            entry.items.push(command)
          }
          return output
        }
        const scored = commands.map(command => {
          const haystack = `${command.label} ${command.description} ${command.keywords || ''} ${command.group}`
          const score = Math.max(fuzzyScore(trimmed, command.label), fuzzyScore(trimmed, haystack) * 0.65)
          return { command, score }
        }).filter(entry => entry.score >= 0)
          .sort((a, b) => b.score - a.score || a.command.label.localeCompare(b.command.label))
          .map(entry => entry.command)
        const output = []
        for (const command of scored) {
          let entry = output.find(item => item.group === command.group)
          if (!entry) { entry = { group: command.group, items: [] }; output.push(entry) }
          entry.items.push(command)
        }
        return output
      }, [commands, query, recent])
      const flat = useMemo(() => groups.flatMap(group => group.items), [groups])

      useEffect(() => {
        setActiveIndex(current => flat.length === 0 ? 0 : Math.min(current, flat.length - 1))
      }, [flat.length])
      useEffect(() => {
        if (!open) return
        const previousFocus = document.activeElement
        const timer = setTimeout(() => inputRef.current?.focus(), 30)
        return () => {
          clearTimeout(timer)
          try { previousFocus?.focus?.() } catch {}
        }
      }, [open])
      useEffect(() => {
        const list = listRef.current
        if (!list) return
        const active = list.querySelector(`[data-index="${activeIndex}"]`)
        active?.scrollIntoView({ block: 'nearest' })
      }, [activeIndex, open])
      useEffect(() => {
        const onKey = event => {
          if ((event.ctrlKey || event.metaKey) && !event.altKey && String(event.key).toLowerCase() === 'k') {
            event.preventDefault()
            event.stopPropagation()
            if (!open) openUI()
          }
        }
        window.addEventListener('keydown', onKey, true)
        window.addEventListener(PALETTE_EVENT, openUI)
        return () => {
          window.removeEventListener('keydown', onKey, true)
          window.removeEventListener(PALETTE_EVENT, openUI)
        }
      }, [open, openUI])
      useEffect(() => {
        if (!open) return undefined
        const onKey = event => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActiveIndex(current => flat.length === 0 ? 0 : (current + 1) % flat.length)
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActiveIndex(current => flat.length === 0 ? 0 : (current - 1 + flat.length) % flat.length)
          } else if (event.key === 'Enter') {
            event.preventDefault()
            execute(flat[activeIndex])
          } else if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            close()
          } else if (event.key === 'Home') {
            event.preventDefault()
            setActiveIndex(0)
          } else if (event.key === 'End') {
            event.preventDefault()
            setActiveIndex(Math.max(0, flat.length - 1))
          } else if (event.key === 'Tab') {
            event.preventDefault()
            inputRef.current?.focus()
          }
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
      }, [open, flat, activeIndex, execute, close])

      if (!open) return null
      const activeOptionId = flat.length > 0 ? `nx-palette-option-${activeIndex}` : undefined
      let indexCursor = -1
      return h(React.Fragment, null,
        h('style', { key: 'nx-palette-style' }, CSS),
        h('div', {
        className: 'nx-palette', role: 'presentation',
        onMouseDown: event => { if (event.target === event.currentTarget) close() },
      },
      h('section', { className: 'nx-palette-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Search commands') },
        h('div', { className: 'nx-palette-search' },
          h(Icon, { name: 'search', size: 18 }),
          h('input', {
            ref: inputRef, className: 'nx-palette-input', value: query,
            onChange: event => { setQuery(event.target.value); setActiveIndex(0) },
            placeholder: `${t('Search commands')} — agents, tasks, review, project, settings…`,
            'aria-label': t('Search commands'), autoComplete: 'off', spellCheck: false,
            role: 'combobox', 'aria-expanded': true, 'aria-controls': 'nx-palette-list',
            'aria-autocomplete': 'list', 'aria-activedescendant': activeOptionId,
          }),
          h('span', { className: 'nx-kbd' }, 'Esc')),
        h('div', { id: 'nx-palette-list', className: 'nx-palette-list', ref: listRef, role: 'listbox', 'aria-label': 'Commands' },
          flat.length === 0
            ? h('div', { className: 'nx-palette-empty' }, `No command matches “${query}”. Try fewer letters.`)
            : groups.map(group => h('div', { key: group.group, role: 'group', 'aria-label': group.group },
              h('div', { className: 'nx-palette-group' }, group.group),
              group.items.map(command => {
                indexCursor += 1
                const index = indexCursor
                const active = index === activeIndex
                return h('button', {
                  key: command.id, id: `nx-palette-option-${index}`, type: 'button', role: 'option', 'aria-selected': active,
                  tabIndex: -1,
                  className: 'nx-palette-item', 'data-active': String(active), 'data-index': index,
                  onMouseEnter: () => setActiveIndex(index),
                  onClick: () => execute(command),
                },
                h('span', { className: 'nx-palette-item-icon' }, h(Icon, { name: command.icon, size: 15 })),
                h('span', { className: 'nx-palette-item-body' },
                  h('div', { className: 'nx-row', style: { gap: '6px' } },
                    h('span', { className: 'nx-palette-item-label' }, command.label),
                    command.recent ? h('span', { className: 'nx-palette-recent' }, 'recent') : null),
                  h('div', { className: 'nx-palette-item-desc' }, command.description)),
                active ? h(Icon, { name: 'arrowRight', size: 14 }) : null)
              })))),
        h('div', { className: 'nx-palette-foot' },
          h('span', null, h('kbd', { className: 'nx-kbd' }, '↑'), h('kbd', { className: 'nx-kbd' }, '↓'), 'navigate'),
          h('span', null, h('kbd', { className: 'nx-kbd' }, '↵'), 'run'),
          h('span', null, h('kbd', { className: 'nx-kbd' }, 'Esc'), 'close'),
          h('span', { className: 'nx-right' }, 'DSH Next command palette')))))
    }

    function SidebarNextIcon({ size = 18 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 2.1, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
      h('path', { d: 'M6.5 18V6l11 12V6' }),
      h('circle', { cx: 17.5, cy: 6, r: 1.1, fill: 'currentColor', stroke: 'none' }))
    }

    function apply(ctx) {
      const t = ctx.locale.bind(NS)
      ctx.effect(() => ctx.locale.register(NS, 'en', MESSAGES), 'dsh-next locale')

      function NextRoot() {
        return h(NextWorkspace, { ctx, t })
      }
      function PaletteRoot() {
        return h(PaletteOverlay, { ctx, t })
      }

      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID }, NextRoot))
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id: PANEL_ID, order: 5, label: () => t('Next'),
      }, SidebarNextIcon))
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay', id: 'dsh-next.palette', order: 70,
      }, PaletteRoot))
    }

    return { name: 'dsh-next', inject: ['slots', 'locale', 'layout'], apply }
  },
})
