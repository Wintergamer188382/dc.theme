// ==UserScript==
// @name         dc.theme
// @namespace    digitalcore-theme-studio
// @version      1.7
// @description  dc.theme for digitalcore.club: palettes, per-area styling, live preview, undo/redo, element picker, safe import/export
// @updateURL    https://github.com/Wintergamer188382/dc.theme/raw/refs/heads/main/dctheme.user.js
// @downloadURL  https://github.com/Wintergamer188382/dc.theme/raw/refs/heads/main/dctheme.user.js
// @match        https://digitalcore.club/*
// @match        https://www.digitalcore.club/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// @run-at       document-start
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  // 1. Constants and data model
  const KEY_V1 = 'dcts_presets_v1';          // previous versions (read once, never deleted)
  const KEY_DATA = 'dcts_data_v2';           // { schema: 2, presets: { name: preset } }
  const KEY_ACTIVE = 'dcts_active_preset_v1';
  const KEY_ENABLED = 'dcts_enabled_v1';
  const KEY_CHRISTMAS = 'dcts_christmas_visible_v1';
  const KEY_OLD_PROFILE_AUDIO = 'dcts_profile_audio_v1';
  const KEY_PROFILE_AUDIO_CLEANUP = 'dcts_profile_audio_cleanup_v1';
  const KEY_POS = 'dcts_window_pos_v1';
  const STYLE_ID = 'dcts-live-style';
  const NAV_ENTRY_ID = 'dcts-nav-entry';
  const LOCKED = 'Default';                  // the untouched site: built in, never editable
  const SCHEMA = 2;
  if (GM_getValue(KEY_PROFILE_AUDIO_CLEANUP, false) !== true) {
    try {
      GM_setValue(KEY_OLD_PROFILE_AUDIO, '');
      GM_setValue(KEY_PROFILE_AUDIO_CLEANUP, true);
    } catch (error) {
      console.warn('[dc.theme] Could not clear the old locally stored profile MP3:', error);
    }
  }

  // '' on optional colours = derive automatically (or, for semantic colours, keep the site's own)
  const DEFAULTS = Object.freeze({
    bg: '#1a1a1a', text: '#e0e0e0', accent: '#3b82f6', link: '#60a5fa',
    surface: '', surface2: '', border: '', muted: '',
    success: '', warning: '', error: '', info: '',
    fontFamily: 'inherit', fontSize: 0, pageWidth: 0,
    radius: -1,               // -1 = site default
    panelOpacity: 100, panelBlur: 0,
    bgImage: '', bgSize: 'cover', bgFixed: true,
    logoVariant: 'auto',      // auto = match the logo to the theme, site = leave alone
    snatched: true, accentButtons: false, compactMode: false, themedScrollbars: true, deepTheme: true,
    sections: {}, customCSS: '', siteColors: false
  });

  const TEMPLATES = [
    { name: 'Midnight', v: { bg: '#120a1f', text: '#e9ddf7', accent: '#9b5de5', link: '#c4a6ff' } },
    { name: 'AMOLED black', v: { bg: '#000000', surface: '#0a0a0a', surface2: '#141414', text: '#e8e8e8', accent: '#00d1b2', link: '#5ad1ff' } },
    { name: 'Nord', v: { bg: '#2e3440', text: '#d8dee9', accent: '#88c0d0', link: '#81a1c1' } },
    { name: 'Solarized dark', v: { bg: '#002b36', text: '#93a1a1', accent: '#b58900', link: '#268bd2' } },
    { name: 'Forest', v: { bg: '#101a14', text: '#d5e6d8', accent: '#4caf7a', link: '#8fd4a8' } },
    { name: 'Sunset', v: { bg: '#1d1226', text: '#f1e4f0', accent: '#ff7a59', link: '#ffb86b' } },
    { name: 'Matrix', v: { bg: '#000a00', text: '#00ff41', accent: '#00b82e', link: '#7dff9a', fontFamily: 'Consolas, "Courier New", monospace', radius: 0 } },
    { name: 'Paper (light)', v: { bg: '#f5f1e8', text: '#2b2b2b', accent: '#b5472f', link: '#1d5fa8' } },
    { name: 'Clean light', v: { bg: '#f4f6fa', text: '#1f2430', accent: '#2563eb', link: '#1d4ed8' } }
  ];
  const KEY_LAYOUT = 'dcts_experimental_layout_v1';
  const KEY_LAYOUT2 = 'dcts_experimental_theme2_v1';
  // Glass cockpit layout. Colours come from the active theme's --dcts-* variables.
  const LAYOUT2_CSS = `
html:not(#dcts-s):not(#dcts-t) body{background-color:var(--dcts-bg,#090d12)!important;background-image:var(--dcts-bg-image,radial-gradient(700px 500px at 50% -5%,color-mix(in srgb,var(--dcts-accent,#5eead4) 26%,transparent),transparent),radial-gradient(700px 700px at 100% 100%,color-mix(in srgb,var(--dcts-link,#99f6e4) 14%,transparent),transparent))!important;background-attachment:fixed!important;font-family:var(--dcts-font,Inter,"Segoe UI",system-ui,sans-serif)!important}
html:not(#dcts-s):not(#dcts-t) body .dc-ambient{display:none!important}
@media (min-width:1280px){html:not(#dcts-s):not(#dcts-t) body .header-shell,html:not(#dcts-s):not(#dcts-t) body .dc-app-shell>.container,html:not(#dcts-s):not(#dcts-t) body #contentContainer{backdrop-filter:none!important;transform:none!important;filter:none!important;contain:none!important;background:none!important;border:0!important;box-shadow:none!important}
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell>.container{max-width:calc(var(--dcts-width,100000px) + 708px)!important;width:auto!important;margin:0 auto!important;padding:84px 384px 120px 324px!important}
html:not(#dcts-s):not(#dcts-t) body header.dc-site-top-shell{position:static!important;background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;min-height:0!important;height:0!important}
html:not(#dcts-s):not(#dcts-t) body .dc-site-top-main,html:not(#dcts-s):not(#dcts-t) body .dc-site-top-utility{position:static!important;height:0!important;min-height:0!important;margin:0!important;padding:0!important}
html:not(#dcts-s):not(#dcts-t) body .dc-logo-link{position:fixed!important;left:20px!important;top:14px!important;width:280px!important;height:52px!important;z-index:1200!important}
html:not(#dcts-s):not(#dcts-t) body .dc-logo-link img{max-height:52px!important;width:auto!important}
html:not(#dcts-s):not(#dcts-t) body .dc-site-top-actions{position:fixed!important;right:16px!important;top:20px!important;z-index:1200!important;display:flex!important;gap:8px!important}
html:not(#dcts-s):not(#dcts-t) body .dc-site-top-utility-right{display:none!important}
html:not(#dcts-s):not(#dcts-t) body .dc-site-top-utility-left{position:fixed!important;z-index:1200!important;display:flex!important;gap:4px!important}
html:not(#dcts-s):not(#dcts-t) body .panel,html:not(#dcts-s):not(#dcts-t) body .box{background:var(--dcts-surface,rgba(255,255,255,.05))!important;border:1px solid var(--dcts-border,rgba(255,255,255,.1))!important;border-radius:var(--dcts-radius,20px)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 18px 40px rgba(0,0,0,.3)!important}
html:not(#dcts-s):not(#dcts-t) body .panel-heading{background:none!important;border:0!important;font-size:17px!important;padding:16px 18px!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq>div{padding:0!important;margin:0!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq>div:first-child{position:fixed!important;left:16px!important;top:84px!important;width:292px!important;overflow-y:auto!important;z-index:1000!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq>div:first-child .box{min-height:100%!important;margin:0!important;padding:18px!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .status-actions{display:grid!important;gap:8px!important;height:auto!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .hello-row{display:flex!important;flex-direction:column!important;align-items:center!important;margin:20px 0!important;height:auto!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .hello-avatar{width:104px!important;height:104px!important;border-radius:50%!important;object-fit:cover!important;border:3px solid var(--dcts-accent,#5eead4)!important;margin:8px!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .status-row{display:grid!important;gap:8px!important;height:auto!important;margin-bottom:8px!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .stat-item{display:block!important;background:var(--dcts-surface,rgba(255,255,255,.05))!important;border-radius:12px!important;margin:0!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .status-row--daily-bonus{display:block!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .daily-bonus-status-item{display:flex!important;flex-wrap:wrap!important;height:auto!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq>div:nth-child(2){position:fixed!important;left:324px!important;right:384px!important;top:12px!important;width:auto!important;z-index:1150!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq>div:nth-child(2) .box{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important}
html:not(#dcts-s):not(#dcts-t) body #searchBoxInputGroup .form-control{height:52px!important;border-radius:0 26px 26px 0!important;font-size:17px!important}
html:not(#dcts-s):not(#dcts-t) body #searchBoxInputGroup .input-group-addon{border-radius:26px 0 0 26px!important}
html:not(#dcts-s):not(#dcts-t) body .search-options-row{display:none!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell{position:fixed!important;left:50%!important;transform:translateX(-50%)!important;bottom:12px!important;top:auto!important;width:max-content!important;overflow-x:auto!important;z-index:1200!important;padding:8px 12px!important;border-radius:26px!important;background:color-mix(in srgb,var(--dcts-surface-solid,#141c24) 82%,transparent)!important;backdrop-filter:blur(22px)!important;border:1px solid var(--dcts-border,rgba(255,255,255,.16))!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell .dc-nav-content,html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell ul.nav{display:flex!important;flex-wrap:nowrap!important;width:auto!important;margin:0!important;padding:0!important;float:none!important;gap:2px!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell ul.nav li{float:none!important;margin:0!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell ul.nav li>a{display:flex!important;flex-direction:column!important;align-items:center!important;gap:4px!important;padding:7px 8px!important;font-size:10px!important;border-radius:var(--dcts-radius,16px)!important;white-space:nowrap!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell ul.nav li>a:hover,html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell a.router-link-exact-active{background:var(--dcts-accent,#5eead4)!important;color:var(--dcts-on-accent,#06231f)!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell .iconify{width:21px!important;height:21px!important}
html:not(#dcts-s):not(#dcts-t) body .start-panel-stack,html:not(#dcts-s):not(#dcts-t) body .browse-filter-panel{position:fixed!important;right:16px!important;top:84px!important;bottom:100px!important;width:352px!important;margin:0!important;padding:0!important;overflow-y:auto!important;z-index:1000!important}
html:not(#dcts-s):not(#dcts-t) body .browse-filter-panel{display:block!important;padding:16px!important;background:var(--dcts-surface,rgba(255,255,255,.05))!important;border-radius:var(--dcts-radius,20px)!important}
html:not(#dcts-s):not(#dcts-t) body .browse-filter-panel>*{display:flex!important;flex-wrap:wrap!important;justify-content:flex-start!important;gap:6px!important;margin:0 0 16px!important}
html:not(#dcts-s):not(#dcts-t) body .browse-filter-btn,html:not(#dcts-s):not(#dcts-t) body .category-filter-btn{border-radius:99px!important}
html:not(#dcts-s):not(#dcts-t) body .start-panel-stack>div{padding:0!important;width:100%!important}
html:not(#dcts-s):not(#dcts-t) body .start-panel-stack .panel{margin:0!important;min-height:100%!important}
html:not(#dcts-s):not(#dcts-t) body #contentContainer>div>div:has(>.start-dashboard-grid){display:flex!important;flex-direction:column!important;gap:20px!important}
html:not(#dcts-s):not(#dcts-t) body .highlighted-poster-view{order:-3!important}
html:not(#dcts-s):not(#dcts-t) body .featured-banners{order:-2!important;display:grid!important;grid-template-columns:1fr 1fr!important}
html:not(#dcts-s):not(#dcts-t) body .homepage-row-panel{margin-bottom:16px!important}
html:not(#dcts-s):not(#dcts-t) body .homepage-row-heading{display:flex!important;justify-content:space-between!important;background:none!important}
html:not(#dcts-s):not(#dcts-t) body .start-dashboard-grid,html:not(#dcts-s):not(#dcts-t) body .start-dashboard-column{display:block!important;width:100%!important;max-width:none!important;padding:0!important}
html:not(#dcts-s):not(#dcts-t) body .dc-torrent-table-wrap{background:none!important;border:0!important;padding:0!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table,html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody{display:block!important;width:100%!important;background:none!important;border:0!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>thead{display:none!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr{display:grid!important;grid-template-areas:"cat main main main main main dl bm""cat size date seed leech new dl bm"!important;align-items:center!important;background:var(--dcts-surface,rgba(255,255,255,.05))!important;border:1px solid var(--dcts-border,rgba(255,255,255,.09))!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr:hover{border-color:var(--dcts-accent,#5eead4)!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td{display:block!important;width:auto!important;min-width:0!important;padding:0!important;border:0!important;background:none!important;text-align:left!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.comments-col,html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.downloaded-col{display:none!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.type-col{grid-area:cat!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.torrent-main-cell{grid-area:main!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.size-col{grid-area:size!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.date-col{grid-area:date!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.seeders-col{grid-area:seed!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.leechers-col{grid-area:leech!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.type-col img{height:auto!important;border-radius:var(--dcts-radius,14px)!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr .torrent-name{font-size:16px!important;white-space:normal!important;overflow:visible!important;overflow-wrap:anywhere!important}
html:not(#dcts-s):not(#dcts-t) body .start-panel-stack{overflow:hidden!important}
html:not(#dcts-s):not(#dcts-t) body .start-panel-stack>div,html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel{height:100%!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel{display:flex!important;flex-direction:column!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel>.panel-footer,html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel>.panel-heading{flex:0 0 auto!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel>.panel-body{flex:1 1 0!important;height:0!important;min-height:0!important;overflow-y:auto!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .panel-body>.row,html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .sb-message-column,html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .sb-message-column>div{height:100%!important;max-height:none!important;width:100%!important;margin:0!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .sb-message-column>div{overflow-y:auto!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .sb-row{display:block!important;position:relative!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .sb-left{display:flex!important;flex-wrap:wrap!important;align-items:center!important;gap:4px 6px!important;width:100%!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .sb-left>:last-child{flex:0 0 100%!important;min-width:0!important;overflow-wrap:break-word!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .sb-actions{position:absolute!important;right:0!important;top:0!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-compose{flex-wrap:wrap!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-input{width:100%!important;flex:1 1 100%!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .status-actions,html:not(#dcts-s):not(#dcts-t) body .header-shell .status-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .status-actions>*{min-width:0!important;margin:0!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .stat-item{min-width:0!important;overflow-wrap:anywhere!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .status-box{width:100%!important;min-width:0!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .hello-row .dc-username{color:var(--dcts-link,#99f6e4)!important;font-size:18px!important}
html:not(#dcts-s):not(#dcts-t) body .dc-site-top-utility-left{right:auto!important}
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell::before,html:not(#dcts-s):not(#dcts-t) body .dc-app-shell::after{content:""!important;position:fixed!important;left:316px!important;right:376px!important;pointer-events:none!important;z-index:900!important}
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell::before{top:0!important;height:82px!important;background:linear-gradient(var(--dcts-bg,#090d12) 75%,transparent)!important}
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell::after{bottom:0!important;height:104px!important;background:linear-gradient(transparent,#090d12 40%)!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell,html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq{margin:0!important;padding:0!important;min-height:0!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq>div:first-child{bottom:136px!important}
html:not(#dcts-s):not(#dcts-t) body .dc-site-top-utility-left{left:16px!important;bottom:90px!important;width:292px!important;justify-content:center!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell{max-width:calc(100vw - 150px)!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .stat-item{font-size:12.5px!important;padding:8px!important}
html:not(#dcts-s):not(#dcts-t) body .featured-banners{gap:14px!important;margin:0!important}
html:not(#dcts-s):not(#dcts-t) body .featured-topic-banner{position:relative!important;height:132px!important;min-height:0!important;margin:0!important;border-radius:var(--dcts-radius,18px)!important;overflow:hidden!important;display:flex!important;flex-direction:column!important;justify-content:flex-end!important;align-items:flex-start!important;gap:8px!important;padding:14px!important}
html:not(#dcts-s):not(#dcts-t) body .featured-topic-banner-image{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;object-fit:cover!important;opacity:.35!important}
html:not(#dcts-s):not(#dcts-t) body .featured-topic-banner-mark{display:none!important}
html:not(#dcts-s):not(#dcts-t) body .featured-topic-banner-main,html:not(#dcts-s):not(#dcts-t) body .featured-topic-banner-action{position:relative!important;inset:auto!important;transform:none!important;margin:0!important;text-align:left!important;z-index:1!important}
html:not(#dcts-s):not(#dcts-t) body .start-alive-grid{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(270px,1fr))!important;gap:10px!important}
html:not(#dcts-s):not(#dcts-t) body .start-alive-card{min-width:0!important;margin:0!important}
html:not(#dcts-s):not(#dcts-t) body .start-alive-copy,html:not(#dcts-s):not(#dcts-t) body .start-alive-copy *{white-space:normal!important;overflow-wrap:anywhere!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel>.panel-heading{display:flex!important;flex-wrap:wrap!important;align-items:center!important;gap:6px!important;padding:12px!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr{grid-template-columns:52px 84px 104px 44px 44px minmax(0,1fr) 36px 36px!important;gap:6px 10px!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.type-col img{width:52px!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.date-col,html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.size-col{font-size:12px!important}
}
@media (min-width:1280px){html:not(#dcts-s):not(#dcts-t) body .header-shell .stat-item{white-space:nowrap!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq>div:nth-child(2):focus-within .search-options-row{display:flex!important;justify-content:center!important;gap:18px!important;margin:6px 0 0!important;padding:10px!important;border-radius:var(--dcts-radius,16px)!important;background:var(--dcts-surface-solid,#141a20)!important;border:1px solid var(--dcts-border,rgba(255,255,255,.16))!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr{margin-bottom:6px!important;padding:9px 14px!important;border-radius:var(--dcts-radius,16px)!important}
}
@media (min-width:1280px) and (max-width:1699px){html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell ul.nav li>a{font-size:0!important;padding:9px!important;gap:0!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell ul.nav li>a *:not(.iconify){font-size:0!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell ul.nav li>a .iconify{width:20px!important;height:20px!important}
}
@media (min-width:1700px){html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr{grid-template-columns:48px minmax(0,1fr) 92px 92px 44px 44px 36px 36px!important;grid-template-areas:"cat main size date seed leech dl bm"!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.type-col img{width:48px!important}
}
@media (min-width:1280px) and (max-height:920px){html:not(#dcts-s):not(#dcts-t) body .header-shell .status-actions{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:6px!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .status-actions>a{font-size:0!important;justify-content:center!important;padding:8px!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq>div:first-child .box{padding:10px!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .hello-row{flex-direction:row!important;justify-content:center!important;gap:8px!important;margin:8px 0!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .hello-label{display:none!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .hello-avatar{width:44px!important;height:44px!important;margin:0!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .status-row{gap:5px!important;margin-bottom:5px!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell .stat-item{padding:4px 8px!important;font-size:12px!important}
}
/* fixes */
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell{background:transparent!important}
html:not(#dcts-s):not(#dcts-t) body .collection-head,html:not(#dcts-s):not(#dcts-t) body .collection-head>a{background:none!important;border:0!important}
html:not(#dcts-s):not(#dcts-t) body .tl-topic-row{padding-top:8px!important;padding-bottom:8px!important;min-height:0!important}
html:not(#dcts-s):not(#dcts-t) body .tl-stat-number{font-size:17px!important}
html:not(#dcts-s):not(#dcts-t) body .tl-stat-label{display:none!important}
@media (min-width:1280px){
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell>.container{padding-bottom:96px!important}
html:not(#dcts-s):not(#dcts-t) body:not(:has(.start-panel-stack,.browse-filter-panel)) .dc-app-shell>.container{padding-right:20px!important}
html:not(#dcts-s):not(#dcts-t) body:not(:has(.start-panel-stack,.browse-filter-panel)) .dc-app-shell::before,html:not(#dcts-s):not(#dcts-t) body:not(:has(.start-panel-stack,.browse-filter-panel)) .dc-app-shell::after{right:12px!important}
html:not(#dcts-s):not(#dcts-t) body .featured-topic-banner{height:104px!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell ul.nav li>a[href$="/forum"].router-link-active{background:var(--dcts-accent,#5eead4)!important;color:var(--dcts-on-accent,#06231f)!important}
html:not(#dcts-s):not(#dcts-t) body .browse-language-row{display:flex!important;flex-wrap:wrap!important;justify-content:flex-start!important;gap:6px!important}
html:not(#dcts-s):not(#dcts-t) body .browse-language-group{display:flex!important;flex-wrap:nowrap!important;margin:0!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.seeders-col::before{content:"▲ ";color:var(--dcts-muted,#8a9aa0);font-size:10px}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.leechers-col::before{content:"▼ ";color:var(--dcts-muted,#8a9aa0);font-size:10px}
}
@media (min-width:1280px) and (max-width:1699px){
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell>.container{padding-left:300px!important;padding-right:300px!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq>div:first-child{width:272px!important;left:12px!important}
html:not(#dcts-s):not(#dcts-t) body .header-shell>.row.row-eq>div:nth-child(2){left:300px!important;right:380px!important}
html:not(#dcts-s):not(#dcts-t) body .start-panel-stack,html:not(#dcts-s):not(#dcts-t) body .browse-filter-panel{width:276px!important;right:12px!important}
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell::before,html:not(#dcts-s):not(#dcts-t) body .dc-app-shell::after{left:292px!important;right:292px!important}
html:not(#dcts-s):not(#dcts-t) body .browse-filter-panel{padding:12px!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr{padding:7px 12px!important;margin-bottom:6px!important;border-radius:var(--dcts-radius,14px)!important;row-gap:3px!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr .torrent-name{font-size:14px!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.size-col br,html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.date-col br{display:none!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr{grid-template-columns:44px 100px 150px 46px 46px minmax(0,1fr) 34px 34px!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.type-col img{width:44px!important}
html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.size-col,html:not(#dcts-s):not(#dcts-t) body table.dc-torrent-table>tbody>tr>td.date-col{white-space:nowrap!important;display:flex!important;gap:6px!important;font-size:11.5px!important}
html:not(#dcts-s):not(#dcts-t) body #dcts-nav-entry>a>span{font-size:18px!important}
html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell ul.nav li>a.router-link-exact-active,html:not(#dcts-s):not(#dcts-t) body nav.dc-nav-shell ul.nav li>a[href$="/forum"].router-link-active{font-size:11px!important;gap:3px!important;padding:7px 12px!important}
}
@media (min-width:1280px){
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell::before,html:not(#dcts-s):not(#dcts-t) body .dc-app-shell::after{background-color:var(--dcts-bg,#090d12)!important;background-image:var(--dcts-bg-image,radial-gradient(700px 500px at 50% -5%,color-mix(in srgb,var(--dcts-accent,#5eead4) 26%,transparent),transparent),radial-gradient(700px 700px at 100% 100%,color-mix(in srgb,var(--dcts-link,#99f6e4) 14%,transparent),transparent))!important;background-attachment:fixed!important}
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell::before{-webkit-mask-image:linear-gradient(#000 75%,transparent);mask-image:linear-gradient(#000 75%,transparent)}
html:not(#dcts-s):not(#dcts-t) body .dc-app-shell::after{-webkit-mask-image:linear-gradient(transparent,#000 40%);mask-image:linear-gradient(transparent,#000 40%)}
}
@media (min-width:1280px) and (max-width:1699px){
html:not(#dcts-s):not(#dcts-t) body .featured-topic-banner{height:auto!important;min-height:120px!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .sb-left>:not(:last-child){max-width:calc(100% - 56px)}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .sb-left{padding-right:0!important}
html:not(#dcts-s):not(#dcts-t) body .shoutbox-panel .sb-actions{top:-2px!important;transform:scale(.85);transform-origin:top right}
}
`;
  const LAYOUT_CSS = `
/* colours follow the active theme; the fallbacks match the site itself */
html body { --deck-line:var(--dcts-border,rgba(170,192,218,.14)); --deck-panel:var(--dcts-surface-solid,#0f1621); --deck-head:var(--dcts-surface2,#151e2d); --deck-over:var(--dcts-surface2,#182233); --deck-rail:var(--dcts-surface-solid,#0b111b); --deck-text:var(--dcts-text,#eef4fb); --deck-soft:var(--dcts-muted,#c3cedd); --deck-inset:var(--dcts-surface-solid,rgba(170,192,218,.045)); --deck-hover:var(--dcts-surface2,rgba(170,192,218,.10)); --deck-hi:var(--dcts-accent,#8fe0ff); }
html[data-ui-mode="light"] body { --deck-line:var(--dcts-border,rgba(20,30,50,.14)); --deck-panel:var(--dcts-surface-solid,#ffffff); --deck-head:var(--dcts-surface2,#eef1f6); --deck-over:var(--dcts-surface2,#e6ebf3); --deck-rail:var(--dcts-surface-solid,#f7f9fc); --deck-text:var(--dcts-text,#1f2430); --deck-soft:var(--dcts-muted,#4b5563); --deck-inset:var(--dcts-surface-solid,rgba(20,30,50,.03)); --deck-hover:var(--dcts-surface2,rgba(20,30,50,.07)); --deck-hi:var(--dcts-accent,#2563eb); }

html[data-ui-mode] body .dc-app-shell > .container { max-width:var(--dcts-width,1560px) !important; width:calc(100% - 32px) !important; }

/* one card shape everywhere */
html body :is(.panel,.box,.dc-ui-card,.dc-page-hero,.faq-category,.fl-category,.fl-online-users,.rule-card,.rules-index,.browse-filter-panel,.featured-topic-banner) { border-radius:var(--dcts-radius,14px) !important; }
html body :is(.panel,.faq-category,.fl-category,.fl-online-users,.browse-filter-panel,.dc-page-hero) { border:1px solid var(--deck-line) !important; box-shadow:0 6px 18px rgba(0,0,0,.22) !important; }
html body :is(.panel,.fl-category) { overflow:hidden; }
html body :is(.panel,.faq-category,.fl-category,.fl-online-users) { margin-bottom:16px !important; }
html body :is(.panel-heading,.homepage-row-heading,.collection-head) { box-shadow:inset 3px 0 0 var(--deck-hi) !important; }
html body .dc-page-hero { border-left:3px solid var(--deck-hi) !important; }
html body .browse-filter-panel { padding:12px !important; background:var(--deck-panel) !important; margin-bottom:12px !important; }
html body .start-latest-topic { box-shadow:none !important; margin:0 0 6px !important; border-radius:10px !important; }

/* start page */
html body .start-alive-grid { display:grid !important; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)) !important; gap:10px !important; }
html body :is(.start-alive-card,.start-news-item,.start-stat-card) { border:1px solid var(--deck-line) !important; border-radius:10px !important; background:var(--deck-inset) !important; }
html body :is(.start-alive-card,.start-news-item,.start-stat-card):hover { border-color:var(--deck-hi) !important; }
html body .start-news-item { margin:0 0 10px !important; }

/* torrent tables: separated rows, every page that lists torrents */
html body table.dc-torrent-table { border-collapse:separate !important; border-spacing:0 4px !important; border:0 !important; background:transparent !important; }
html body table.dc-torrent-table > tbody > tr > td { border:0 !important; border-top:1px solid var(--deck-line) !important; border-bottom:1px solid var(--deck-line) !important; background-color:var(--deck-panel); vertical-align:middle !important; }
html body table.dc-torrent-table > tbody > tr > td:first-child { border-left:1px solid var(--deck-line) !important; border-radius:9px 0 0 9px; }
html body table.dc-torrent-table > tbody > tr > td:last-child { border-right:1px solid var(--deck-line) !important; border-radius:0 9px 9px 0; }
html body table.dc-torrent-table > tbody > tr:hover > td { background-color:var(--deck-over) !important; }

/* forum rows */
html body .fl-category :is(.fl-forum,.fl-forum-row):hover { background:var(--deck-hover) !important; }

@media (min-width:1100px) {
  html body .start-dashboard-grid { display:grid !important; grid-template-columns:minmax(0,1fr) minmax(330px,420px) !important; gap:16px !important; align-items:start !important; }
  html body .start-dashboard-column { min-width:0 !important; width:auto !important; max-width:none !important; float:none !important; padding:0 !important; }
}

/* wide screens: the menu becomes a left rail on every page */
@media (min-width:1280px) {
  html body { padding-left:212px !important; }
  html body nav.dc-nav-shell { position:fixed !important; left:0; top:0; bottom:0; width:212px !important; max-width:212px !important; min-height:0 !important; height:auto !important; margin:0 !important; padding:16px 10px 68px !important; overflow-y:auto; z-index:1100 !important; border:0 !important; border-right:1px solid var(--deck-line) !important; border-radius:0 !important; background:var(--deck-rail) !important; box-shadow:none !important; }
  html body nav.dc-nav-shell .dc-nav-content { display:block !important; height:auto !important; width:100% !important; padding:0 !important; margin:0 !important; }
  html body nav.dc-nav-shell ul.nav { display:flex !important; flex-direction:column !important; align-items:stretch !important; gap:2px; width:100% !important; margin:0 !important; padding:0 !important; float:none !important; height:auto !important; }
  html body nav.dc-nav-shell ul.utility-nav { margin-top:10px !important; padding-top:10px !important; border-top:1px solid var(--deck-line) !important; }
  html body nav.dc-nav-shell ul.nav li { display:block !important; width:100% !important; float:none !important; margin:0 !important; flex:none !important; }
  html body nav.dc-nav-shell ul.nav li > a { display:flex !important; align-items:center; justify-content:flex-start !important; gap:9px; width:100% !important; height:auto !important; min-height:0 !important; padding:9px 12px !important; border-radius:8px !important; white-space:nowrap; }
  html body nav.dc-nav-shell ul.nav li > a:hover { background:var(--deck-hover) !important; }
  html body nav.dc-nav-shell ul.nav li > a.router-link-exact-active { background:var(--deck-hover) !important; box-shadow:inset 3px 0 0 var(--deck-hi) !important; color:var(--deck-text) !important; }
}
/* readability: the site draws some headings and numbers very faint in Dark lite */
html:not(#deck) body :is(.panel-heading,.homepage-row-heading,.collection-head) { background:var(--deck-head) !important; color:var(--deck-text) !important; border-color:var(--deck-line) !important; }
html:not(#deck) body :is(.panel-heading,.homepage-row-heading) :is(h1,h2,h3,h4,strong,b,span) { color:var(--deck-text) !important; }
html:not(#deck) body :is(.start-stats-hero, .start-stat-grid) > *, html:not(#deck) body :is(.start-stats-hero, .start-stat-grid) * { color:var(--deck-text) !important; }
html body .start-stat-grid { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:8px !important; }
html body .start-stats-hero { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:8px !important; }
html body .status-box :is(.hello-label,.stat-label,.stat-item > span:not([class])) { color:var(--deck-soft) !important; }
html:not(#deck) body table.dc-torrent-table > thead :is(tr,th), html:not(#deck) body table.dc-torrent-table > thead th * { background:var(--deck-head) !important; color:var(--deck-text) !important; border-color:var(--deck-line) !important; }
html:not(#deck) body .dc-page-hero :is(h1,h2,p,div.forum-hero-stack), html:not(#deck) body .forum-hero-stack * { color:var(--deck-text) !important; }
html:not(#deck) body .fl-category > :first-child, html:not(#deck) body .fl-category > :first-child * { background-color:var(--deck-head) !important; background-image:none !important; color:var(--deck-text) !important; }
html:not(#deck) body .fl-category > :not(:first-child) :not(a):not(a *):not(.dc-username-wrap):not(.dc-username-wrap *) { color:var(--deck-soft) !important; }
html:not(#deck) body .faq-page :is(h1,h2,h3,p,li,summary) { color:var(--deck-text) !important; }
`;
  const BUILTIN_PREFIX = '@dcts-builtin:';
  const builtinKey = (name) => BUILTIN_PREFIX + name;
  const builtinTemplate = (key) => TEMPLATES.find((t) => builtinKey(t.name) === key);
  const isBuiltinName = (name) => !!builtinTemplate(name);
  const presetDisplayName = (name) => builtinTemplate(name) ? builtinTemplate(name).name : name;
  const presetBaseName = (name) => builtinTemplate(name) ? builtinTemplate(name).name : name;
  const LEGACY_DRACULA = { bg: '#282a36', text: '#f8f8f2', accent: '#bd93f9', link: '#8be9fd' };
  const FONT_STACKS = [
    ['inherit', 'Site default'],
    ['system-ui, -apple-system, "Segoe UI", sans-serif', 'System UI'],
    ['Arial, Helvetica, sans-serif', 'Arial'],
    ['"Segoe UI", Tahoma, sans-serif', 'Segoe UI'],
    ['Roboto, Arial, sans-serif', 'Roboto'],
    ['"Helvetica Neue", Helvetica, Arial, sans-serif', 'Helvetica'],
    ['Verdana, Geneva, sans-serif', 'Verdana'],
    ['Tahoma, Geneva, sans-serif', 'Tahoma'],
    ['"Trebuchet MS", sans-serif', 'Trebuchet MS'],
    ['Inter, "Segoe UI", sans-serif', 'Inter'],
    ['"Open Sans", Arial, sans-serif', 'Open Sans'],
    ['"Noto Sans", Arial, sans-serif', 'Noto Sans'],
    ['Lato, Arial, sans-serif', 'Lato'],
    ['Montserrat, Arial, sans-serif', 'Montserrat'],
    ['Georgia, serif', 'Georgia'],
    ['"Palatino Linotype", "Book Antiqua", Palatino, serif', 'Palatino'],
    ['Garamond, "Times New Roman", serif', 'Garamond'],
    ['"Times New Roman", Times, serif', 'Times New Roman'],
    ['"Courier New", Courier, monospace', 'Courier New'],
    ['Consolas, "Courier New", monospace', 'Consolas'],
    ['"Cascadia Code", Consolas, monospace', 'Cascadia Code'],
    ['"Lucida Console", Monaco, monospace', 'Lucida Console'],
    ['"Comic Sans MS", cursive', 'Comic Sans MS'],
    ['Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif', 'Impact'],
    ['"Franklin Gothic Medium", Arial, sans-serif', 'Franklin Gothic']
  ];
  const SOFT_MATRIX_COLORS = { bg: '#07110a', text: '#c6e7ce', accent: '#3fa35b', link: '#88d99d' };
  const MATRIX_COLORS = TEMPLATES.find((t) => t.name === 'Matrix').v;

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const uniqueIn = (obj, base) => {
    let name = base, i = 2;
    while (Object.prototype.hasOwnProperty.call(obj, name)) name = `${base} (${i++})`;
    return name;
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // 2. Value cleaning
  const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  const FUNC_COLOR = /^(?:rgba?|hsla?)\(\s*[-\d.%\s,/]+\)$/i;
  function cleanColor(v) {
    v = String(v == null ? '' : v).trim();
    return HEX.test(v) || FUNC_COLOR.test(v) ? v : '';
  }
  function cleanFont(v) {
    v = String(v == null ? '' : v).trim();
    return v.length <= 200 && /^[\w\s,"'.-]+$/.test(v) ? v : '';
  }
  // Only plain https/data-image URLs or gradients; nothing that could break out of the declaration.
  function cleanBackground(v) {
    v = String(v == null ? '' : v).trim();
    if (!v || v.length > 2000) return '';
    if (/^(?:repeating-)?(?:linear|radial|conic)-gradient/i.test(v) && /url\s*\(|image|\/\//i.test(v)) return '';
    if (/^https:\/\/[^\s"'()<>\\;{}]+$/i.test(v)) return `url("${v}")`;
    if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(v)) return `url("${v}")`;
    if (/^(?:repeating-)?(?:linear|radial|conic)-gradient\([\w\s#%.,()/+-]+\)(?:\s*,\s*(?:repeating-)?(?:linear|radial|conic)-gradient\([\w\s#%.,()/+-]+\))*$/i.test(v)) return v;
    return '';
  }
  const cssNum = (v, lo, hi, fallback) => { const n = Number(v); return Number.isFinite(n) ? clamp(n, lo, hi) : fallback; };
  const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);

  // 3. Colour maths
  function parseHex(h) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(String(h || '').trim());
    if (!m) return null;
    let x = m[1];
    if (x.length === 3) x = x.split('').map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
  }
  const toHex = (rgb) => '#' + rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const toLin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const fromLin = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  function toOklab(rgb) {
    const [r, g, b] = rgb.map(toLin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function fromOklab([L, a, b]) {
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
    const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
    const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((v) => fromLin(clamp(v, 0, 1)));
  }
  function mix(a, b, t) {
    const A = toOklab(parseHex(a) || [0, 0, 0]), B = toOklab(parseHex(b) || [0, 0, 0]);
    return toHex(fromOklab(A.map((v, i) => v + (B[i] - v) * t)));
  }
  function lum(h) {
    const [r, g, b] = (parseHex(h) || [0, 0, 0]).map(toLin);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const onColor = (bg) => (lum(bg) > 0.179 ? '#111111' : '#ffffff');
  const contrast = (a, b) => { const x = lum(a) + 0.05, y = lum(b) + 0.05; return Math.max(x, y) / Math.min(x, y); };
  const isDark = (p) => lum(p.bg) < 0.18;

  function palette(p) {
    const dark = isDark(p);
    // On dark themes panels are lifted towards the text colour, on light ones they sit slightly below the page.
    return {
      surface: p.surface || mix(p.bg, p.text, dark ? 0.07 : 0.035),
      surface2: p.surface2 || mix(p.bg, p.text, dark ? 0.13 : 0.08),
      border: p.border || mix(p.bg, p.text, dark ? 0.22 : 0.18),
      muted: p.muted || mix(p.text, p.bg, 0.38),
      onAccent: onColor(p.accent)
    };
  }

  // 4. Site areas
  /*
   * box  = elements that get background / border / radius
   * text = elements that get colour / font (defaults to box)
   * hideSel / hideLabel = what the Layout tab can hide
   * allow = which properties the Areas tab offers
   */
  const INPUTS = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="submit"]):not([type="button"]), select, textarea, .form-control, .input-group-addon';
  const BUTTONS = '.dc-ui-button:not([class*="bg-success"]):not([class*="bg-warning"]):not([class*="bg-error"]), .btn, .btn-default, .rule-index-button, .rule-link-button, .category-button, .start-view-all-btn, .collection-view-all-btn, .start-news-action, .shoutbox-send, .dc-back-to-top-button';
  const USERNAMES = '.dc-username, .dc-username-wrap, [class*="user-class"], [class*="user-anim"], .user-glow, .has-custom-username-color';
  const OWNER_USERNAME = 'wintersobituary';
  const CHRISTMAS_SELECTORS = ['.dc-christmas-decor', '.dc-christmas-logo-decor'];
  const EXTRA_SURFACES = ['.panel-body', '.panel-footer', '.start-alive-grid', '.sb-message-column', '.poster-view', '.start-edit-form', '.collection-carousel', '.start-latest-topic-list', '.pv-post-user'];
  const FEATURED_BANNERS = ['.featured-topic-banner', '.featured-topic-banner--styled'];
  const ALL = ['backgroundColor', 'color', 'borderColor', 'borderRadius', 'fontFamily', 'fontSize', 'fontWeight'];
  const HOVER = ['hoverBackgroundColor', 'hoverColor'];

  const SECTIONS = [
    { id: 'header', group: 'Navigation', label: 'Top header (logo bar)', box: ['header.dc-site-top-shell'], allow: ['backgroundColor', 'color', 'borderColor'], hideLabel: 'Top header (logo, Upload / Events / Donate)' }, // ✔
    { id: 'menu', group: 'Navigation', label: 'Menu bar', box: ['.header-shell', '.dc-nav-shell'], text: ['.dc-nav-shell .nav a', '.dc-nav-shell .navbar-toggle'], allow: [...ALL, ...HOVER], hideLabel: 'Menu bar' }, // ✔
    { id: 'menuActive', group: 'Navigation', label: 'Active menu tab', box: ['.dc-nav-shell .nav a.router-link-exact-active', '.dc-nav-shell .nav li.active > a'], allow: ['backgroundColor', 'color', 'borderRadius', 'fontWeight'] }, // ✔

    { id: 'panels', group: 'Content', label: 'Panels & cards', box: ['.panel', '.panel-default', '.box', '.well', '.dc-ui-card', '.dc-panel', '.rule-card', '.rules-index', '.modal-content', '.start-alive-panel', '.start-news-panel', '.start-community-panel', '.start-stats-hero', '.homepage-row-panel', '.poll-box', ...EXTRA_SURFACES], allow: ALL }, // ✔ panel/box/dc-ui-card/rule-card/rules-index + start page panels
    { id: 'panelHeads', group: 'Content', label: 'Panel headings', box: ['.panel-heading', '.modal-header', '.sb-heading', '.rule-card > header'], allow: ['backgroundColor', 'color', 'borderColor', 'fontFamily', 'fontSize', 'fontWeight'] },
    { id: 'hero', group: 'Content', label: 'Page title banner', box: ['.dc-page-hero'], text: ['.dc-page-hero', '.dc-page-hero h1', '.dc-page-hero p'], allow: ['backgroundColor', 'color', 'borderColor', 'borderRadius'] }, // ✔
    { id: 'tiles', group: 'Content', label: 'Tiles (Start page, posters, mobile rows)', box: ['.start-alive-card', '.start-news-item', '.start-stat-card', '.torrent-mobile-card', '.poster-card', '.start-latest-topic'], allow: ['backgroundColor', 'color', 'borderColor', 'borderRadius', ...HOVER] }, // ✔ homepage
    { id: 'rowHeads', group: 'Content', label: 'Homepage row headings & carousel', box: ['.homepage-row-heading', '.collection-head'], allow: ['backgroundColor', 'color', 'borderColor', 'fontFamily', 'fontSize', 'fontWeight'] }, // ✔ homepage
    { id: 'headings', group: 'Content', label: 'Headings (h1 – h6)', box: [], text: ['#contentContainer :is(h1, h2, h3, h4, h5, h6)'], allow: ['color', 'fontFamily', 'fontWeight'] }, // ✔ #contentContainer
    { id: 'bodyText', group: 'Content', label: 'Body text', box: [], text: ['#contentContainer', '.rule-body', '.panel-body'], allow: ['color', 'fontFamily', 'fontSize'] }, // ✔
    { id: 'badges', group: 'Content', label: 'Small badges / labels', box: ['[data-slot="base"].rounded-sm'], allow: ['borderRadius', 'fontFamily', 'fontWeight'] }, // ✔ e.g. "Community guidelines"

    { id: 'buttons', group: 'Controls', label: 'Buttons', box: [BUTTONS], allow: [...ALL, ...HOVER] }, // ✔
    { id: 'inputs', group: 'Controls', label: 'Inputs & search box', box: [INPUTS], allow: ['backgroundColor', 'color', 'borderColor', 'borderRadius', 'fontFamily', 'fontSize'] }, // ✔

    { id: 'tableHead', group: 'Data', label: 'Table header row', box: ['thead', 'thead th', '.dc-torrent-table th', '.table th'], allow: ['backgroundColor', 'color', 'borderColor', 'fontFamily', 'fontSize', 'fontWeight'] },
    { id: 'tableRows', group: 'Data', label: 'Table rows', box: ['.dc-torrent-table td', '.dc-torrent-table tr', '.table td', '.table tr'], allow: ['backgroundColor', 'color', 'borderColor', 'fontFamily', 'fontSize', ...HOVER] },
    { id: 'torrentNames', group: 'Data', label: 'Torrent titles', box: [], text: ['.torrent-name', '.torrent-title-hover', '.torrent-mobile-name', '.start-alive-copy strong'], allow: ['color', 'fontFamily', 'fontSize', 'fontWeight'] },
    { id: 'torrentBadges', group: 'Data', label: 'Torrent badges (genre, size, labels)', box: ['.genre-badge', '.torrent-meta-badge', '.label'], allow: ['backgroundColor', 'color', 'borderColor', 'borderRadius', 'fontSize', 'fontWeight'] }, // ✔ homepage
    { id: 'stats', group: 'Data', label: 'Your stats box (ratio, UL, DL…)', box: ['.status-box'], text: ['.status-box', '.status-box .stat-item'], allow: ALL }, // ✔
    { id: 'statLabels', group: 'Data', label: 'Stat labels (Ratio:, UL:, DL:…)', box: [], text: ['.stat-label', '.hello-label'], allow: ['color', 'fontFamily', 'fontSize', 'fontWeight'] }, // ✔

    { id: 'shoutbox', group: 'Community', label: 'Shoutbox', box: ['.shoutbox-panel', '.shoutbox-compose'], text: ['.sb-msg', '.sb-message', '.sb-time'], allow: ALL }, // ✔ homepage
    { id: 'footer', group: 'Page', label: 'Footer', box: ['footer.dc-site-footer'], allow: ['backgroundColor', 'color', 'borderColor', 'fontFamily', 'fontSize'], hideLabel: 'Footer' }, // ✔
    { id: 'banners', group: 'Page', label: 'Featured banners', box: FEATURED_BANNERS, hideSel: ['.featured-banners'], allow: ['backgroundColor', 'color', 'borderColor', 'borderRadius'], hideLabel: 'Featured banners' },
    { id: 'donate', group: 'Page', label: 'Donation bar', box: ['.donatebar'], allow: ['backgroundColor', 'color'], hideLabel: 'Donation bar' }, // ✔
    { id: 'decor', group: 'Page', label: 'Christmas decorations', box: [], hideSel: CHRISTMAS_SELECTORS, allow: [] }, // migrated to a global toggle
  ];
  const SECTION_GROUPS = ['Navigation', 'Content', 'Controls', 'Data', 'Community', 'Page'];
  const SECTION_BY_ID = Object.fromEntries(SECTIONS.map((s) => [s.id, s]));

  const PROPS = {
    backgroundColor: { label: 'Background', type: 'color', where: 'box' },
    color: { label: 'Text colour', type: 'color', where: 'text' },
    borderColor: { label: 'Border colour', type: 'color', where: 'box' },
    borderRadius: { label: 'Corner radius (px)', type: 'number', min: 0, max: 100, where: 'box' },
    fontFamily: { label: 'Font', type: 'text', where: 'text' },
    fontSize: { label: 'Font size (px)', type: 'number', min: 6, max: 72, where: 'text' },
    fontWeight: { label: 'Font weight', type: 'select', options: ['300', '400', '500', '600', '700', '800'], where: 'text' },
    hoverBackgroundColor: { label: 'Background on hover', type: 'color', where: 'box' },
    hoverColor: { label: 'Text colour on hover', type: 'color', where: 'text' }
  };

  // 5. Preset normalising and migration
  function cleanSections(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const [id, vals] of Object.entries(raw)) {
      const def = SECTION_BY_ID[id];
      if (!def || !vals || typeof vals !== 'object') continue;
      const s = {};
      for (const key of def.allow) {
        if (!(key in vals)) continue;
        const spec = PROPS[key], v = vals[key];
        if (spec.type === 'color') { const c = cleanColor(v); if (c) s[key] = c; }
        else if (spec.type === 'text') { const f = cleanFont(v); if (f) s[key] = f; }
        else if (spec.type === 'number') s[key] = cssNum(v, spec.min, spec.max, spec.min);
        else if (spec.options.includes(String(v))) s[key] = String(v);
      }
      if (vals.hide === true && (def.hideLabel || def.hideSel)) s.hide = true;
      if (Object.keys(s).length) out[id] = s;
    }
    return out;
  }

  // Turns anything (old versions, imports, hand edits) into a complete, valid preset.
  function normalize(raw) {
    const r = Object.assign({}, raw || {});
    // v3/v4 migrations
    const OLD_HIDE = { hideHeader: 'header', hideNav: 'menu', hideFooter: 'footer', hideBanners: 'banners', hideDonate: 'donate', hideDecor: 'decor' };
    r.sections = Object.assign({}, r.sections);
    for (const [k, id] of Object.entries(OLD_HIDE)) if (r[k]) r.sections[id] = Object.assign({}, r.sections[id], { hide: true });
    let migratedCSS = '';
    if (Array.isArray(r.overrides)) {
      migratedCSS = r.overrides.filter((o) => o && o.enabled !== false && o.selector && !/[{};<>]/.test(o.selector)).map((o) => {
        const p = o.props || {}, d = [];
        if (cleanColor(p.color)) d.push(`color: ${p.color}`);
        if (cleanColor(p.backgroundColor)) d.push(`background-color: ${p.backgroundColor}`, 'background-image: none');
        if (cleanColor(p.borderColor)) d.push(`border-color: ${p.borderColor}`);
        if (cleanFont(p.fontFamily)) d.push(`font-family: ${p.fontFamily}`);
        if (p.fontSize) d.push(`font-size: ${cssNum(p.fontSize, 6, 72, 14)}px`);
        if (p.borderRadius != null) d.push(`border-radius: ${cssNum(p.borderRadius, 0, 100, 0)}px`);
        if (p.hide) d.push('display: none');
        return d.length ? `${o.selector} { ${d.map((x) => x + ' !important').join('; ')}; }\n` : '';
      }).join('');
    }
    // Field by field
    const d = DEFAULTS, p = {};
    p.bg = cleanColor(r.bg) || d.bg;
    p.text = cleanColor(r.text) || d.text;
    p.accent = cleanColor(r.accent) || d.accent;
    p.link = cleanColor(r.link) || d.link;
    ['surface', 'surface2', 'border', 'muted', 'success', 'warning', 'error', 'info'].forEach((k) => { p[k] = cleanColor(r[k]); });
    p.fontFamily = cleanFont(r.fontFamily) || 'inherit';
    p.fontSize = cssNum(r.fontSize, 0, 32, 0);
    p.pageWidth = cssNum(r.pageWidth, 0, 4000, 0);
    p.radius = r.radius === undefined ? -1 : cssNum(r.radius, -1, 40, -1);
    p.panelOpacity = r.panelOpacity === undefined ? 100 : cssNum(r.panelOpacity, 20, 100, 100);
    p.panelBlur = cssNum(r.panelBlur, 0, 40, 0);
    p.bgImage = r.bgImage ? (cleanBackground(r.bgImage) ? String(r.bgImage).trim() : '') : '';
    p.bgSize = oneOf(r.bgSize, ['cover', 'contain', 'auto'], 'cover');
    p.bgFixed = r.bgFixed !== false;
    p.logoVariant = oneOf(r.logoVariant, ['auto', 'site'], 'auto');
    p.accentButtons = r.accentButtons === true;
    p.snatched = r.snatched !== false;
    p.compactMode = r.compactMode === true;
    p.themedScrollbars = r.themedScrollbars !== false;
    p.deepTheme = r.deepTheme !== false;
    p.siteColors = r.siteColors === true;
    p.sections = cleanSections(r.sections);
    p.customCSS = typeof r.customCSS === 'string' ? r.customCSS.slice(0, 100000) : '';
    if (migratedCSS) p.customCSS = (p.customCSS ? p.customCSS + '\n' : '') + '/* migrated from the old element picker */\n' + migratedCSS;
    return p;
  }

  // Things worth a warning before importing someone else's preset.
  function risks(p) {
    const out = [];
    const css = p.customCSS || '';
    if (/@import|url\s*\(/i.test(css)) out.push('its custom CSS contains link or import code');
    if (/display\s*:\s*none/i.test(css)) out.push('its custom CSS hides parts of the page');
    return out;
  }

  // Resolve CSS escapes and comments first, so disguised links are seen for what they are.
  function decodeCSS(s) {
    return s.replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/\\(?:([0-9a-f]{1,6})[ \t\r\n\f]?|(\r\n|[\n\r\f])|([\s\S]))/gi, (m, hex, newline, ch) => {
        if (newline) return '';
        if (!hex) return ch;
        const n = parseInt(hex, 16);
        return n && n <= 0x10ffff ? String.fromCodePoint(n) : '\ufffd';
      }).replace(/\\/g, '/');
  }

  function containsOutsiderLinks(value) {
    if (typeof value === 'string') {
      const text = decodeCSS(value);
      // also look at the text before comment removal, in case "/*" sat inside a quoted string
      return [text, value].some((t) => /@import\b|image-set\s*\(|\bsrc\s*\(|https?:|(?:ftp|blob|file):|\/\//i.test(t)
        || [...t.matchAll(/url\s*\(\s*(['"]?)([\s\S]*?)\1\s*(?:\)|$)/gi)].some((m) => !/^data:/i.test(m[2].trim())));
    }
    if (Array.isArray(value)) return value.some(containsOutsiderLinks);
    if (value && typeof value === 'object') return Object.values(value).some(containsOutsiderLinks);
    return false;
  }

  // 6. Storage
  const readJSON = (key, fallback) => {
    try { const v = JSON.parse(GM_getValue(key, 'null')); return v == null ? fallback : v; } catch (e) { return fallback; }
  };

  function loadPresets() {
    const out = { [LOCKED]: clone(DEFAULTS) };
    TEMPLATES.forEach((template) => { out[builtinKey(template.name)] = normalize(template.v); });
    let stored = readJSON(KEY_DATA, null);
    let migrated = null, firstRun = false, migratedMatrix = false, migratedDracula = false;

    if (!stored || typeof stored !== 'object' || typeof stored.presets !== 'object') {
      // First run of v5: carry over everything saved by older versions.
      const old = readJSON(KEY_V1, {});
      stored = { schema: SCHEMA, presets: (old && typeof old === 'object' && !Array.isArray(old)) ? old : {} };
      firstRun = true;
    }
    for (const [name, raw] of Object.entries(stored.presets || {})) {
      if (!raw || typeof raw !== 'object') continue;
      if (name === LOCKED) {
        // Older versions let you edit "Default": keep that work under a new name.
        const n = normalize(raw);
        if (Object.keys(DEFAULTS).some((k) => !same(n[k], DEFAULTS[k]))) { migrated = uniqueIn(out, 'My theme'); out[migrated] = n; }
        continue;
      }
      const preset = normalize(raw);
      if (name === 'Dracula' && same(preset, normalize(LEGACY_DRACULA))) {
        migratedDracula = true;
        continue;
      }
      // Restore only the softened stock Matrix palette; preserve any user-adjusted colors.
      if (name === 'Matrix' && Object.keys(SOFT_MATRIX_COLORS).every((key) => String(raw[key]).toLowerCase() === SOFT_MATRIX_COLORS[key])) {
        Object.keys(SOFT_MATRIX_COLORS).forEach((key) => { preset[key] = MATRIX_COLORS[key]; });
        migratedMatrix = true;
      }
      out[name] = preset;
    }
    return { presets: out, migrated, firstRun, migratedMatrix, migratedDracula };
  }

  let { presets, migrated, firstRun, migratedMatrix, migratedDracula } = loadPresets();
  let activeName = GM_getValue(KEY_ACTIVE, LOCKED);
  let enabled = GM_getValue(KEY_ENABLED, true) !== false;
  if (migrated && activeName === LOCKED) activeName = migrated;
  if (migratedDracula && activeName === 'Dracula') activeName = builtinKey('Nord');
  if (!presets[activeName]) activeName = LOCKED;
  const storedChristmasVisible = GM_getValue(KEY_CHRISTMAS, null);
  let layoutOn = GM_getValue(KEY_LAYOUT, false) === true;
  let layout2On = GM_getValue(KEY_LAYOUT2, false) === true;
  let christmasVisible = storedChristmasVisible == null
    ? !((presets[activeName].sections || {}).decor || {}).hide
    : storedChristmasVisible !== false;
  if (storedChristmasVisible == null) GM_setValue(KEY_CHRISTMAS, christmasVisible);

  function persist() {
    const toStore = Object.assign({}, presets);
    delete toStore[LOCKED];
    Object.keys(toStore).filter(isBuiltinName).forEach((name) => delete toStore[name]);
    GM_setValue(KEY_DATA, JSON.stringify({ schema: SCHEMA, presets: toStore }));
  }
  if (firstRun || migrated || migratedMatrix || migratedDracula) {
    persist();
    if (firstRun || migrated || migratedDracula) GM_setValue(KEY_ACTIVE, activeName);
  }

  // Working copy: every edit goes here and previews live; Save copies it into `presets`.
  let draft = null, dirty = false, comparing = false;
  let undoStack = [], redoStack = [];
  const isDefault = () => activeName === LOCKED;
  const isLocked = () => isDefault() || isBuiltinName(activeName);
  const cur = () => draft;
  function loadDraft() { draft = clone(presets[activeName]); dirty = false; undoStack = []; redoStack = []; }
  loadDraft();

  // 7. CSS generation
  /*
   * The site is a Nuxt UI app: classes such as bg-default / bg-elevated / text-default / ring-default
   * resolve to --ui-* variables, so overriding those re-themes everything built with them.
   * The site also has its own light / dark / dark-lite switch (html[data-ui-mode], html.light/.dark),
   * so the variables are set on every one of those root selectors.
   * Older "legacy" classes (panel, box, table …) are styled explicitly below.
   */
  const ROOT_SEL = ':root, html, html.light, html.dark, html[data-ui-mode]';
  const WRAP = (sels) => `html:not(#dcts-s) body :is(${sels.join(', ')})`; // :not(#id) = specificity bump so area rules beat the global ones
  // Extra #id weight while theme 2 is on, so a theme's area settings still win over the layout.
  const AREA = (sels) => (layout2On ? `html:not(#dcts-s):not(#dcts-t):not(#dcts-u):not(#dcts-v) body :is(${sels.join(', ')})` : WRAP(sels));
  const imp = (arr) => arr.map((d) => d + ' !important').join('; ');
  const LINK_EXCLUDE = `.dc-ui-button, .btn, .sceditor-button, ${USERNAMES}, .dc-logo-link, .donatebar, .start-alive-card, .rule-index-button, .rule-link-button`;

  function sectionCSS(def, v) {
    if (!v || def.id === 'decor') return '';
    const box = [], txt = [], hoverBox = [], hoverTxt = [];
    if (v.backgroundColor) box.push(`background-color: ${v.backgroundColor}`, 'background-image: none');
    if (v.borderColor) box.push(`border-color: ${v.borderColor}`);
    if (v.borderRadius != null) box.push(`border-radius: ${Number(v.borderRadius)}px`);
    if (v.color) txt.push(`color: ${v.color}`);
    if (v.fontFamily) txt.push(`font-family: ${v.fontFamily}`);
    if (v.fontSize) txt.push(`font-size: ${Number(v.fontSize)}px`);
    if (v.fontWeight) txt.push(`font-weight: ${v.fontWeight}`);
    if (v.hoverBackgroundColor) hoverBox.push(`background-color: ${v.hoverBackgroundColor}`, 'background-image: none');
    if (v.hoverColor) hoverTxt.push(`color: ${v.hoverColor}`);
    const textSel = def.text || def.box;
    let out = '';
    if (box.length && def.box.length) out += `${AREA(def.box)} { ${imp(box)}; }\n`;
    if (txt.length && textSel.length) out += `${AREA(textSel)} { ${imp(txt)}; }\n`;
    if (hoverBox.length && def.box.length) out += `${AREA(def.box)}:hover { ${imp(hoverBox)}; }\n`;
    if (hoverTxt.length && textSel.length) out += `${AREA(textSel)}:hover { ${imp(hoverTxt)}; }\n`;
    const hs = def.hideSel || def.box;
    if (v.hide && hs.length) out += `${layout2On ? AREA(hs) : hs.join(', ')} { display: none !important; }\n`;
    return out;
  }

  function snatchedCSS(p) {
    const c = palette(p);
    const lab = (h) => toOklab(parseHex(h) || [0, 0, 0]);
    const gap = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
    // Pick whichever highlight differs most from this theme's own colours.
    const choices = isDark(p) ? ['#ffd21f', '#ff4fa3', '#22d3ee', '#ff8a1f'] : ['#d9480f', '#c2187a', '#0b7285', '#6d28d9'];
    const score = (h) => Math.min(...[c.surface, p.text, p.accent, p.link].map((x) => gap(h, x)));
    const hl = choices.reduce((best, h) => (score(h) > score(best) ? h : best));
    // Tint the row as strongly as possible while the title stays readable.
    let t = 0.34;
    while (t > 0.14 && (contrast(p.link, mix(c.surface, hl, t)) < 3.5 || contrast(p.text, mix(c.surface, hl, t)) < 4.5)) t -= 0.04;
    const row = mix(c.surface, hl, t);
    const w = 'html:not(#dcts-s) body';
    const cell = `${w} .table.dc-torrent-table > tbody > tr.is-snatched > td`;
    const card = `${w} article.torrent-mobile-card.is-snatched`;
    return `
${cell} { background-color: ${row} !important; background-image: none !important; border-top: 2px solid ${hl} !important; border-bottom: 2px solid ${hl} !important; }
${cell}:first-child { box-shadow: inset 7px 0 0 ${hl} !important; }
${card} { background-color: ${row} !important; background-image: none !important; border: 2px solid ${hl} !important; box-shadow: inset 7px 0 0 ${hl} !important; }
${w} .torrent-meta-badge.snatched-badge, ${w} .torrent-meta-badge.snatched-badge * { color: ${onColor(hl)} !important; }
${w} .torrent-meta-badge.snatched-badge { background-color: ${hl} !important; border-color: ${hl} !important; font-weight: 800 !important; }
${layout2On ? `@media (min-width:1280px) { html:not(#dcts-s):not(#dcts-t):not(#dcts-u) body table.dc-torrent-table > tbody > tr.is-snatched { background: ${row} !important; border: 2px solid ${hl} !important; box-shadow: inset 7px 0 0 ${hl} !important; } }` : ''}
`;
  }

  function buildCSS(p) {
    // Layout-only theme: none of our colours, just the area settings and custom CSS.
    if (p.siteColors) return SECTIONS.map((def) => sectionCSS(def, (p.sections || {})[def.id])).concat(p.customCSS || '').join('\n');
    const c = palette(p);
    const dark = isDark(p);
    const buttonAccent = mix(p.accent, p.bg, dark ? 0.25 : 0.1);
    const infoColor = p.info || p.accent;
    const infoSurface = mix(c.surface2, infoColor, dark ? 0.2 : 0.1);
    const infoText = contrast(p.text, infoSurface) >= 4.5 ? p.text : onColor(infoSurface);
    const css = [];
    const surfaceBlend = p.panelOpacity < 100 ? `color-mix(in srgb, ${c.surface} ${p.panelOpacity}%, transparent)` : c.surface;
    const bgImage = cleanBackground(p.bgImage);
    const semantic = ['success', 'warning', 'error', 'info'].filter((k) => p[k]).map((k) => `  --ui-${k}: ${p[k]} !important;`).join('\n');

    css.push(`
${ROOT_SEL} {
  color-scheme: ${dark ? 'dark' : 'light'} !important;
  --dcts-bg: ${p.bg}; --dcts-surface: ${surfaceBlend}; --dcts-surface-solid: ${c.surface}; --dcts-surface2: ${c.surface2};
  --dcts-border: ${c.border}; --dcts-text: ${p.text}; --dcts-muted: ${c.muted};
  --dcts-accent: ${p.accent}; --dcts-on-accent: ${c.onAccent}; --dcts-link: ${p.link};
  --dcts-button-accent: ${buttonAccent}; --dcts-on-button-accent: ${onColor(buttonAccent)};
  --dcts-info-surface: ${infoSurface};
  --dcts-info-border: ${mix(c.border, infoColor, 0.45)};
  --dcts-info-text: ${infoText};
${p.radius >= 0 ? `  --dcts-radius: ${Number(p.radius)}px;` : ''}
${p.pageWidth > 0 ? `  --dcts-width: ${Number(p.pageWidth)}px;` : ''}
${p.fontFamily && p.fontFamily !== 'inherit' ? `  --dcts-font: ${p.fontFamily};` : ''}
${bgImage ? `  --dcts-bg-image: ${bgImage};` : ''}
  --dcts-surface3: ${mix(c.surface2, p.text, 0.1)}; --dcts-sunk: ${mix(p.bg, '#000000', dark ? 0.4 : 0.05)}; --dcts-page-fill: ${bgImage ? 'transparent' : p.bg};
  --dc-bg: ${p.bg} !important; --dc-bg-outer: ${c.surface} !important;
  --dc-surface-0: ${c.surface} !important; --dc-surface-1: ${surfaceBlend} !important;
  --dc-surface-2: ${c.surface2} !important; --dc-surface-3: ${mix(c.surface2, p.text, 0.1)} !important;
  --dc-border: ${c.border} !important; --dc-border-strong: ${mix(c.border, p.text, 0.2)} !important;
  --dc-text: ${p.text} !important; --dc-text-soft: ${mix(p.text, p.bg, 0.2)} !important;
  --dc-text-muted: ${c.muted} !important; --dc-muted: ${c.muted} !important;
  --dc-link: ${p.link} !important; --dc-link-hover: ${mix(p.link, p.text, dark ? 0.2 : 0.1)} !important;
  --dc-hover: ${mix(c.surface2, p.text, 0.1)} !important; --dc-btn-border: ${c.border} !important;
  --dc-panel-head-top: ${mix(c.surface2, p.text, 0.1)} !important; --dc-panel-head-bottom: ${c.surface} !important;
${p.radius >= 0 ? `  --dc-radius: ${Number(p.radius)}px !important;` : ''}
${p.fontFamily && p.fontFamily !== 'inherit' ? `  --dc-font: ${p.fontFamily} !important; --dc-display: ${p.fontFamily} !important;` : ''}
${p.pageWidth > 0 ? `  --dc-page-width: ${Number(p.pageWidth)}px !important; --dc-site-width: ${Number(p.pageWidth)}px !important; --dc-site-half: ${Number(p.pageWidth) / 2}px !important;` : ''}
  --ui-bg: ${p.bg} !important;
  --ui-bg-muted: ${c.surface} !important;
  --ui-bg-elevated: ${c.surface2} !important;
  --ui-bg-accented: ${mix(c.surface2, p.text, 0.1)} !important;
  --ui-bg-inverted: ${p.text} !important;
  --ui-border: ${c.border} !important;
  --ui-border-muted: ${mix(p.bg, p.text, 0.12)} !important;
  --ui-border-accented: ${mix(p.bg, p.text, 0.3)} !important;
  --ui-border-inverted: ${p.text} !important;
  --ui-text: ${p.text} !important;
  --ui-text-highlighted: ${p.text} !important;
  --ui-text-toned: ${mix(p.text, p.bg, 0.2)} !important;
  --ui-text-muted: ${c.muted} !important;
  --ui-text-dimmed: ${mix(p.text, p.bg, 0.55)} !important;
  --ui-text-inverted: ${c.onAccent} !important;
  --ui-primary: ${p.accent} !important;
${p.radius >= 0 ? `  --ui-radius: ${Number(p.radius)}px !important;` : ''}
${semantic}
}

html, body, .dc-app-shell { background-color: var(--dcts-bg) !important; color: var(--dcts-text) !important; }
${bgImage ? `html body { background-image: ${bgImage} !important; background-size: ${p.bgSize} !important; background-position: center top !important; background-repeat: ${p.bgSize === 'auto' ? 'repeat' : 'no-repeat'} !important; background-attachment: ${p.bgFixed ? 'fixed' : 'scroll'} !important; }
.dc-app-shell { background-color: transparent !important; }` : ''}
${p.fontSize > 0 ? `html, body { font-size: ${Number(p.fontSize)}px !important; }` : ''}
${p.fontFamily && p.fontFamily !== 'inherit' ? `html body, input, select, textarea, button { font-family: ${p.fontFamily} !important; }` : ''}
${p.pageWidth > 0 ? `.dc-app-shell > .container { max-width: ${Number(p.pageWidth)}px !important; width: 100% !important; }` : ''}
${p.themedScrollbars ? `html { scrollbar-color: ${mix(p.bg, p.text, 0.3)} ${p.bg}; }` : ''}

/* ---- surfaces ---- */
.panel, .panel-default, .box, .well, .modal-content, .dropdown-menu, [role="dialog"],
.list-group-item:not([class*="list-group-item-"]),
.start-alive-card, .start-news-item, .start-stat-card, .torrent-mobile-card, .poster-card,
${EXTRA_SURFACES.join(', ')},
.dc-ui-card, .dc-panel, .rule-card, .rules-index, .dc-page-hero, .homepage-row-panel,
.dc-site-top-shell, .header-shell, .dc-nav-shell {
  background-color: var(--dcts-surface) !important;
  border-color: var(--dcts-border) !important;
${p.panelBlur > 0 ? `  backdrop-filter: blur(${Number(p.panelBlur)}px) !important; -webkit-backdrop-filter: blur(${Number(p.panelBlur)}px) !important;` : ''}
}
.panel, .panel-default, .box, .well, .modal-content, .dropdown-menu, [role="dialog"],
.start-alive-card, .start-news-item, .start-stat-card, .torrent-mobile-card,
${EXTRA_SURFACES.join(', ')},
.dc-ui-card, .dc-panel, .rule-card, .rules-index, .dc-page-hero, .homepage-row-panel,
.dc-site-top-shell, .header-shell, .dc-nav-shell, .status-box {
  background-image: none !important;
}
${p.radius >= 0 ? `.panel, .panel-default, .box, .well, .modal-content, .dropdown-menu, .dc-ui-card, .dc-panel, .rule-card, .rules-index, .dc-page-hero, .start-alive-card, .start-news-item, .start-stat-card, .torrent-mobile-card, .poster-card, .form-control, .dc-ui-button, .btn, .rule-index-button { border-radius: ${Number(p.radius)}px !important; }` : ''}
/* a panel inside a panel stays solid so glass effects do not stack up */
.dc-panel .box, .dc-panel .panel, .dc-ui-card .dc-ui-card, .rule-card .box { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
.dc-page-hero { background-image: none !important; }
.start-alive-card { color: var(--dcts-text) !important; }
.rule-index-button, .rule-link-button {
  background-color: var(--dcts-surface2) !important; color: var(--dcts-text) !important; border-color: var(--dcts-border) !important;
}
.start-alive-meta, .text-muted, .text-small, small, .hello-label, .stat-label { color: var(--dcts-muted) !important; }
hr { border-color: var(--dcts-border) !important; }

/* ---- tables ---- */
.dc-torrent-table, .dc-torrent-table-wrap, .table { border-color: var(--dcts-border) !important; }
.dc-torrent-table td, .dc-torrent-table tr, .table td, .table tr { background-color: transparent !important; border-color: var(--dcts-border) !important; }
.dc-torrent-table tbody tr:hover td, .table tbody tr:hover td { background-color: var(--dcts-surface2) !important; }

/* ---- headings / table heads ---- */
.panel-heading, .modal-header, .sb-heading, .homepage-row-heading, .collection-head, thead, thead th, .dc-torrent-table th, .table th, .rule-card > header {
  background-color: var(--dcts-surface2) !important; background-image: none !important;
  color: var(--dcts-text) !important; border-color: var(--dcts-border) !important;
}

/* ---- form controls ---- */
${INPUTS}, .shoutbox-compose .shoutbox-input {
  background-color: var(--dcts-surface-solid) !important; background-image: none !important;
  color: var(--dcts-text) !important; border-color: var(--dcts-border) !important;
}
input::placeholder, textarea::placeholder { color: var(--dcts-muted) !important; opacity: 1; }
input[type="checkbox"], input[type="radio"], input[type="range"], progress { accent-color: var(--dcts-accent); }

/* ---- navigation ---- */
.dc-nav-shell, .dc-nav-shell .nav a, .dc-nav-shell .navbar-toggle { color: var(--dcts-text) !important; }
.dc-nav-shell .navbar-toggle .icon-bar { background-color: var(--dcts-text) !important; }
.dc-nav-shell .nav a:hover { background-color: var(--dcts-surface2) !important; }
.dc-nav-shell .nav a.router-link-exact-active, .dc-nav-shell .nav li.active > a {
  background-color: var(--dcts-accent) !important; color: var(--dcts-on-accent) !important;
}

/* ---- header actions ---- */
.dc-top-upload-button, .dc-top-actions .dc-ui-button {
  background-color: var(--dcts-surface3) !important; background-image: none !important;
  border-color: var(--dcts-surface3) !important; color: var(--dcts-text) !important;
}
.dc-top-upload-button:hover, .dc-top-actions .dc-ui-button:hover { filter: brightness(1.08); }

/* ---- info alerts ---- */
.alert-info, .pv-alert-info {
  background-color: var(--dcts-info-surface) !important; background-image: none !important;
  color: var(--dcts-info-text) !important; border-color: var(--dcts-info-border) !important;
}

/* ---- featured banners ---- */
${FEATURED_BANNERS.join(', ')} {
  background-color: var(--dcts-surface2) !important; background-image: none !important;
  color: var(--dcts-text) !important; border-color: var(--dcts-border) !important;
}
${FEATURED_BANNERS.map((selector) => `${selector} a`).join(', ')} { color: var(--dcts-link) !important; }

/* ---- forum editor ---- */
.sceditor-container, .sceditor-toolbar {
  background-color: var(--dcts-surface) !important; background-image: none !important;
  color: var(--dcts-text) !important; border-color: var(--dcts-border) !important;
}
.sceditor-group { border-color: var(--dcts-border) !important; }
.sceditor-button { color: var(--dcts-text) !important; }
.sceditor-button:hover, .sceditor-button.active {
  background-color: var(--dcts-surface2) !important; border-color: var(--dcts-border) !important;
}
html body #__nuxt .sceditor-container.dc-bbcode-editor {
  background-color: var(--dcts-surface) !important; background-image: none !important;
  color: var(--dcts-text) !important; border-color: var(--dcts-border) !important;
}
html body #__nuxt .dc-bbcode-editor iframe,
html body #__nuxt .dc-bbcode-editor textarea {
  background: var(--dcts-surface-solid) !important; color: var(--dcts-text) !important;
}

/* ---- links: :where() keeps the exclusions at zero specificity so nav / button rules still win ---- */
html body a:where(:not(${LINK_EXCLUDE})),
html body a:where(:not(${LINK_EXCLUDE})):visited { color: var(--dcts-link) !important; }

/* ---- accent ---- */
.btn-primary, .dc-ui-button[class~="bg-primary"] {
  background-color: var(--dcts-button-accent) !important; background-image: none !important; border-color: var(--dcts-button-accent) !important;
  color: var(--dcts-on-button-accent) !important;
}
.label-primary, .progress-bar, .daily-bonus-progress > span, .donatebar-fill::-webkit-progress-value {
  background-color: var(--dcts-accent) !important; border-color: var(--dcts-accent) !important; color: var(--dcts-on-accent) !important;
}
.donatebar-fill::-moz-progress-bar { background-color: var(--dcts-accent) !important; }
::selection { background: var(--dcts-accent); color: var(--dcts-on-accent); }
`);

    if (p.logoVariant === 'auto') {
      // The site shows a different logo file for light and dark mode; force the one that suits this theme.
      css.push(dark
        ? `.dc-logo-img--light { display: none !important; } .dc-logo-img--dark { display: block !important; }`
        : `.dc-logo-img--dark { display: none !important; } .dc-logo-img--light { display: block !important; }`);
    }

    if (p.accentButtons) {
      css.push(`
${BUTTONS}, input[type="submit"], input[type="button"] {
  background-color: var(--dcts-button-accent) !important; background-image: none !important;
  border-color: var(--dcts-button-accent) !important; color: var(--dcts-on-button-accent) !important;
}
.dc-ui-button:hover, .btn:hover { filter: brightness(1.12); }
`);
    }

    if (p.compactMode) {
      css.push(`
body { line-height: 1.3 !important; }
.panel-body, .box, .dc-ui-card-body { padding: 6px 8px !important; }
.list-group-item { padding: 3px 8px !important; }
.dc-torrent-table td, .dc-torrent-table th, .table td, .table th { padding-top: 2px !important; padding-bottom: 2px !important; }
`);
    }

    if (p.deepTheme) css.push(deepCSS());
    css.push(`
/* ---- torrent detail page ---- */
html body #__nuxt .torrent-hero-card::before {
  background:
    radial-gradient(circle at 72% 24%, color-mix(in srgb, var(--dcts-accent) 18%, transparent), transparent 24%),
    linear-gradient(90deg, color-mix(in srgb, var(--dcts-bg) 88%, transparent), color-mix(in srgb, var(--dcts-bg) 62%, transparent) 52%, color-mix(in srgb, var(--dcts-bg) 84%, transparent)) !important;
}
html body #__nuxt :is(.torrent-info-card, .torrent-media-panel, .media-info-section, .torrent-descr, .pv-reply-card) {
  background: var(--dcts-surface) !important; background-image: none !important;
  color: var(--dcts-text) !important; border-color: var(--dcts-border) !important;
}
html body #__nuxt .media-info-heading {
  background: var(--dcts-surface2) !important; color: var(--dcts-text) !important;
  border-color: var(--dcts-border) !important;
}
html body #__nuxt .media-info-value { color: var(--dcts-text) !important; }
html body #__nuxt .media-info-label,
html body #__nuxt .torrent-descr-cell::before,
html body #__nuxt .torrent-mediainfo-cell::before { color: var(--dcts-muted) !important; }
html body #__nuxt .media-info-table td,
html body #__nuxt .pv-reply-header,
html body #__nuxt .torrent-hero-poster { border-color: var(--dcts-border) !important; }
html body #__nuxt .torrent-hero-movie { color: var(--dcts-text) !important; }
html body #__nuxt .pv-btn-primary,
html body #__nuxt .torrent-action-download {
  background: var(--dcts-button-accent) !important; background-image: none !important;
  border-color: var(--dcts-button-accent) !important; color: var(--dcts-on-button-accent) !important;
}
html body #__nuxt .pv-btn-primary *,
html body #__nuxt .torrent-action-download * { color: var(--dcts-on-button-accent) !important; }
`);
    SECTIONS.forEach((def) => { const s = sectionCSS(def, (p.sections || {})[def.id]); if (s) css.push(s); });
    if (p.snatched) css.push(snatchedCSS(p));
    css.push(p.customCSS || '');
    css.push(`${WRAP([USERNAMES])} {
  color: var(--dcts-site-user-color, inherit) !important;
  font-family: var(--dcts-site-user-font-family, inherit) !important;
  font-size: var(--dcts-site-user-font-size, inherit) !important;
  font-weight: var(--dcts-site-user-font-weight, inherit) !important;
  font-style: var(--dcts-site-user-font-style, inherit) !important;
  line-height: var(--dcts-site-user-line-height, inherit) !important;
}`);
    return css.join('\n');
  }

  // 8. Applying the theme
  const untouched = () => same(draft, normalize(DEFAULTS));
  // With theme 2 on and no theme of your own in use, it paints with its own palette.
  const LAYOUT2_BASE = normalize({ bg: '#090d12', text: '#e6f0f2', accent: '#5eead4', link: '#99f6e4', radius: 20 });
  const themeInUse = () => enabled && !isDefault() && !untouched();
  const usingBase = () => layout2On && !comparing && !themeInUse();
  const look = () => (usingBase() ? LAYOUT2_BASE : draft);
  const active = () => usingBase() || (!comparing && themeInUse());
  function ensureStyleTag() {
    let tag = document.getElementById(STYLE_ID);
    if (!tag) { tag = document.createElement('style'); tag.id = STYLE_ID; document.documentElement.appendChild(tag); }
    return tag;
  }
  let lastCSS = null;
  let lastActive = active();
  function applyTheme() {
    const nowActive = active(), useDeep = deepWanted();
    if (nowActive && !lastActive) deep.userStylesScanned = false;
    lastActive = nowActive;
    if (!useDeep) deep.scanned = false;
    const globalCSS = christmasVisible ? '' : `html body ${CHRISTMAS_SELECTORS.join(', html body ')} { display: none !important; }`;
    // layout goes first so a theme's area settings and custom CSS can override it
    const layoutCSS = comparing ? '' : layout2On ? LAYOUT2_CSS : layoutOn ? LAYOUT_CSS : '';
    const css = [layoutCSS, nowActive ? buildCSS(look()) : '', globalCSS].filter(Boolean).join('\n');
    const tag = ensureStyleTag();
    if (css !== lastCSS || tag.textContent !== css) { tag.textContent = css; lastCSS = css; }
    if (!dragging) { syncEditorFrames(); syncIRCFrames(); }
    if ((useDeep && !deep.scanned) || (nowActive && !deep.userStylesScanned)) scheduleScan(true);
  }
  let dragging = false, applyCost = 0;
  let editDragging = false; // true while an element is being dragged in the page editor
  let applyQueued = false, applyFrame = 0, lastThemeApply = -Infinity;
  function applyThemeSoon(force = false) {
    if (force) {
      if (applyQueued) cancelAnimationFrame(applyFrame);
      applyQueued = false;
      lastThemeApply = performance.now();
      applyTheme();
      return;
    }
    if (applyQueued) return;
    applyQueued = true;
    const paint = (time) => {
      if (time - lastThemeApply < Math.max(dragging ? 120 : 33, applyCost * 3)) { applyFrame = requestAnimationFrame(paint); return; }
      applyQueued = false;
      const t0 = performance.now();
      applyTheme();
      if (document.body) void document.body.offsetHeight; // include the restyle in the timing
      applyCost = Math.min(150, performance.now() - t0);
      lastThemeApply = performance.now();
    };
    applyFrame = requestAnimationFrame(paint);
  }


  /*
   * 7b. Auto-theming leftover parts
   * The site's own stylesheets colour many elements directly (start-page panels, shoutbox rows,
   * badges, poll bars …). Instead of guessing class names, this reads each element's real colours
   * with the theme switched off for a moment, works out what role it plays (page, panel, raised,
   * overlay, text, muted text, border) relative to the site's own page colour, and tags it with a
   * data attribute. CSS rules then point each tag at your theme colours. Saturated colours (brand
   * buttons, status badges, rank names, ratings) are left alone, as is anything over an image.
   */
  const SAT = 0.065;                                  // OKLab chroma above which a colour counts as "brand/status"
  const NT = '*, *::before, *::after { transition: none !important; }'; // stops fades while we sample / restore
  const SKIP_SUBTREE = '.poster-overlay, .dc-christmas-decor, .dc-christmas-logo-decor, .dc-ambient, .dc-logo-link, [data-slot="viewport"], #dcts-host, #dcts-profile-music';
  const KEEP_SEMANTIC_GRADIENTS = '[class*="success"], [class*="warning"], [class*="error"], [class*="danger"], [class*="info"], [class*="badge-"], [class*="-badge "], [class$="-badge"], .label, .daily-bonus-status-item, .rating-star, .progress, .progress-meter';
  const EDITOR_FRAME_SELECTOR = 'iframe[title="Visual BBCode editor"], .sceditor-container iframe, .dc-bbcode-editor iframe';
  const EDITOR_FRAME_STYLE_ID = 'dcts-editor-theme-style';
  const editorFrames = new WeakSet();
  const sandboxedEditorFrames = new WeakSet();
  const editorSourceFields = new WeakSet();
  const sandboxedEditorTouched = new WeakSet();
  const warnedEditorFrames = new WeakSet();
  const pendingSandboxedFrames = new Set();
  let sandboxedFrameSyncTimer = 0;
  const SKIP_TAGS = /^(?:script|style|noscript|svg|link|meta|template|img|video|canvas|picture|iframe|br|hr|source)$/i;
  const KEEP_TEXT = `${USERNAMES}, .media-info-label, .pv-btn-primary, .pv-btn-primary *, .torrent-action-download, .torrent-action-download *`;
  const USERNAME_STYLE_PROPS = [
    ['color', '--dcts-site-user-color'], ['fontFamily', '--dcts-site-user-font-family'],
    ['fontSize', '--dcts-site-user-font-size'], ['fontWeight', '--dcts-site-user-font-weight'],
    ['fontStyle', '--dcts-site-user-font-style'], ['lineHeight', '--dcts-site-user-line-height']
  ];
  const deep = { L0: 0.15, scanned: false, userStylesScanned: false, timer: 0, lastRun: 0, full: false, pending: new Set(), stats: { elements: 0, bg: 0, fg: 0, bd: 0 } };
  const deepWanted = () => (usingBase() || themeInUse()) && !look().siteColors && !!look().deepTheme;

  function parseCSSColor(str) {
    const s = String(str || '').trim().toLowerCase();
    if (!s) return null;
    if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    const parts = (inner) => inner.split(/[\s,/]+/).filter(Boolean);
    const val = (t, pct) => (t === undefined ? NaN : t.endsWith('%') ? parseFloat(t) / 100 * pct : parseFloat(t));
    const done = (r, g, b, a) => ([r, g, b, a].every(Number.isFinite) ? { r, g, b, a } : null);
    let m = /^rgba?\((.+)\)$/.exec(s);
    if (m) { const t = parts(m[1]); return done(val(t[0], 255), val(t[1], 255), val(t[2], 255), t.length > 3 ? val(t[3], 1) : 1); }
    m = /^color\(\s*(?:srgb|display-p3)\s+(.+)\)$/.exec(s);
    if (m) { const t = parts(m[1]); return done(val(t[0], 1) * 255, val(t[1], 1) * 255, val(t[2], 1) * 255, t.length > 3 ? val(t[3], 1) : 1); }
    m = /^oklab\((.+)\)$/.exec(s);
    if (m) {
      const t = parts(m[1]), L = val(t[0], 1), a = val(t[1], 0.4), b = val(t[2], 0.4);
      if (![L, a, b].every(Number.isFinite)) return null;
      const [r, g, bl] = fromOklab([L, a, b]);
      return done(r, g, bl, t.length > 3 ? val(t[3], 1) : 1);
    }
    m = /^oklch\((.+)\)$/.exec(s);
    if (m) {
      const t = parts(m[1]), L = val(t[0], 1), C = val(t[1], 0.4), H = parseFloat(t[2]) * Math.PI / 180;
      if (![L, C, H].every(Number.isFinite)) return null;
      const [r, g, bl] = fromOklab([L, C * Math.cos(H), C * Math.sin(H)]);
      return done(r, g, bl, t.length > 3 ? val(t[3], 1) : 1);
    }
    return null;
  }
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const labOf = (c) => toOklab([clamp(c.r, 0, 255), clamp(c.g, 0, 255), clamp(c.b, 0, 255)]);
  const chromaOf = (c) => { const l = labOf(c); return Math.hypot(l[1], l[2]); };
  const hexOfC = (c) => toHex([c.r, c.g, c.b]);
  function neutralGradientColor(image, backdrop) {
    const matches = image.match(/(?:rgba?|oklab|oklch|color)\([^)]*\)/g) || [];
    const colors = matches.map(parseCSSColor);
    if (!colors.length || colors.some((c) => !c)) return null;
    const visible = colors.filter((c) => c.a > 0.02).map((c) => over(c, backdrop));
    if (!visible.length || visible.some((c) => chromaOf(c) > SAT)) return null;
    return {
      r: visible.reduce((n, c) => n + c.r, 0) / visible.length,
      g: visible.reduce((n, c) => n + c.g, 0) / visible.length,
      b: visible.reduce((n, c) => n + c.b, 0) / visible.length,
      a: 1
    };
  }

  function bucketFor(L) {
    const d = L - deep.L0;
    if (deep.L0 < 0.5 && d < -0.025) return 'sunk';   // inset areas darker than the page (inputs, wells)
    const a = Math.abs(d);
    return a < 0.025 ? 'page' : a < 0.075 ? 's1' : a < 0.15 ? 's2' : 's3';
  }
  // The colour behind `el` (and whether a strong brand colour sits behind it), measured from its ancestors.
  function ctxAbove(el) {
    const chain = [];
    for (let p = el; p; p = p.parentElement) {
      const c = parseCSSColor(getComputedStyle(p).backgroundColor);
      if (c && c.a > 0.02) { chain.push(c); if (c.a >= 0.99) break; }
    }
    let eff = { r: 255, g: 255, b: 255, a: 1 }, sat = false;
    for (let i = chain.length - 1; i >= 0; i--) {
      eff = over(chain[i], eff);
      if (chain[i].a >= 0.99) sat = chromaOf(chain[i]) > SAT; else if (chain[i].a >= 0.5 && chromaOf(chain[i]) > SAT) sat = true;
    }
    return { c: eff, sat };
  }
  function hasText(el) {
    for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    return /^(?:input|textarea|select)$/i.test(el.tagName);
  }
  function cacheUsernameStyle(el, style) {
    if (!el.matches(USERNAMES)) return;
    for (const [property, variable] of USERNAME_STYLE_PROPS) {
      const value = style[property];
      if (value && el.style.getPropertyValue(variable) !== value) el.style.setProperty(variable, value);
    }
  }
  function captureUsernameStyles(el) {
    if (SKIP_TAGS.test(el.tagName) || el.matches(SKIP_SUBTREE)) return;
    cacheUsernameStyle(el, getComputedStyle(el));
    for (let child = el.firstElementChild; child; child = child.nextElementSibling) captureUsernameStyles(child);
  }
  function visit(el, ctx, out) {
    if (SKIP_TAGS.test(el.tagName) || el.matches(SKIP_SUBTREE)) return;
    out.elements++;
    const cs = getComputedStyle(el);
    cacheUsernameStyle(el, cs);
    const img = cs.backgroundImage || 'none';
    const hasUrl = img.indexOf('url(') !== -1;
    const hasGradient = img.indexOf('gradient(') !== -1;
    const masked = (cs.maskImage && cs.maskImage !== 'none') || (cs.webkitMaskImage && cs.webkitMaskImage !== 'none'); // icon glyphs paint with currentColor
    const own = parseCSSColor(cs.backgroundColor);
    let bg = null, next = ctx;

    if (!masked && !hasUrl) {
      const base = own && own.a > 0.02 ? over(own, ctx.c) : ctx.c;
      const gradient = hasGradient && !el.matches(KEEP_SEMANTIC_GRADIENTS) ? neutralGradientColor(img, base) : null;
      if (gradient) {
        bg = bucketFor(labOf(gradient)[0]) + '_g';
        next = { c: gradient, sat: false };
      } else if (own && own.a > 0.02) {
        const strong = chromaOf(own) > SAT;
        const comp = over(own, ctx.c);
        if (!strong && !hasGradient) bg = bucketFor(labOf(comp)[0]);
        next = { c: comp, sat: strong && own.a >= 0.5 ? true : (own.a >= 0.95 ? false : ctx.sat) };
      }
    }

    let fg = null;
    if (!next.sat && hasText(el) && !el.matches(KEEP_TEXT)) {
      const col = parseCSSColor(cs.color);
      if (col && col.a > 0.05 && chromaOf(col) <= SAT) {
        const cr = contrast(hexOfC(over(col, next.c)), hexOfC(next.c));
        fg = cr >= 3 || cr < 1.8 ? 'text' : 'muted';
      }
    }

    let bd = false, any = false, bad = false;
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
      const style = cs['border' + side + 'Style'];
      if (parseFloat(cs['border' + side + 'Width']) > 0 && style !== 'none' && style !== 'hidden') {
        const c = parseCSSColor(cs['border' + side + 'Color']);
        if (!c || c.a < 0.05 || chromaOf(c) > SAT) { bad = true; break; }   // transparent sides = border-trick shapes
        any = true;
      }
    }
    bd = any && !bad;

    if (bg || fg || bd || el.hasAttribute('data-dcts-bg') || el.hasAttribute('data-dcts-fg') || el.hasAttribute('data-dcts-bd')) out.writes.push([el, bg, fg, bd]);
    for (let k = el.firstElementChild; k; k = k.nextElementSibling) visit(k, next, out);
  }

  const setAttr = (el, k, v) => { if (v == null) { if (el.hasAttribute(k)) el.removeAttribute(k); } else if (el.getAttribute(k) !== v) el.setAttribute(k, v); };
  const stripNT = (t) => (t.endsWith(NT) ? t.slice(0, -NT.length) : t);

  function runScan() {
    deep.timer = 0;
    if (!document.body) { deep.scanned = false; return; }
    const useDeep = deepWanted();
    if (!useDeep && !active() && deep.userStylesScanned) { deep.scanned = false; return; }
    const full = useDeep ? deep.full || !deep.pending.size : !deep.userStylesScanned || deep.full || !deep.pending.size;
    const roots = full ? [...document.body.children] : [...deep.pending].filter((n) => n.isConnected);
    deep.pending.clear(); deep.full = false; deep.lastRun = Date.now();
    const tag = ensureStyleTag();
    const saved = stripNT(tag.textContent);
    const out = { elements: 0, writes: [] };
    tag.textContent = NT;                              // the original site, with fades off
    try {
      if (useDeep && full) deep.L0 = labOf(ctxAbove(document.body).c)[0];
      for (const root of roots) {
        if (useDeep) visit(root, ctxAbove(root.parentElement || document.body), out);
        else captureUsernameStyles(root);
      }
    } catch (e) {
      console.warn('[dc.theme] auto-theming skipped:', e);
    } finally {
      tag.textContent = saved + NT;                    // back to the theme in the same frame: nothing is painted in between
    }
    if (useDeep) {
      for (const [el, bg, fg, bd] of out.writes) { setAttr(el, 'data-dcts-bg', bg); setAttr(el, 'data-dcts-fg', fg); setAttr(el, 'data-dcts-bd', bd ? '' : null); }
      if (full) deep.stats = { elements: out.elements, bg: out.writes.filter((w) => w[1]).length, fg: out.writes.filter((w) => w[2]).length, bd: out.writes.filter((w) => w[3]).length };
    }
    deep.scanned = useDeep;
    if (full) deep.userStylesScanned = true;
    requestAnimationFrame(() => requestAnimationFrame(() => { const t = ensureStyleTag(); t.textContent = stripNT(t.textContent); }));
  }
  function scheduleScan(full) {
    if (full) deep.full = true;
    if (deep.timer) return;
    deep.timer = setTimeout(runScan, Math.max(full ? 60 : 40, deep.lastRun + 160 - Date.now()));
  }
  function startDeepObservers() {
    if (!document.body) return;
    new MutationObserver((muts) => {
      if (!document.getElementById(NAV_ENTRY_ID)) ensureNavButton();
      const editorFrameAdded = muts.some((m) => m.type === 'childList' && [...m.addedNodes].some((n) =>
        n.nodeType === 1 && (n.matches(EDITOR_FRAME_SELECTOR) || n.querySelector(EDITOR_FRAME_SELECTOR))));
      if (editorFrameAdded) syncEditorFrames();
      scheduleProfileMusicSync();
      if (editDragging) return; // the drag preview rewrites inline styles: don't re-scan the page for that
      if (!deepWanted() && !active()) return;
      for (const m of muts) {
        if (m.type === 'attributes') { if (m.target.nodeType === 1 && m.target.id !== STYLE_ID) deep.pending.add(m.target); continue; }
        for (const n of m.addedNodes) if (n.nodeType === 1 && n.id !== STYLE_ID && n.id !== 'dcts-host') deep.pending.add(n);
      }
      for (const node of [...deep.pending]) {
        for (let parent = node.parentElement; parent; parent = parent.parentElement) {
          if (deep.pending.has(parent)) { deep.pending.delete(node); break; }
          if (parent === document.body) break;
        }
      }
      if (deep.pending.size || deep.full) scheduleScan(false);
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    // the site's own light / dark switch changes every colour: start again from scratch
    new MutationObserver(() => scheduleScan(true)).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-ui-mode'] });
  }

  function deepCSS() {
    const w = 'html:not(#dcts-s) body', r = [];
    const fill = { page: 'var(--dcts-page-fill)', s1: 'var(--dcts-surface)', s2: 'var(--dcts-surface2)', s3: 'var(--dcts-surface3)', sunk: 'var(--dcts-sunk)' };
    for (const [k, v] of Object.entries(fill)) r.push(`${w} [data-dcts-bg="${k}"], ${w} [data-dcts-bg="${k}_g"] { background-color: ${v} !important; }`);
    r.push(`${w} [data-dcts-bg$="_g"] { background-image: none !important; }`);
    r.push(`${w} [data-dcts-fg="text"]:not(.alert-info):not(.pv-alert-info) { color: var(--dcts-text) !important; }`,
      `${w} [data-dcts-fg="muted"] { color: var(--dcts-muted) !important; }`,
      `${w} [data-dcts-bd] { border-color: var(--dcts-border) !important; }`,
      // the site's own hover colours are overridden above, so give tagged controls a simple hover of their own
      `${w} [data-dcts-bg]:is(a, button, [role="button"], summary):hover { filter: brightness(1.14); }`);
    return r.join('\n');
  }

  function editorFrameCSS() {
    const draft = look();
    const c = palette(draft);
    const font = draft.fontFamily && draft.fontFamily !== 'inherit' ? `font-family: ${draft.fontFamily} !important;` : '';
    const size = draft.fontSize > 0 ? `font-size: ${Number(draft.fontSize)}px !important;` : '';
    return `:root { color-scheme: ${isDark(draft) ? 'dark' : 'light'} !important; }
html, body { background-color: ${c.surface} !important; color: ${draft.text} !important; }
body { --dc-editor-inset: ${c.surface2} !important; --dc-editor-border: ${c.border} !important; --dc-editor-link: ${draft.link} !important; ${font} ${size} }
a { color: ${draft.link} !important; }`;
  }

  function replaceSandboxedEditorStyle(srcdoc, css) {
    const tag = css ? `<style id="${EDITOR_FRAME_STYLE_ID}">${css}</style>` : '';
    const stylePattern = /<style\b(?=[^>]*\bid\s*=\s*(?:"dcts-editor-theme-style"|'dcts-editor-theme-style'|dcts-editor-theme-style(?=\s|>)))[^>]*>[\s\S]*?<\/style\s*>/i;
    if (stylePattern.test(srcdoc)) return srcdoc.replace(stylePattern, tag);
    if (!tag) return srcdoc;
    const body = /<body\b/i.exec(srcdoc);
    if (body) return srcdoc.slice(0, body.index) + tag + srcdoc.slice(body.index);
    const head = /<\/head\s*>/i.exec(srcdoc);
    if (head) return srcdoc.slice(0, head.index) + tag + srcdoc.slice(head.index);
    const html = /<html\b[^>]*>/i.exec(srcdoc);
    return html ? srcdoc.slice(0, html.index + html[0].length) + tag + srcdoc.slice(html.index + html[0].length) : tag + srcdoc;
  }

  function queueSandboxedEditorSync(frame) {
    pendingSandboxedFrames.add(frame);
    clearTimeout(sandboxedFrameSyncTimer);
    sandboxedFrameSyncTimer = setTimeout(() => {
      sandboxedFrameSyncTimer = 0;
      const frames = [...pendingSandboxedFrames];
      pendingSandboxedFrames.clear();
      frames.forEach((current) => {
        if (!current.isConnected || sandboxedEditorTouched.has(current) || document.activeElement === current) return;
        const source = current.parentElement && current.parentElement.querySelector('textarea');
        if (source && source.value) return;
        const srcdoc = current.getAttribute('srcdoc');
        if (srcdoc == null) return;
        const next = replaceSandboxedEditorStyle(srcdoc, active() && !look().siteColors ? editorFrameCSS() : '');
        if (next !== srcdoc) current.setAttribute('srcdoc', next);
      });
    }, 250);
  }

  // IRC chat: a sandboxed srcdoc frame, so the theme has to be written into its HTML.
  const IRC_FRAME_SELECTOR = 'iframe[title="digitalcore IRC" i]';
  const IRC_FRAME_STYLE_ID = 'dcts-irc-theme-style';
  const ircFrames = new WeakSet();

  function ircFrameCSS() {
    const draft = look();
    const c = palette(draft);
    const font = draft.fontFamily && draft.fontFamily !== 'inherit' ? `font-family: ${draft.fontFamily} !important;` : '';
    const size = draft.fontSize > 0 ? `font-size: ${Number(draft.fontSize)}px !important;` : '';
    const raised = mix(c.surface2, draft.text, 0.1);
    const vars = Object.entries({
      '--bg': draft.bg, '--sidebar': c.surface, '--panel': c.surface, '--text': draft.text,
      '--muted': c.muted, '--faint': mix(c.muted, draft.bg, 0.18), '--line': c.border,
      '--hover': c.surface2, '--accent': draft.accent,
      // DigitalCore's skin paints headings, panels and buttons from these
      '--dc-bg': draft.bg, '--dc-surface-0': c.surface, '--dc-surface-2': c.surface2, '--dc-surface-3': raised,
      '--dc-border': c.border, '--dc-border-strong': mix(c.border, draft.text, 0.2),
      '--dc-text': draft.text, '--dc-text-soft': mix(draft.text, draft.bg, 0.2), '--dc-muted': c.muted,
      '--dc-link': draft.link, '--dc-link-hover': mix(draft.link, draft.text, 0.2),
      '--dc-btn-top': c.surface2, '--dc-btn-bottom': c.surface2, '--dc-btn-border': c.border,
      '--dc-btn-text': draft.text, '--dc-btn-hover-top': raised, '--dc-btn-hover-bottom': raised,
      '--dc-panel-top': c.surface, '--dc-panel-bottom': c.surface,
      '--dc-panel-head-top': c.surface2, '--dc-panel-head-bottom': c.surface2
    }).map(([k, v]) => `${k}: ${v} !important;`).join(' ');
    return `:root { color-scheme: ${isDark(draft) ? 'dark' : 'light'} !important; ${font} ${size} }
html, body { background: ${draft.bg} !important; color: ${draft.text} !important; }
html body .chat-app, html body .site-chat[data-site] { ${vars} background: ${draft.bg} !important; color: ${draft.text} !important; }`;
  }

  function replaceSandboxedIRCStyle(srcdoc, css) {
    // Appended at the very end, so it can't land inside the chat's own scripts.
    const clean = srcdoc.replace(/<style id="dcts-irc-theme-style">[\s\S]*?<\/style>/g, '');
    return css ? `${clean}<style id="${IRC_FRAME_STYLE_ID}">${css}</style>` : clean;
  }

  function syncIRCFrames() {
    for (const frame of document.querySelectorAll(IRC_FRAME_SELECTOR)) {
      if (!ircFrames.has(frame)) {
        frame.addEventListener('load', syncIRCFrames);
        ircFrames.add(frame);
      }
      const srcdoc = frame.getAttribute('srcdoc');
      if (srcdoc == null) continue;
      const next = replaceSandboxedIRCStyle(srcdoc, active() && !look().siteColors ? ircFrameCSS() : '');
      if (next !== srcdoc) frame.setAttribute('srcdoc', next); // only when it changes: this reloads the chat
    }
  }

  let ircTimer = 0;
  function startIRCObserver() {
    new MutationObserver(() => {
      clearTimeout(ircTimer);
      ircTimer = setTimeout(syncIRCFrames, 150);
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['srcdoc'] });
  }

  function syncEditorFrames() {
    for (const frame of document.querySelectorAll(EDITOR_FRAME_SELECTOR)) {
      if (!editorFrames.has(frame)) {
        frame.addEventListener('load', syncEditorFrames);
        editorFrames.add(frame);
      }
      if (frame.hasAttribute('sandbox') && frame.hasAttribute('srcdoc')) {
        if (!sandboxedEditorFrames.has(frame)) {
          sandboxedEditorFrames.add(frame);
          frame.addEventListener('focus', () => sandboxedEditorTouched.add(frame), true);
          const source = frame.parentElement && frame.parentElement.querySelector('textarea');
          if (source && !editorSourceFields.has(source)) {
            editorSourceFields.add(source);
            source.addEventListener('input', () => {
              if (source.value) sandboxedEditorTouched.add(frame);
              else { sandboxedEditorTouched.delete(frame); queueSandboxedEditorSync(frame); }
            });
          }
        }
        queueSandboxedEditorSync(frame);
        continue;
      }
      let doc;
      try {
        doc = frame.contentDocument || frame.contentWindow.document;
      } catch (error) {
        if (!warnedEditorFrames.has(frame)) {
          console.warn('[dc.theme] Unable to theme the embedded forum editor:', error);
          warnedEditorFrames.add(frame);
        }
        continue;
      }
      if (!doc) continue;
      const style = doc.getElementById(EDITOR_FRAME_STYLE_ID);
      if (!active() || look().siteColors) {
        if (style) style.remove();
        continue;
      }
      const root = doc.head || doc.documentElement;
      if (!root) continue;
      const themeStyle = style || doc.createElement('style');
      themeStyle.id = EDITOR_FRAME_STYLE_ID;
      themeStyle.textContent = editorFrameCSS();
      if (!style) root.appendChild(themeStyle);
    }
  }

  let profileMusicHost = null, profileMusicContext = null, profileMusicTimer = 0, profileMusicRun = 0;
  let profileMusicSyncTimer = 0, profileMusicGestureHandler = null;
  function isOwnerProfile() {
    const parts = location.pathname.split('/').filter(Boolean);
    const offset = /^[a-z]:$/i.test(parts[0] || '') ? 1 : 0;
    return parts.length >= offset + 3 && parts[offset].toLowerCase() === 'user'
      && parts[parts.length - 1].toLowerCase() === OWNER_USERNAME;
  }
  function setProfileMusicUI(playing) {
    if (!profileMusicHost || !profileMusicHost.shadowRoot) return;
    const root = profileMusicHost.shadowRoot;
    const play = root.querySelector('.play');
    const stop = root.querySelector('.stop');
    const thanks = root.querySelector('.thanks');
    play.disabled = playing;
    stop.disabled = !playing;
    thanks.hidden = !playing;
  }
  function closeProfileAudioContext(ctx) {
    if (!ctx || ctx.state === 'closed') return;
    try {
      const closing = ctx.close();
      if (closing && typeof closing.catch === 'function') {
        closing.catch((error) => console.warn('[dc.theme] Could not close profile music audio:', error));
      }
    } catch (error) {
      console.warn('[dc.theme] Could not close profile music audio:', error);
    }
  }
  function stopProfileMusic(updateUI = true) {
    profileMusicRun++;
    clearTimeout(profileMusicTimer);
    profileMusicTimer = 0;
    const ctx = profileMusicContext;
    profileMusicContext = null;
    closeProfileAudioContext(ctx);
    if (updateUI) setProfileMusicUI(false);
  }
  function removeProfileMusicWidget() {
    stopProfileMusic(false);
    if (profileMusicHost) {
      profileMusicHost.remove();
      profileMusicHost = null;
    }
  }
  async function startProfileMusic() {
    if (!isOwnerProfile() || profileMusicContext) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      console.warn('[dc.theme] Web Audio is not supported in this browser.');
      return;
    }

    const run = ++profileMusicRun;
    let ctx;
    try {
      ctx = new AudioCtx();
      profileMusicContext = ctx;
      if (ctx.state === 'suspended') await ctx.resume();
      if (run !== profileMusicRun || ctx !== profileMusicContext) {
        closeProfileAudioContext(ctx);
        return;
      }

      const n = {
        D2: 73.42, F2: 87.31, G2: 98.00, A2: 110.00, Bb2: 116.54, C3: 130.81, D3: 146.83,
        A3: 220.00, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00,
        A4: 440.00, Bb4: 466.16, C5: 523.25, D5: 587.33
      };
      const u = 0.145;
      const introPickup = [[n.A3, 1], [n.C4, 1]];
      const loopMelody = [
        [n.D4, 2], [n.D4, 2], [n.D4, 1], [n.E4, 1],
        [n.F4, 2], [n.F4, 2], [n.F4, 1], [n.G4, 1],
        [n.E4, 2], [n.E4, 2], [n.D4, 1], [n.C4, 1],
        [n.D4, 3], [0, 1], [n.A3, 1], [n.C4, 1],

        [n.D4, 2], [n.D4, 2], [n.D4, 1], [n.F4, 1],
        [n.G4, 2], [n.G4, 2], [n.G4, 1], [n.A4, 1],
        [n.Bb4, 2], [n.Bb4, 2], [n.A4, 1], [n.G4, 1],
        [n.A4, 1], [n.D4, 3], [n.D4, 1], [n.E4, 1],

        [n.F4, 2], [n.F4, 2], [n.G4, 1], [n.A4, 1],
        [n.D4, 3], [0, 1], [n.D4, 1], [n.F4, 1],
        [n.E4, 2], [n.E4, 2], [n.F4, 1], [n.D4, 1],
        [n.E4, 3], [0, 1], [n.A3, 1], [n.C4, 1],

        [n.D4, 2], [n.D4, 2], [n.D4, 1], [n.E4, 1],
        [n.F4, 2], [n.F4, 2], [n.F4, 1], [n.G4, 1],
        [n.E4, 2], [n.E4, 2], [n.D4, 1], [n.C4, 1],
        [n.D4, 3], [0, 1], [n.A3, 1], [n.C4, 1]
      ];
      const introBass = [[n.D3, 2]];
      const loopBass = [
        [n.D3, 3], [n.D3, 3], [n.Bb2, 3], [n.Bb2, 3],
        [n.C3, 3], [n.C3, 3], [n.D3, 3], [n.D3, 3],
        [n.D3, 3], [n.D3, 3], [n.G2, 3], [n.G2, 3],
        [n.Bb2, 3], [n.Bb2, 3], [n.A2, 3], [n.D3, 3],
        [n.F2, 3], [n.F2, 3], [n.D3, 3], [n.D3, 3],
        [n.A2, 3], [n.A2, 3], [n.A2, 3], [n.A2, 3],
        [n.D3, 3], [n.D3, 3], [n.Bb2, 3], [n.Bb2, 3],
        [n.C3, 3], [n.C3, 3], [n.D3, 3], [n.D3, 3]
      ];

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, ctx.currentTime);
      filter.connect(ctx.destination);
      const playNote = (freq, start, dur, type, peakGain) => {
        if (!freq) return;
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(peakGain, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.92);
        oscillator.connect(gain).connect(filter);
        oscillator.start(start);
        oscillator.stop(start + dur);
      };
      const scheduleSection = (melody, bass, start) => {
        let melodyTime = start;
        melody.forEach(([freq, units]) => {
          const duration = units * u;
          playNote(freq, melodyTime, duration, 'sawtooth', 0.08);
          melodyTime += duration;
        });
        let bassTime = start;
        bass.forEach(([freq, units]) => {
          const duration = units * u;
          playNote(freq, bassTime, duration, 'triangle', 0.11);
          bassTime += duration;
        });
        return Math.max(melodyTime, bassTime) - start;
      };
      const start = ctx.currentTime + 0.05;
      let next = start + scheduleSection(introPickup, introBass, start);
      const schedule = () => {
        if (run !== profileMusicRun || ctx !== profileMusicContext) return;
        if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
        while (next < ctx.currentTime + 3) next += scheduleSection(loopMelody, loopBass, next);
      };
      schedule();
      profileMusicTimer = setInterval(schedule, 500);
      showProfileMusicControls();
      setProfileMusicUI(true);
    } catch (error) {
      const isCurrentRun = run === profileMusicRun && ctx === profileMusicContext;
      console.error('[dc.theme] Could not start profile music:', error);
      if (isCurrentRun) {
        profileMusicContext = null;
        profileMusicRun++;
        clearTimeout(profileMusicTimer);
        profileMusicTimer = 0;
        setProfileMusicUI(false);
      }
      closeProfileAudioContext(ctx);
    }
  }
  function syncProfileMusicWidget() {
    if (!isOwnerProfile()) {
      removeProfileMusicWidget();
      return;
    }
    if (profileMusicHost && profileMusicHost.isConnected) return;
    if (profileMusicHost) {
      stopProfileMusic(false);
      profileMusicHost = null;
    }
    showProfileMusicControls();
  }

  function showProfileMusicControls() {
    if (profileMusicHost && profileMusicHost.isConnected) return;
    profileMusicHost = document.createElement('div');
    profileMusicHost.id = 'dcts-profile-music';
    const root = profileMusicHost.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; position: fixed; right: 16px; bottom: 16px; z-index: 2147483645; }
      .player { padding: 7px; border: 1px solid var(--dcts-border, #555); border-radius: 9px;
        background: var(--dcts-surface, #20222a); box-shadow: 0 3px 14px #0008; }
      .thanks { display: block; margin: 0 2px 7px; color: var(--dcts-text, #eee); font: 12px/1.35 system-ui, sans-serif; }
      .thanks[hidden] { display: none; }
      .controls { display: flex; gap: 6px; }
      button { min-width: 56px; padding: 5px 9px; border: 0; border-radius: 6px; background: var(--dcts-surface2, #30333c);
        color: var(--dcts-text, #eee); font: inherit; cursor: pointer; }
      button:disabled { opacity: .45; cursor: not-allowed; }
    `;
    const player = document.createElement('div');
    player.className = 'player';
    const thanks = document.createElement('span');
    thanks.className = 'thanks';
    thanks.textContent = 'thank you for using dc.theme!!! <3';
    thanks.hidden = true;
    const controls = document.createElement('div');
    controls.className = 'controls';
    const play = document.createElement('button');
    play.className = 'play';
    play.type = 'button';
    play.textContent = 'Play';
    play.setAttribute('aria-label', 'Play');
    const stop = document.createElement('button');
    stop.className = 'stop';
    stop.type = 'button';
    stop.textContent = 'Stop';
    stop.disabled = true;
    stop.setAttribute('aria-label', 'Stop');
    play.addEventListener('click', startProfileMusic);
    stop.addEventListener('click', () => stopProfileMusic());
    controls.append(play, stop);
    player.append(thanks, controls);
    root.append(style, player);
    document.body.append(profileMusicHost);
  }
  function scheduleProfileMusicSync() {
    if (profileMusicSyncTimer) return;
    profileMusicSyncTimer = setTimeout(() => {
      profileMusicSyncTimer = 0;
      syncProfileMusicWidget();
    }, 80);
  }

  // hint: ↑↑↓↓←→←→
  let doomHost = null, doomContext = null, doomTimer = 0, doomRun = 0;
  let doomInvaderHost = null, doomInvaderFrame = 0;
  const doomKonami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight'];
  let doomKonamiIndex = 0;

  function isProfilePage() {
    const parts = location.pathname.split('/').filter(Boolean);
    const offset = /^[a-z]:$/i.test(parts[0] || '') ? 1 : 0;
    return (parts[offset] || '').toLowerCase() === 'user';
  }

  function stopDoomMusic(updateUI = true) {
    doomRun++;
    clearInterval(doomTimer);
    doomTimer = 0;
    const ctx = doomContext;
    doomContext = null;
    if (ctx) {
      try {
        const closing = ctx.close();
        if (closing && typeof closing.catch === 'function') closing.catch(() => {});
      } catch (_) {}
    }
    if (updateUI && doomHost && doomHost.shadowRoot) {
      const root = doomHost.shadowRoot;
      root.querySelector('.doom-play').disabled = false;
      root.querySelector('.doom-stop').disabled = true;
    }
  }

  async function startDoomMusic() {
    if (isProfilePage() || doomContext) return;
    try {
      const ctx = new AudioContext();
      doomContext = ctx;
      const run = ++doomRun;
      await ctx.resume();
      if (run !== doomRun || ctx !== doomContext) return;

      const BPM = 220, LOOP = true, FIFTH = 0.45, beat = 60 / BPM;
      const bars = "40,40,52,40,40,50,40,40;48,40,40,46,40,40,47,48;48,40,40,40+46;66,64,63,66,69,67,66,63,66,67,69,71,69,67,66,63;71,67,64,67,71,67,71,76,71,67,71,67,71,76,79,83;45,45,57,45,45,55,45,45;53,45,45,51,45,45,52,53;53,45,45,45+51;64,62,60,64,60,57,60,64,69,64,60,64,60,64,60,57;49,49,61,49,49,59,49,49;57,49,49,55,49,49,56,57;47,47,59,47,47,57,47,47;55,46,45,45+53;64,67,59,55,64,59,67,64,67,64,59,55,64,67,71,76;63,60,59,54,66,63,59,57,69,66,63,59,71,69,66,63;40,40,55,40,40,54,40,40;52,40,40,50,40,40,50,52;52,40,40,40+50;76,71,67,64,71,76,71,67,64,67,71,67,76,71,67,64;45,45,60,45,45,59,45,45;57,45,45,55,45,45,55,57;57,45,45,45+55;49,49,68,49,49,66,49,49;64,49,49,61,49,49,61,64;47,47,66,47,47,64,47,47;63,46,45,45+59;69,66,63,59,57,54,51,47,71,69,66,63,59,57,54,51"
        .split(';').map(b => b.split(',').map((x, i, n) => n.length == 16 ? [i / 4, .25, [+x]] : [i / 2, x.includes('+') ? 2.5 : .5, x.split('+').map(Number)]));
      const order = [0,1,0,2,0,1,0,2,0,1,0,2,0,1,0,3,0,1,0,2,0,1,0,4,5,6,5,7,5,6,5,8,0,1,0,2,0,1,0,2,9,10,11,12,0,1,0,13,0,1,0,2,0,1,0,14,15,16,15,17,15,16,15,18,19,20,19,21,19,20,19,8,15,16,15,17,15,16,15,17,22,23,24,25,15,16,15,26];
      const comp = ctx.createDynamicsCompressor(), master = ctx.createGain();
      master.gain.value = .35; comp.connect(master).connect(ctx.destination);
      const amp = (gain, k, lp, mid) => {
        const f = (type, hz, g = 0) => {
          const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.gain.value = g; return n;
        };
        const hp = f('highpass', 70), pre = ctx.createGain(), sh = ctx.createWaveShaper(), m = f('peaking', 900, mid), cab = f('lowpass', lp);
        pre.gain.value = gain;
        sh.curve = Float32Array.from({ length: 2048 }, (_, i) => Math.tanh((i / 1024 - 1) * k)); sh.oversample = '4x';
        hp.connect(pre).connect(sh).connect(m).connect(cab).connect(comp);
        return hp;
      };
      const heavy = amp(9, 2.2, 3600, 3), light = amp(2.5, 1.3, 2200, 0);
      const pluck = (notes, t, len) => {
        const dur = len * beat, short = len <= .5, g = ctx.createGain();
        const [end, at] = short ? (notes[0] < 52 ? [.0008, .8] : [.02, .97]) : [.25, .97];
        g.gain.setValueAtTime(.0001, t);
        g.gain.linearRampToValueAtTime(1, t + .003);
        g.gain.exponentialRampToValueAtTime(end, t + dur * at);
        g.gain.linearRampToValueAtTime(.0001, t + dur);
        g.connect(short ? heavy : light);
        notes.flatMap(n => short && FIFTH ? [[n, 1], [n + 7, FIFTH]] : [[n, 1]]).forEach(([n, a]) => {
          const vg = ctx.createGain(); vg.gain.value = a * .5; vg.connect(g);
          [-6, 6].forEach(c => {
            const o = ctx.createOscillator();
            o.type = 'sawtooth'; o.frequency.value = 440 * 2 ** ((n - 69) / 12); o.detune.value = c;
            if (!short) {
              const l = ctx.createOscillator(), lg = ctx.createGain();
              l.frequency.value = 5.5; lg.gain.value = 14; l.connect(lg).connect(o.detune); l.start(t + .15); l.stop(t + dur + .05);
            }
            o.connect(vg); o.start(t); o.stop(t + dur + .05);
          });
        });
      };
      let bar = 0, next = ctx.currentTime + .15;
      const schedule = () => {
        while (next < ctx.currentTime + 2) {
          if (!LOOP && bar >= order.length) { clearInterval(doomTimer); return; }
          bars[order[bar++ % order.length]].forEach(([s, l, n]) => pluck(n, next + s * beat, l));
          next += 4 * beat;
        }
      };
      schedule();
      doomTimer = setInterval(schedule, 200);
      if (doomHost && doomHost.shadowRoot) {
        const root = doomHost.shadowRoot;
        root.querySelector('.doom-play').disabled = true;
        root.querySelector('.doom-stop').disabled = false;
      }
    } catch (error) {
      console.warn('[dc.theme] Could not start the Konami easter egg:', error);
      stopDoomMusic();
    }
  }

  function showDoomBox() {
    if (isProfilePage() || (doomHost && doomHost.isConnected)) return;
    doomHost = document.createElement('div');
    doomHost.id = 'dcts-konami';
    const root = doomHost.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; position: fixed; right: 16px; bottom: 16px; z-index: 2147483645; }
      .box { min-width: 150px; padding: 9px; border: 1px solid var(--dcts-border, #555); border-radius: 8px;
        background: var(--dcts-surface, #20222a); box-shadow: 0 3px 14px #0008; color: var(--dcts-text, #eee);
        font: 12px/1.35 system-ui, sans-serif; }
      .title { display: block; margin-bottom: 7px; } .controls { display: flex; gap: 6px; }
      button { min-width: 56px; padding: 5px 9px; border: 0; border-radius: 5px;
        background: var(--dcts-surface2, #30333c); color: var(--dcts-text, #eee); cursor: pointer; }
      button:disabled { opacity: .45; cursor: not-allowed; }
    `;
    const box = document.createElement('div'); box.className = 'box';
    const title = document.createElement('span'); title.className = 'title'; title.textContent = 'Nice Try';
    const controls = document.createElement('div'); controls.className = 'controls';
    const play = document.createElement('button'); play.className = 'doom-play'; play.textContent = 'Play';
    play.addEventListener('click', startDoomMusic);
    const stop = document.createElement('button'); stop.className = 'doom-stop'; stop.textContent = 'Stop'; stop.disabled = true;
    stop.addEventListener('click', () => stopDoomMusic());
    controls.append(play, stop); box.append(title, controls); root.append(style, box); document.body.append(doomHost);
  }

  function playInvaderPop() {
    try {
      const ctx = new AudioContext();
      ctx.resume();
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(.16, now);
      gain.gain.exponentialRampToValueAtTime(.001, now + .22);
      gain.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + .18);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + .22);
      const twinkle = ctx.createOscillator();
      const twinkleGain = ctx.createGain();
      twinkle.type = 'sine';
      twinkle.frequency.setValueAtTime(880, now);
      twinkle.frequency.exponentialRampToValueAtTime(440, now + .12);
      twinkleGain.gain.setValueAtTime(.07, now);
      twinkleGain.gain.exponentialRampToValueAtTime(.001, now + .12);
      twinkle.connect(twinkleGain).connect(ctx.destination);
      twinkle.start(now);
      twinkle.stop(now + .13);
      setTimeout(() => {
        try {
          const closing = ctx.close();
          if (closing && typeof closing.catch === 'function') closing.catch(() => {});
        } catch (_) {}
      }, 350);
    } catch (_) {}
  }

  function playInvaderVictory() {
    try {
      const ctx = new AudioContext();
      ctx.resume();
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(.13, now);
      gain.gain.exponentialRampToValueAtTime(.001, now + .75);
      gain.connect(ctx.destination);
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, i) => {
        const osc = ctx.createOscillator();
        const envelope = ctx.createGain();
        const start = now + i * .13;
        osc.type = i === 3 ? 'triangle' : 'square';
        osc.frequency.value = frequency;
        envelope.gain.setValueAtTime(.001, start);
        envelope.gain.linearRampToValueAtTime(i === 3 ? .32 : .2, start + .015);
        envelope.gain.exponentialRampToValueAtTime(.001, start + .22);
        osc.connect(envelope).connect(gain);
        osc.start(start);
        osc.stop(start + .24);
      });
      setTimeout(() => {
        try {
          const closing = ctx.close();
          if (closing && typeof closing.catch === 'function') closing.catch(() => {});
        } catch (_) {}
      }, 900);
    } catch (_) {}
  }

  function stopDoomInvaders() {
    cancelAnimationFrame(doomInvaderFrame);
    doomInvaderFrame = 0;
    if (doomInvaderHost) doomInvaderHost.remove();
    doomInvaderHost = null;
  }

  function startDoomInvaders() {
    if (isProfilePage() || (doomInvaderHost && doomInvaderHost.isConnected)) return;
    doomInvaderHost = document.createElement('div');
    doomInvaderHost.id = 'dcts-konami-invaders';
    const root = doomInvaderHost.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; position: fixed; inset: 0; z-index: 2147483644; pointer-events: none; }
      .invader { position: fixed; width: 34px; height: 34px; padding: 0; border: 0; background: transparent;
        font-size: 27px; line-height: 34px; text-align: center; cursor: pointer; pointer-events: auto;
        filter: drop-shadow(0 2px 2px #0008); user-select: none; }
      .invader:active { transform: scale(.88); }
      .spark { position: fixed; font-size: 16px; pointer-events: none; color: #ffd76a;
        text-shadow: 0 0 5px #ff7657; animation: pop .48s ease-out forwards; }
      @keyframes pop { from { transform: translate(-50%, -50%) scale(.7); opacity: 1; }
        to { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.4); opacity: 0; } }
    `;
    root.appendChild(style);

    const invaders = [];
    for (let i = 0; i < 10; i++) {
      const invader = document.createElement('button');
      invader.type = 'button';
      invader.className = 'invader';
      invader.textContent = '👾';
      invader.setAttribute('aria-label', 'Blow up invader');
      const angle = Math.random() * Math.PI * 2;
      const speed = 10 + Math.random() * 8;
      invaders.push({
        el: invader,
        x: 40 + Math.random() * Math.max(40, innerWidth - 80),
        y: 40 + Math.random() * Math.max(40, innerHeight - 120),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed
      });
      root.appendChild(invader);
    }

    invaders.forEach((invader) => {
      invader.el.addEventListener('click', (event) => {
        event.stopPropagation();
        const rect = invader.el.getBoundingClientRect();
        const left = rect.left + rect.width / 2;
        const top = rect.top + rect.height / 2;
        for (let i = 0; i < 9; i++) {
          const spark = document.createElement('span');
          spark.className = 'spark';
          spark.textContent = i % 3 ? '✦' : '●';
          spark.style.left = left + 'px';
          spark.style.top = top + 'px';
          const angle = i / 9 * Math.PI * 2;
          const distance = 18 + Math.random() * 24;
          spark.style.setProperty('--dx', Math.cos(angle) * distance + 'px');
          spark.style.setProperty('--dy', Math.sin(angle) * distance + 'px');
          root.appendChild(spark);
          setTimeout(() => spark.remove(), 500);
        }
        invader.el.remove();
        playInvaderPop();
        if (!root.querySelector('.invader')) {
          playInvaderVictory();
          setTimeout(() => {
            if (!root.querySelector('.invader')) stopDoomInvaders();
          }, 550);
        }
      });
    });

    document.body.appendChild(doomInvaderHost);
    let previous = performance.now();
    const fly = (now) => {
      if (isProfilePage()) { stopDoomInvaders(); return; }
      const dt = Math.min(.032, (now - previous) / 1000);
      previous = now;
      for (const invader of invaders) {
        if (!invader.el.isConnected) continue;
        invader.x += invader.vx * dt;
        invader.y += invader.vy * dt;
        if (invader.x < 8 || invader.x > innerWidth - 42) invader.vx *= -1;
        if (invader.y < 8 || invader.y > innerHeight - 42) invader.vy *= -1;
        invader.x = Math.max(8, Math.min(innerWidth - 42, invader.x));
        invader.y = Math.max(8, Math.min(innerHeight - 42, invader.y));
        invader.el.style.left = invader.x + 'px';
        invader.el.style.top = invader.y + 'px';
      }
      doomInvaderFrame = requestAnimationFrame(fly);
    };
    doomInvaderFrame = requestAnimationFrame(fly);
  }

  function syncDoomEasterEgg() {
    if (!isProfilePage()) return;
    stopDoomMusic(false);
    stopDoomInvaders();
    if (doomHost) { doomHost.remove(); doomHost = null; }
  }

  document.addEventListener('keydown', (event) => {
    if (isProfilePage()) return;
    const target = event.target;
    if (target && ((typeof target.matches === 'function' && target.matches('input, textarea, select')) || target.isContentEditable)) return;
    if (!doomKonami.includes(event.key)) return;
    if (event.key === doomKonami[doomKonamiIndex]) {
      doomKonamiIndex++;
      if (doomKonamiIndex === doomKonami.length) {
        doomKonamiIndex = 0;
        showDoomBox();
        startDoomInvaders();
        startDoomMusic();
      }
    } else {
      doomKonamiIndex = event.key === doomKonami[0] ? 1 : 0;
    }
  });

  applyTheme(); // document-start: no flash of the original theme

  // Keep our <style> alive and last in the cascade even if the app rebuilds <head> or <html>.
  const keepLast = () => {
    const tag = document.getElementById(STYLE_ID);
    if (!tag) { applyTheme(); return; }
    const parent = tag.parentNode;
    if (parent && parent.lastElementChild !== tag) parent.appendChild(tag);
  };
  new MutationObserver(keepLast).observe(document.documentElement, { childList: true, subtree: false });
  const watchHead = () => { if (document.head) new MutationObserver(keepLast).observe(document.head, { childList: true }); };
  const boot = () => {
    watchHead(); keepLast(); ensureNavButton(); syncEditorFrames(); syncIRCFrames(); startIRCObserver(); startDeepObservers();
    document.querySelectorAll('[data-dcts-owner-rainbow]').forEach((el) => el.removeAttribute('data-dcts-owner-rainbow'));
    syncProfileMusicWidget(); syncDoomEasterEgg(); scheduleScan(true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('load', () => { keepLast(); setTimeout(() => scheduleScan(true), 400); }); // again after the app has hydrated
  window.addEventListener('popstate', () => { scheduleProfileMusicSync(); syncDoomEasterEgg(); });

  // 9. Studio UI
  const UI_CSS = `
    :host { all: initial; color-scheme: inherit; }
    * { box-sizing: border-box; }
    :focus-visible { outline: 2px solid var(--studio-accent, #8fb4ff); outline-offset: 2px; }
    [hidden] { display: none !important; }
    .card[aria-pressed="true"] { outline: 2px solid var(--studio-accent, #8fb4ff); }
    .gear { position: fixed; left: 16px; bottom: 16px; width: 40px; height: 40px; border-radius: 8px;
      background: var(--studio-surface, #23252c); color: var(--studio-text, #fff);
      border: 1px solid var(--studio-border, #50535f); font: 20px/1 system-ui, sans-serif; cursor: pointer; z-index: 2147483647; padding: 0;
      box-shadow: 0 3px 12px rgba(0,0,0,.38); display: grid; place-items: center; }
    .gear:hover { background: var(--studio-raised, #30333c); }
    .gear .dot { position: absolute; top: 2px; right: 2px; width: 12px; height: 12px; border-radius: 50%; background: #ffa726;
      border: 2px solid var(--studio-surface, #23252c); display: none; }
    .gear.dirty .dot { display: block; }
    .win { position: fixed; left: 16px; bottom: 68px; width: 392px; max-width: calc(100vw - 16px);
      height: min(680px, calc(100vh - 84px)); display: none; flex-direction: column; background: var(--studio-bg, #1b1c21); color: var(--studio-text, #e7e8ee);
      border: 1px solid var(--studio-border, #353844); border-radius: 8px; font: 13px/1.45 var(--studio-font, system-ui, -apple-system, "Segoe UI", sans-serif); z-index: 2147483647;
      box-shadow: 0 8px 28px rgba(0,0,0,.52); overflow: hidden; }
    .win.open { display: flex; }
    @media (max-width: 520px) { .win { left: 8px !important; right: 8px !important; top: auto !important; bottom: 68px !important; width: auto !important; } }
    .hd { display: flex; align-items: center; gap: 6px; padding: 9px 8px 9px 14px; background: var(--studio-surface, #23252c); cursor: grab; user-select: none; touch-action: none; }
    .hd b { flex: 1; font-size: 14px; }
    .hd .brand { display: flex; align-items: baseline; gap: 9px; flex: 1; min-width: 0; }
    .hd .brand b { flex: none; }
    .hd .discord { color: var(--studio-accent, #8fb4ff); font-size: 11px; font-weight: 600; text-decoration: none; white-space: nowrap; }
    .hd .discord:hover { text-decoration: underline; }
    .hd button { background: transparent; font-size: 15px; padding: 3px 8px; }
    .bar1 { display: flex; gap: 8px; padding: 10px 10px 0; align-items: center; }
    .bar1 select { flex: 1; min-width: 0; }
    .pal { display: inline-flex; height: 22px; border-radius: 5px; overflow: hidden; border: 1px solid var(--studio-border, #0007); flex: none; }
    .pal i { width: 12px; }
    .onoff { display: flex; align-items: center; gap: 4px; font-size: 12px; white-space: nowrap; cursor: pointer; }
    .bar2 { display: flex; gap: 6px; padding: 8px 10px; flex-wrap: wrap; align-items: center; }
    .bar2 .sp { flex: 1; }
    .tabs { display: flex; gap: 2px; border-bottom: 1px solid var(--studio-border, #353844); padding: 5px 6px 0; }
    .tabs button { flex: 1; background: none; border-radius: 5px 5px 0 0; padding: 7px 4px 8px; border-bottom: 2px solid transparent; font-size: 12.5px; color: var(--studio-muted, #aeb2c0); }
    .tabs button[aria-selected="true"] { color: var(--studio-text, #fff); background: var(--studio-raised, #353844); border-bottom-color: var(--studio-accent, #8fb4ff); }
    .body { flex: 1; overflow-y: auto; padding: 12px 14px 18px; position: relative; }
    .ft { display: flex; align-items: center; gap: 8px; padding: 9px 10px; background: var(--studio-surface, #23252c); border-top: 1px solid var(--studio-border, #353844); }
    .ft .st { flex: 1; font-size: 11.5px; color: var(--studio-muted, #aeb2c0); min-width: 0; }
    .ft .st.warn { color: #ffb74d; }
    .ft button { padding: 8px 12px; font-weight: 600; font-size: 13px; }
    .ft .ok { background: var(--studio-button-accent, #23864f); color: var(--studio-on-button-accent, #fff); }
    .ft .no { background: #9a3333; } .ft .cmp { background: var(--studio-raised, #353844); color: var(--studio-text, #fff); font-weight: 500; }
    .ft .cmp[aria-pressed="true"] { background: var(--studio-button-accent, #8fb4ff); color: var(--studio-on-button-accent, #0b1020); }
    h4 { margin: 18px 0 7px; font-size: 12px; font-weight: 600; color: var(--studio-muted, #aeb2c0); }
    h4:first-child { margin-top: 0; }
    label.f { display: block; margin-bottom: 9px; }
    label.f > span.t { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 3px; color: var(--studio-text, #cfd2dc); }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 12px; }
    .grid label.f { margin: 0; }
    .row { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; align-items: center; }
    .check { display: flex; align-items: center; gap: 7px; margin-bottom: 6px; cursor: pointer; }
    input[type=text], input[type=search], input[type=number], select, textarea { width: 100%; background: var(--studio-input, #111216); color: var(--studio-text, #eee); border: 1px solid var(--studio-border, #484c5a);
      border-radius: 4px; padding: 6px 8px; font: inherit; }
    textarea { font: 11.5px/1.45 ui-monospace, Consolas, monospace; resize: vertical; }
    input[type=range] { width: 100%; }
    input[type=color] { width: 100%; height: 30px; padding: 0; border: 1px solid var(--studio-border, #484c5a); background: none; cursor: pointer; border-radius: 5px; }
    input:disabled, select:disabled, button:disabled, textarea:disabled { opacity: .4; cursor: not-allowed; }
    button { padding: 6px 10px; background: var(--studio-raised, #353844); color: var(--studio-text, #fff); border: 0; border-radius: 4px; cursor: pointer; font: 12px system-ui, sans-serif; }
    button:hover:not(:disabled) { filter: brightness(1.2); }
    button.danger { background: #8b2f2f; } button.mini { padding: 3px 8px; font-size: 11.5px; }
    button.primary { background: var(--studio-button-accent, #4a63d8); color: var(--studio-on-button-accent, #fff); }
    .hint { font-size: 11.5px; color: var(--studio-muted, #9a9eac); font-weight: 400; }
    .warn-note { font-size: 11.5px; color: #ffb74d; margin-top: 6px; }
    .lock { background: var(--studio-surface, #3a341f); border: 1px solid var(--studio-border, #6b5b20); border-radius: 8px; padding: 9px 10px; margin-bottom: 12px; font-size: 12px; }
    details { border: 1px solid var(--studio-border, #353844); border-radius: 5px; margin-bottom: 6px; background: var(--studio-surface, #20222a); }
    summary { cursor: pointer; padding: 8px 10px; display: flex; align-items: center; gap: 8px; list-style: none; }
    summary::-webkit-details-marker { display: none; }
    summary::before { content: '▸'; color: var(--studio-muted, #9a9eac); } details[open] > summary::before { content: '▾'; }
    summary .nm { flex: 1; } summary .used { color: var(--studio-accent, #8fb4ff); font-size: 11px; } summary .off { color: var(--studio-muted, #7d8190); font-size: 11px; }
    .inner { padding: 4px 12px 10px; border-top: 1px solid var(--studio-border, #353844); }
    .prop { margin: 8px 0; } .prop .ctl { margin: 4px 0 0 24px; }
    .mono { font: 11.5px ui-monospace, Consolas, monospace !important; }
    .tpl { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; margin-bottom: 4px; }
    .tpl button { display: flex; align-items: center; gap: 8px; text-align: left; padding: 7px 8px; }
    .sw { display: inline-flex; width: 34px; height: 18px; border-radius: 4px; overflow: hidden; border: 1px solid var(--studio-border, #0006); flex: none; }
    .sw i { flex: 1; }
    .filters { display: flex; gap: 8px; align-items: center; margin-bottom: 10px; }
    .filters input[type=search] { flex: 1; }
    .toast { position: absolute; left: 14px; right: 14px; bottom: 10px; background: var(--studio-surface2, #2f3340); color: var(--studio-text, #fff); border: 1px solid var(--studio-border, #484c5a); border-radius: 8px; padding: 8px 10px; font-size: 12px; box-shadow: 0 4px 16px rgba(0,0,0,.4); z-index: 5; }
    .scrim { position: fixed; inset: 0; background: rgba(0,0,0,.55); display: grid; place-items: center; z-index: 2147483647; padding: 12px; }
    .dlg { width: min(420px, 100%); max-height: calc(100vh - 24px); overflow: auto; background: var(--studio-bg, #1b1c21); color: var(--studio-text, #e7e8ee); border: 1px solid var(--studio-border, #484c5a); border-radius: 8px;
      padding: 16px; font: 13px/1.45 system-ui, sans-serif; box-shadow: 0 10px 36px rgba(0,0,0,.62); }
    .dlg h3 { margin: 0 0 8px; font-size: 15px; }
    .dlg p { margin: 0 0 10px; color: var(--studio-text, #cfd2dc); }
    .dlg .err { color: #ff8a80; font-size: 12px; min-height: 16px; margin-top: 4px; }
    .dlg .acts { display: flex; gap: 8px; justify-content: flex-end; margin-top: 12px; flex-wrap: wrap; }
    .dlg ul { margin: 0 0 8px; padding-left: 18px; color: var(--studio-text, #cfd2dc); }
    .dlg .list { border: 1px solid var(--studio-border, #353844); border-radius: 8px; max-height: 280px; overflow: auto; }
    .dlg .list div { display: flex; justify-content: space-between; gap: 10px; padding: 5px 10px; border-bottom: 1px solid var(--studio-border, #2a2d36); }
    .dlg .list div:last-child { border-bottom: 0; }
    .dlg .list .none { color: #7d8190; }
    .dlg .chips { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0 10px; }
    .hl { position: fixed; pointer-events: none; z-index: 2147483646; border: 2px solid var(--studio-accent, #8fb4ff); background: color-mix(in srgb, var(--studio-accent, #8fb4ff) 18%, transparent); border-radius: 3px; display: none; }
    .tip { position: fixed; pointer-events: none; z-index: 2147483647; background: var(--studio-input, #111216); color: var(--studio-text, #e7e8ee); border: 1px solid var(--studio-border, #484c5a); border-radius: 6px;
      padding: 3px 7px; font: 11.5px ui-monospace, Consolas, monospace; display: none; max-width: 70vw; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pickbar { position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 2147483647; background: var(--studio-input, #111216); color: var(--studio-text, #fff); border: 1px solid var(--studio-accent, #8fb4ff);
      border-radius: 999px; padding: 6px 14px; font: 12.5px system-ui, sans-serif; box-shadow: 0 6px 24px rgba(0,0,0,.5); }
  `;

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    const late = []; // value / checked are applied last so min, max and step are already in place
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked') late.push([k, v]);
      else if (v != null && v !== false) el.setAttribute(k, v === true ? '' : v);
    }
    late.forEach(([k, v]) => { el[k] = v; });
    kids.flat().forEach((k) => { if (k != null && k !== false) el.append(k); });
    return el;
  }

  const ui = { host: null, root: null, themeStyle: null, win: null, gear: null, head: null, tabsEl: null, body: null, foot: null, status: null,
    saveBtn: null, revertBtn: null, undoBtn: null, redoBtn: null, cmpBtn: null, pal: null, tab: 'theme' };
  let refreshers = [];
  let lastTag = null, lastEditAt = 0;
  let dialogs = 0, pickerActive = false, staleRemote = false;
  const openSections = new Set();
  const areaFilter = { text: '', changedOnly: false };

  // Toast and dialogs
  let toastTimer = 0;
  function toast(msg) {
    if (!ui.win) return;
    ui.body.parentNode.querySelectorAll('.toast').forEach((t) => t.remove());
    const t = h('div', { class: 'toast', role: 'status' }, msg);
    ui.win.append(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 2800);
  }

  // actions: [{ label, kind, value | compute }]; compute() may return undefined to keep the dialog open.
  function dialog({ title, body, actions, primary, ready }) {
    return new Promise((resolve) => {
      dialogs++;
      const previous = ui.root.activeElement;
      const box = h('div', { class: 'dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('h3', {}, title), body,
        h('div', { class: 'acts' }, actions.map((a) => h('button', { type: 'button', class: a.kind || '', onclick: () => run(a) }, a.label))));
      const scrim = h('div', { class: 'scrim' }, box);
      const close = (v) => { dialogs--; scrim.remove(); if (previous && previous.focus) previous.focus(); resolve(v); };
      const run = (a) => { const v = a.compute ? a.compute() : a.value; if (v !== undefined) close(v); };
      scrim.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); close(null); }
        else if (e.key === 'Enter' && primary && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON') { e.preventDefault(); run(primary); }
      });
      scrim.addEventListener('mousedown', (e) => { if (e.target === scrim) close(null); });
      ui.root.append(scrim);
      if (ready) ready(close);
      const first = box.querySelector('input, textarea') || box.querySelector('button.primary') || box.querySelector('button');
      if (first) { first.focus(); if (first.select) first.select(); }
    });
  }

  function askText(title, label, value, { ok = 'OK', validate } = {}) {
    const input = h('input', { type: 'text', value: value || '', maxlength: '60', 'aria-label': label });
    const err = h('div', { class: 'err' });
    const act = { label: ok, kind: 'primary', compute: () => {
      const v = input.value.trim();
      const msg = validate ? validate(v) : (v ? '' : 'Please enter a name.');
      if (msg) { err.textContent = msg; return undefined; }
      return v;
    } };
    return dialog({ title, body: h('div', {}, h('p', {}, label), input, err), primary: act,
      actions: [{ label: 'Cancel', value: null }, act] });
  }
  const askConfirm = (title, message, ok = 'OK', danger = false) =>
    dialog({ title, body: h('p', {}, message), actions: [{ label: 'Cancel', value: false }, { label: ok, kind: danger ? 'danger' : 'primary', value: true }] })
      .then((v) => v === true);
  const showText = (title, hint, text) => {
    const ta = h('textarea', { rows: '10', readonly: true, spellcheck: 'false' });
    ta.value = text;
    return dialog({ title, body: h('div', {}, h('p', {}, hint), ta), actions: [{ label: 'Close', kind: 'primary', value: true }] });
  };

  async function copyText(text, okMsg, title) {
    try { await navigator.clipboard.writeText(text); toast(okMsg); }
    catch (e) { await showText(title || 'Copy this text', 'Your browser blocked automatic copying. Select all and copy it by hand.', text); }
  }
  function downloadFile(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  // Editing, history and saving
  function syncStudioTheme() {
    if (!ui.themeStyle || !draft) return;
    if (isDefault()) {
      ui.themeStyle.textContent = ':host { color-scheme: dark; }';
      return;
    }
    const c = palette(draft), dark = isDark(draft);
    const raised = mix(c.surface2, draft.text, dark ? 0.08 : 0.06);
    const input = mix(draft.bg, dark ? '#000000' : '#ffffff', dark ? 0.35 : 0.03);
    const button = mix(draft.accent, draft.bg, dark ? 0.18 : 0.06);
    const font = draft.fontFamily && draft.fontFamily !== 'inherit'
      ? draft.fontFamily : 'system-ui, -apple-system, "Segoe UI", sans-serif';
    ui.themeStyle.textContent = `:host {
      color-scheme: ${dark ? 'dark' : 'light'};
      --studio-bg: ${c.surface};
      --studio-surface: ${c.surface2};
      --studio-surface2: ${mix(c.surface2, draft.text, dark ? 0.14 : 0.1)};
      --studio-raised: ${raised};
      --studio-input: ${input};
      --studio-border: ${c.border};
      --studio-text: ${draft.text};
      --studio-muted: ${c.muted};
      --studio-accent: ${draft.accent};
      --studio-button-accent: ${button};
      --studio-on-button-accent: ${onColor(button)};
      --studio-font: ${font};
    }`;
  }
  function updateChrome() {
    if (!ui.win) return;
    syncStudioTheme();
    const locked = isLocked();
    ui.gear.classList.toggle('dirty', dirty);
    ui.saveBtn.hidden = ui.revertBtn.hidden = !dirty;
    ui.saveBtn.disabled = locked || !dirty;
    ui.revertBtn.disabled = locked || !dirty;
    if (ui.undoBtn) { ui.undoBtn.disabled = locked || !undoStack.length; ui.redoBtn.disabled = locked || !redoStack.length; }
    ui.status.className = 'st' + (dirty ? ' warn' : '');
    ui.status.textContent = isDefault() ? '🔒 Original site (read only)'
      : locked ? '🔒 Built-in theme (read only)' : dirty ? '● Unsaved changes, previewing live' : '✓ All changes saved';
    ui.cmpBtn.setAttribute('aria-pressed', String(comparing));
    if (ui.pal) {
      const c = palette(draft);
      [...ui.pal.children].forEach((el, i) => { el.style.background = [draft.bg, c.surface, c.surface2, draft.accent, draft.link][i]; });
    }
  }
  function afterChange() { applyThemeSoon(); if (dragging) return; updateChrome(); refreshers.forEach((f) => f()); }

  function forkTheme() {
    const name = uniqueIn(presets, isDefault() ? 'My theme' : presetBaseName(activeName).slice(0, 30) + ' (mine)');
    commit((p) => { p[name] = normalize(draft); });
    carryEdits(activeName, name, true);
    activeName = name;
    GM_setValue(KEY_ACTIVE, name);
    toast('Saved as your own theme: “' + name + '”');
  }
  function edit(fn, tag) {
    if (isLocked()) forkTheme();
    const now = Date.now();
    if (!tag || tag !== lastTag || now - lastEditAt > 800) { // one undo step per burst of the same control
      undoStack.push(clone(draft));
      if (undoStack.length > 100) undoStack.shift();
      redoStack = [];
    }
    lastTag = tag || null; lastEditAt = now;
    fn(draft);
    dirty = !same(draft, presets[activeName]);
    afterChange();
  }
  function stepHistory(from, to) {
    if (isLocked() || !from.length) return;
    to.push(clone(draft));
    draft = from.pop();
    lastTag = null;
    dirty = !same(draft, presets[activeName]);
    applyTheme(); renderTab(true); updateChrome();
  }
  const undo = () => stepHistory(undoStack, redoStack);
  const redo = () => stepHistory(redoStack, undoStack);

  // Re-reads storage first so a save here never wipes changes another tab made to other presets.
  function commit(fn) {
    presets = loadPresets().presets;
    fn(presets);
    persist();
  }
  function save() {
    if (isLocked() || !dirty) return;
    commit((p) => { p[activeName] = normalize(draft); });
    draft = clone(presets[activeName]);
    dirty = false; staleRemote = false; undoStack = []; redoStack = [];
    updateChrome(); renderTab(true);
    toast('Saved “' + activeName + '”.');
  }
  function revert() {
    if (isLocked() || !dirty) return;
    presets = loadPresets().presets;
    if (!presets[activeName]) {
      activeName = LOCKED;
      GM_setValue(KEY_ACTIVE, activeName);
    }
    staleRemote = false;
    loadDraft(); applyTheme(); applyEdits(); renderAll(); updateChrome();
  }
  async function confirmDiscard() {
    return !dirty || askConfirm('Discard unsaved changes?', 'You have changes to “' + activeName + '” that are not saved.', 'Discard', true);
  }
  function switchTo(name) {
    if (ed) closeEditor(true, true); // keeps the edits with the theme they were made on
    activeName = name;
    GM_setValue(KEY_ACTIVE, name);
    loadDraft(); applyTheme(); applyEdits(); renderAll();
  }
  function createPreset(name, values) {
    commit((p) => { p[name] = normalize(values); });
    carryEdits(activeName, name, true);
    switchTo(name);
  }
  const nameCheck = (v) => !v ? 'Please enter a name.' : v === LOCKED ? '“Default” is reserved.' : v.startsWith(BUILTIN_PREFIX) ? 'That name prefix is reserved.'
    : v.length > 40 ? 'Keep it under 40 characters.'
    : Object.prototype.hasOwnProperty.call(presets, v) ? 'A theme with that name already exists.' : '';

  // Form controls
  const labelled = (text, control, extra) => h('label', { class: 'f' }, h('span', { class: 't' }, text, extra || ''), control);
  const hexOf = (c, fb) => (parseHex(c) ? toHex(parseHex(c)) : fb);

  // opts: { auto: fn(draft)->hex  (empty value derives automatically), empty: 'site', fallback: '#rrggbb' }
  function colorField(text, key, opts = {}) {
    const p = cur();
    const emptyLabel = opts.auto ? 'auto' : opts.empty || '';
    const shown = () => hexOf(cur()[key], opts.auto ? opts.auto(cur()) : opts.fallback || '#000000');
    const input = h('input', { type: 'color', value: shown(), 'aria-label': text });
    input.addEventListener('input', () => { dragging = true; edit((d) => { d[key] = input.value; }, 'c:' + key); });
    const done = () => { if (!dragging) return; dragging = false; applyThemeSoon(true); updateChrome(); refreshers.forEach((f) => f()); };
    input.addEventListener('change', done);
    input.addEventListener('blur', done);
    let btn = null;
    if (emptyLabel) {
      btn = h('button', { class: 'mini', type: 'button', title: opts.auto ? 'Derive from background and text' : 'Use the site’s own colour',
        onclick: () => { edit((d) => { d[key] = ''; }); input.value = shown(); } }, emptyLabel);
      refreshers.push(() => { if (!cur()[key]) input.value = shown(); });
    }
    return labelled(text, input, btn);
  }
  function numberField(text, key, min, max, hint) {
    const input = h('input', { type: 'number', value: cur()[key], min, max, 'aria-label': text });
    input.addEventListener('input', () => edit((d) => { d[key] = cssNum(input.value, min, max, 0); }, 'n:' + key));
    return labelled(text, input, h('span', { class: 'hint' }, hint || ''));
  }
  function rangeField(text, key, min, max, fmt) {
    const out = h('span', { class: 'hint' }, fmt(cur()[key]));
    const input = h('input', { type: 'range', value: cur()[key], min, max, step: 1, 'aria-label': text });
    input.addEventListener('input', () => { const v = Number(input.value); edit((d) => { d[key] = v; }, 'r:' + key); out.textContent = fmt(v); });
    return labelled(text, input, out);
  }
  function selectField(text, key, options) { // options: [[value, label], ...]
    const input = h('select', { 'aria-label': text }, options.map(([v, l]) => h('option', { value: v }, l)));
    input.value = cur()[key];
    input.addEventListener('change', () => edit((d) => { d[key] = input.value; }));
    return labelled(text, input);
  }
  function checkField(text, key) {
    const input = h('input', { type: 'checkbox', checked: !!cur()[key] });
    input.addEventListener('change', () => edit((d) => { d[key] = input.checked; }));
    return h('label', { class: 'check' }, input, text);
  }
  // Themes and Customise tabs
  const FRIENDLY = { [LOCKED]: 'Original site' };
  const themeName = (n) => FRIENDLY[n] || presetDisplayName(n);
  async function makeCopy() {
    const base = isDefault() ? 'My theme' : presetBaseName(activeName) + ' (mine)';
    createPreset(uniqueIn(presets, base.slice(0, 36)), draft);
    ui.tab = 'custom'; renderTab();
    toast('Made your own copy. Change anything, then press Save.');
  }
  const section = (title, ...kids) => h('details', { open: openSections.has(title), ontoggle: (e) => { if (e.target.open) openSections.add(title); else openSections.delete(title); } },
    h('summary', {}, h('span', { class: 'nm' }, title)), h('div', { class: 'inner' }, ...kids));

  function themeCard(name) {
    const p = presets[name], c = palette(p);
    return h('button', { type: 'button', class: 'card', 'aria-pressed': String(activeName === name), onclick: async () => {
      if (name === activeName || !(await confirmDiscard())) return;
      if (!enabled) { enabled = true; GM_setValue(KEY_ENABLED, true); }
      switchTo(name);
    } }, h('span', { class: 'sw' }, [p.bg, c.surface, p.accent, p.link].map((x) => h('i', { style: 'background:' + x }))), h('span', {}, themeName(name)));
  }

  function manageRow() {
    return h('div', { class: 'row' },
      h('button', { type: 'button', class: 'mini', onclick: async () => {
        const name = await askText('Copy theme', 'Name for the copy:', uniqueIn(presets, presetBaseName(activeName) + ' copy'), { ok: 'Copy', validate: nameCheck });
        if (name) createPreset(name, draft);
      } }, 'Duplicate'),
      h('button', { type: 'button', class: 'mini', disabled: isLocked(), onclick: async () => {
        const name = await askText('Rename theme', 'New name:', activeName, { ok: 'Rename', validate: (v) => (v === activeName ? '' : nameCheck(v)) });
        if (!name || name === activeName) return;
        const old = activeName;
        commit((all) => { const rebuilt = {}; for (const [k, v] of Object.entries(all)) rebuilt[k === old ? name : k] = v; Object.keys(all).forEach((k) => delete all[k]); Object.assign(all, rebuilt); });
        carryEdits(old, name); activeName = name; GM_setValue(KEY_ACTIVE, name); renderAll();
      } }, 'Rename'),
      h('button', { type: 'button', class: 'mini danger', disabled: isLocked(), onclick: async () => {
        if (!(await askConfirm('Delete theme?', 'Delete “' + activeName + '”? This cannot be undone.', 'Delete', true))) return;
        const gone = activeName;
        commit((all) => { delete all[gone]; });
        edits = readEdits(); delete edits.themes[gone]; GM_setValue(KEY_EDITS, JSON.stringify(edits));
        dirty = false;
        switchTo(LOCKED);
      } }, 'Delete'));
  }

  async function resetBuiltins() {
    if (!(await askConfirm('Reset built-in themes?', 'This removes every change made to the original site and the ready-made themes. Your own themes are kept.', 'Reset', true))) return;
    if (ed) { ed.dirty = false; closeEditor(false); }
    edits = readEdits();
    Object.keys(edits.themes).filter((n) => n === LOCKED || isBuiltinName(n)).forEach((n) => delete edits.themes[n]);
    GM_setValue(KEY_EDITS, JSON.stringify(edits));
    presets = loadPresets().presets;
    if (isLocked()) loadDraft();
    applyTheme(); applyEdits(); renderAll();
    toast('Built-in themes are back to normal.');
  }

  function tabTheme() {
    const root = h('div');
    const names = Object.keys(presets);
    const mine = names.filter((n) => n !== LOCKED && !isBuiltinName(n));
    root.append(h('div', { class: 'hint', style: 'margin-bottom:10px' }, 'Click a theme to use it. To change one, open Custom theme.'));
    if (mine.length) root.append(h('h4', {}, 'Your themes'), h('div', { class: 'tpl' }, mine.map(themeCard)));
    root.append(h('h4', {}, 'Ready-made'), h('div', { class: 'tpl' }, names.filter((n) => !mine.includes(n)).map(themeCard)));
    root.append(h('h4', {}, 'Selected: ' + themeName(activeName)), manageRow());
    const xmas = h('input', { type: 'checkbox', checked: christmasVisible });
    xmas.addEventListener('change', () => { christmasVisible = xmas.checked; GM_setValue(KEY_CHRISTMAS, christmasVisible); applyTheme(); });
    root.append(h('label', { class: 'check', style: 'margin-top:12px' }, xmas, 'Show Christmas decorations'));
    const deck = h('input', { type: 'checkbox', checked: layoutOn });
    const deck2 = h('input', { type: 'checkbox', checked: layout2On });
    const setLayouts = (one, two) => {
      layoutOn = one; layout2On = two;
      GM_setValue(KEY_LAYOUT, one); GM_setValue(KEY_LAYOUT2, two);
      deck.checked = one; deck2.checked = two;
      applyTheme(); applyEdits();
    };
    deck.addEventListener('change', () => setLayouts(deck.checked, deck.checked ? false : layout2On));
    deck2.addEventListener('change', () => setLayouts(deck2.checked ? false : layoutOn, deck2.checked));
    root.append(h('label', { class: 'check' }, deck, 'Experimental layout'),
      h('div', { class: 'hint' }, 'Sidebar menu and card layout. Works with any theme and uses its colours.'),
      h('label', { class: 'check', style: 'margin-top:8px' }, deck2, 'Experimental Layout 2'),
      h('div', { class: 'hint' }, 'side panels, bottom menu and card rows (1280px and wider). Works with any theme and uses its colours.'));
    root.append(h('button', { type: 'button', style: 'margin-top:12px; width:100%', onclick: resetBuiltins }, '⟳ Reset built-in themes'));
    return root;
  }

  function lockNote() {
    if (!isLocked()) return '';
    const note = h('div', { class: 'lock' }, h('div', { style: 'margin-bottom:8px' }, 'This theme is ready-made. Change anything and it is saved as your own copy.'),
      h('button', { type: 'button', class: 'primary', onclick: makeCopy }, 'Make an editable copy'));
    refreshers.push(() => { note.hidden = !isLocked(); });
    return note;
  }

  async function createNew() {
    if (!(await confirmDiscard())) return;
    const name = uniqueIn(presets, 'My theme');
    commit((p) => { p[name] = normalize(DEFAULTS); });
    switchTo(name);
    toast('Created “' + name + '”. It looks like the original site until you change something.');
  }
  function tabCustom() {
    const root = h('div');
    root.append(h('div', { class: 'row' }, h('button', { type: 'button', class: 'primary', onclick: createNew }, '+ Create new')),
      h('div', { class: 'hint', style: 'margin-bottom:10px' }, isLocked() ? 'Create a new theme, or change anything below to get your own copy of this one.' : 'Editing: ' + themeName(activeName)));
    root.append(h('h4', {}, 'Colours'), checkField('Keep the site’s own colours (layout only; colour settings below are ignored)', 'siteColors'));
    root.append(h('div', { class: 'grid' },
      colorField('Background', 'bg'), colorField('Text', 'text'),
      colorField('Panels', 'surface', { auto: (q) => palette(q).surface }),
      colorField('Raised / headers', 'surface2', { auto: (q) => palette(q).surface2 }),
      colorField('Borders', 'border', { auto: (q) => palette(q).border }),
      colorField('Muted text', 'muted', { auto: (q) => palette(q).muted }),
      colorField('Accent', 'accent'), colorField('Links', 'link')));
    const note = h('div', { class: 'warn-note' });
    const check = () => {
      const q = cur(), c = palette(q), msgs = [];
      const t = contrast(q.text, q.bg); if (t < 4.5) msgs.push(`Text on the background is hard to read (${t.toFixed(1)}:1).`);
      const tp = contrast(q.text, c.surface); if (tp < 4.5) msgs.push(`Text on panels is hard to read (${tp.toFixed(1)}:1).`);
      const l = contrast(q.link, q.bg); if (l < 3) msgs.push(`Links are hard to see (${l.toFixed(1)}:1).`);
      const m = contrast(c.muted, c.surface); if (m < 3) msgs.push(`Muted text is faint on panels (${m.toFixed(1)}:1).`);
      note.textContent = msgs.join(' ');
    };
    refreshers.push(check); check();
    root.append(note);

    root.append(h('h4', {}, 'Status colours'));
    root.append(h('div', { class: 'hint', style: 'margin-bottom:6px' }, 'Success, warning, error and info badges and buttons. “site” keeps the original colour.'));
    root.append(h('div', { class: 'grid' },
      colorField('Success', 'success', { empty: 'site', fallback: '#22c55e' }), colorField('Warning', 'warning', { empty: 'site', fallback: '#f59e0b' }),
      colorField('Error', 'error', { empty: 'site', fallback: '#ef4444' }), colorField('Info', 'info', { empty: 'site', fallback: '#38bdf8' })));
    root.append(h('div', { style: 'margin-top:10px' },
      checkField('Use the accent colour on all buttons', 'accentButtons'), checkField('Match scrollbars to the theme', 'themedScrollbars'), checkField('Highlight snatched torrents', 'snatched'), checkField('Compact mode', 'compactMode'),
      checkField('Auto-theme parts the site colours itself (recommended)', 'deepTheme'),
      h('div', { class: 'hint' }, 'Finds panels, rows, badges and text the site paints with its own colours and recolours them to match. Brand colours, rank names and anything over an image are left alone.')));

    root.append(h('h4', {}, 'Font'));
    const fontSelect = h('select', { 'aria-label': 'Built-in font' },
      FONT_STACKS.map(([value, label]) => h('option', { value }, label)));
    fontSelect.value = FONT_STACKS.some(([value]) => value === cur().fontFamily) ? cur().fontFamily : '';
    fontSelect.addEventListener('change', () => {
      if (fontSelect.value) {
        edit((d) => { d.fontFamily = fontSelect.value; });
        customFont.value = '';
      }
    });
    const customFont = h('input', { type: 'text', value: FONT_STACKS.some(([value]) => value === cur().fontFamily) ? '' : cur().fontFamily,
      placeholder: 'Or enter a CSS font stack', 'aria-label': 'Custom font stack' });
    customFont.addEventListener('input', () => {
      fontSelect.value = '';
      edit((d) => { d.fontFamily = cleanFont(customFont.value) || 'inherit'; }, 't:fontFamily');
    });
    root.append(labelled('Built-in font', fontSelect), labelled('Custom font stack', customFont));
    root.append(numberField('Base font size (px)', 'fontSize', 0, 32, '0 = site default'));
    return root;
  }

  // Areas tab
  function seedValue(key) {
    const p = cur(), c = palette(p);
    return ({
      backgroundColor: c.surface, color: p.text, borderColor: c.border, borderRadius: 6,
      fontFamily: p.fontFamily && p.fontFamily !== 'inherit' ? p.fontFamily : 'system-ui, sans-serif',
      fontSize: p.fontSize || 14, fontWeight: '600', hoverBackgroundColor: c.surface2, hoverColor: p.text
    })[key];
  }
  function sectionProp(def, key) {
    const spec = PROPS[key];
    const vals = () => (cur().sections[def.id] || {});
    const on = key in vals();
    const enable = h('input', { type: 'checkbox', checked: on, 'aria-label': 'Override ' + spec.label });
    const start = on ? vals()[key] : seedValue(key);
    let control, read;
    if (spec.type === 'color') { control = h('input', { type: 'color', value: hexOf(start, '#000000') }); read = () => control.value; }
    else if (spec.type === 'text') { control = h('input', { type: 'text', class: 'mono', value: start || '' }); read = () => cleanFont(control.value); }
    else if (spec.type === 'number') { control = h('input', { type: 'number', min: spec.min, max: spec.max, value: start }); read = () => cssNum(control.value, spec.min, spec.max, spec.min); }
    else { control = h('select', {}, spec.options.map((o) => h('option', { value: o }, o))); control.value = String(start); read = () => control.value; }
    control.disabled = !on;
    const push = () => { const v = read(); if (v === '' || v == null) return; edit((d) => { d.sections[def.id] = Object.assign({}, d.sections[def.id], { [key]: v }); }, 's:' + def.id + key); };
    control.addEventListener('input', push);
    control.addEventListener('change', () => { push(); applyThemeSoon(true); });
    enable.addEventListener('change', () => {
      if (enable.checked) { control.value = seedValue(key); control.disabled = false; push(); }
      else {
        edit((d) => { const s = d.sections[def.id]; if (s) { delete s[key]; if (!Object.keys(s).length) delete d.sections[def.id]; } });
      }
      renderTab(true);
    });
    return h('div', { class: 'prop' }, h('label', { class: 'check', style: 'margin:0' }, enable, spec.label), h('div', { class: 'ctl' }, control));
  }

  const allSelectors = (def) => [...def.box, ...(def.text || []), ...(def.hideSel || [])];
  function countOnPage(def) {
    const sels = allSelectors(def);
    if (!sels.length) return 0;
    try { return document.querySelectorAll(sels.join(',')).length; } catch (e) { return 0; }
  }

  function tabSections() {
    const root = h('div');
    root.append(lockNote());
    const search = h('input', { type: 'search', placeholder: 'Find an area…', value: areaFilter.text, 'aria-label': 'Find an area' });
    const changedOnly = h('input', { type: 'checkbox', checked: areaFilter.changedOnly });
    const pickBtn = h('button', { type: 'button', class: 'primary', disabled: false, onclick: startPicker, title: 'Click anything on the page to find which area controls it' }, '🎯 Pick on page');
    root.append(h('div', { class: 'filters' }, search, pickBtn));
    root.append(h('div', { class: 'filters' }, h('label', { class: 'check', style: 'margin:0' }, changedOnly, 'Only areas I changed'),
      h('span', { class: 'hint' }, 'Tick a box to override that setting; untick to fall back to the theme.')));
    const list = h('div');
    root.append(list);

    const draw = () => {
      list.textContent = '';
      const q = areaFilter.text.trim().toLowerCase();
      let shown = 0;
      SECTION_GROUPS.forEach((g) => {
        const defs = SECTIONS.filter((d) => d.group === g && d.allow.length && (!q || d.label.toLowerCase().includes(q))
          && (!areaFilter.changedOnly || Object.keys(cur().sections[d.id] || {}).some((k) => k !== 'hide')));
        if (!defs.length) return;
        list.append(h('h4', {}, g));
        defs.forEach((def) => {
          shown++;
          const used = Object.keys(cur().sections[def.id] || {}).filter((k) => k !== 'hide').length;
          const here = countOnPage(def) > 0;
          const det = h('details', { open: openSections.has(def.id), 'data-area': def.id },
            h('summary', {}, h('span', { class: 'nm' }, def.label),
              used ? h('span', { class: 'used' }, '● ' + used) : null,
              here ? null : h('span', { class: 'off', title: 'Nothing matching this area is on the current page. It may appear on other pages.' }, 'not on this page')),
            h('div', { class: 'inner' }, ...def.allow.map((k) => sectionProp(def, k)),
              h('div', { class: 'row', style: 'margin-top:8px' },
                h('button', { type: 'button', class: 'mini', disabled: !used, onclick: () => {
                  edit((d) => { const hide = (d.sections[def.id] || {}).hide; delete d.sections[def.id]; if (hide) d.sections[def.id] = { hide }; });
                  renderTab(true);
                } }, 'Reset this area'))));
          det.addEventListener('toggle', () => { if (det.open) openSections.add(def.id); else openSections.delete(def.id); });
          list.append(det);
        });
      });
      if (!shown) list.append(h('div', { class: 'hint' }, 'No areas match.'));
    };
    search.addEventListener('input', () => { areaFilter.text = search.value; draw(); });
    changedOnly.addEventListener('change', () => { areaFilter.changedOnly = changedOnly.checked; draw(); });
    draw();
    return root;
  }

  // Layout tab
  function tabLayout() {
    const root = h('div');
    root.append(h('h4', {}, 'Shape and depth'));
    root.append(rangeField('Corner radius', 'radius', -1, 40, (v) => (v < 0 ? 'site default' : v + 'px')));
    root.append(rangeField('Panel opacity', 'panelOpacity', 20, 100, (v) => v + '%'));
    root.append(rangeField('Panel blur (frosted glass)', 'panelBlur', 0, 40, (v) => (v ? v + 'px' : 'off')));
    root.append(h('div', { class: 'hint' }, 'Blur is only visible when panel opacity is below 100% and there is something behind the panels.'));

    root.append(h('h4', {}, 'Page background'));
    const bgInput = h('input', { type: 'text', value: cur().bgImage, placeholder: 'https://… image, or linear-gradient(…)', class: 'mono', 'aria-label': 'Background image or gradient' });
    const bgWarn = h('div', { class: 'warn-note' });
    bgInput.addEventListener('input', () => {
      const v = bgInput.value.trim();
      bgWarn.textContent = v && !cleanBackground(v) ? 'Not accepted: use an https:// image address or a CSS gradient.' : '';
      edit((d) => { d.bgImage = cleanBackground(v) ? v : ''; }, 't:bgImage');
    });
    root.append(labelled('Image address or gradient', bgInput), bgWarn);
    root.append(h('div', { class: 'grid' }, selectField('Fit', 'bgSize', [['cover', 'Cover'], ['contain', 'Contain'], ['auto', 'Tile']]),
      h('div', {}, h('div', { style: 'height:21px' }), checkField('Stay fixed when scrolling', 'bgFixed'))));

    root.append(h('h4', {}, 'Logo'));
    root.append(selectField('Which logo file to show', 'logoVariant', [['auto', 'Match the theme (light or dark logo)'], ['site', 'Leave to the site']]));

    root.append(h('h4', {}, 'Size and spacing'));
    root.append(numberField('Page width (px)', 'pageWidth', 0, 4000, '0 = site default'));
    root.append(checkField('Compact mode (tighter rows and padding)', 'compactMode'));

    root.append(h('h4', {}, 'Hide parts of the page'));
    SECTIONS.filter((d) => d.hideLabel).forEach((def) => {
      const input = h('input', { type: 'checkbox', checked: !!(cur().sections[def.id] || {}).hide });
      input.addEventListener('change', () => edit((d) => {
        const s = Object.assign({}, d.sections[def.id]);
        if (input.checked) s.hide = true; else delete s.hide;
        if (Object.keys(s).length) d.sections[def.id] = s; else delete d.sections[def.id];
      }));
      root.append(h('label', { class: 'check' }, input, def.hideLabel));
    });
    root.append(h('div', { class: 'hint' }, 'Hiding the top header also hides the Log out and light/dark buttons that live in it.'));
    return root;
  }

  // Advanced tab
  function tabAdvanced() {
    const root = h('div');
    root.append(lockNote());

    root.append(h('h4', {}, 'Custom CSS (applied last)'));
    const ta = h('textarea', { rows: '9', spellcheck: 'false', 'aria-label': 'Custom CSS' });
    ta.value = cur().customCSS || '';
    ta.addEventListener('input', () => edit((d) => { d.customCSS = ta.value; }, 'css'));
    refreshers.push(() => { if (document.activeElement !== ta && ui.root.activeElement !== ta && ta.value !== cur().customCSS) ta.value = cur().customCSS || ''; });
    root.append(ta);

    root.append(h('h4', {}, 'Tools'));
    root.append(h('div', { class: 'row' },
      h('button', { type: 'button', onclick: () => copyText(buildCSS(cur()), 'Generated CSS copied.', 'Generated CSS') }, 'Copy generated CSS'),
      h('button', { type: 'button', onclick: auditAreas }, 'Check areas on this page'),
      h('button', { type: 'button', onclick: () => { scheduleScan(true); setTimeout(() => toast(deepSummary()), 700); } }, 'Re-scan page'),
      h('button', { type: 'button', onclick: async () => {
        if (!(await askConfirm('Reset to starter?', 'This only changes the preview. Press Save to keep it, or Revert / Undo to go back.', 'Reset', true))) return;
        edit((d) => Object.assign(d, clone(DEFAULTS)));
        renderTab(true);
      } }, 'Reset to starter')));

    root.append(h('h4', {}, 'Backup and sharing'));
    root.append(h('div', { class: 'row' },
      h('button', { type: 'button', disabled: isLocked(), onclick: () => exportThemes([activeName]) }, 'Export this theme'),
      h('button', { type: 'button', onclick: () => exportThemes(Object.keys(presets).filter((n) => n !== LOCKED && !isBuiltinName(n))) }, 'Export all'),
      h('button', { type: 'button', onclick: importFromPaste }, 'Import (paste)'),
      h('button', { type: 'button', onclick: () => ui.fileInput.click() }, 'Import (file)')));
    root.append(h('div', { class: 'hint', style: 'margin-top:10px' },
      'Alt+Shift+T opens or closes this window, Esc closes it, Ctrl+Z / Ctrl+Y undo and redo. Drag the title bar to move it.'));
    return root;
  }

  // Export and import
  function cleanEdits(raw) {
    const out = {}, entries = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o) : []);
    for (const [scope, rules] of entries(raw)) {
      if (scope !== '*' && !/^\/[^\s{}<>;]{0,300}$/.test(scope)) continue;
      for (const [sel, p] of entries(rules)) {
        if (!p || typeof p !== 'object' || !/^[a-z0-9_#.\-():> ]{1,600}$/i.test(sel)) continue;
        const c = {};
        const color = (to, key, from) => { const v = cleanColor(from[key]); if (v) to[key] = v; };
        for (const [name, , type, max] of EDIT_PROPS) {
          if (type === 'color') color(c, name, p);
          else if (Number.isFinite(p[name])) c[name] = cssNum(p[name], type, max, type);
        }
        ['x', 'y', 'scaleX', 'scaleY', 'z', 'layerLeft', 'layerTop', 'opacity', 'mt', 'mr', 'mb', 'ml'].forEach((k) => { if (Number.isFinite(p[k])) c[k] = p[k]; });
        ['hide', 'fill', 'block'].forEach((k) => { if (p[k] === true) c[k] = true; });
        if (p.layerMode === 'page' || p.layerMode === 'scroll') c.layerMode = p.layerMode;
        if (['relative', 'absolute', 'fixed', 'sticky'].includes(p.layerPosition)) c.layerPosition = p.layerPosition;
        color(c, 'hoverBg', p); color(c, 'hoverText', p);
        if (p.still && typeof p.still === 'object') { c.still = {}; ['bg', 'fg', 'bd'].forEach((k) => color(c.still, k, p.still)); }
        if (Object.keys(c).length) (out[scope] || (out[scope] = {}))[sel] = c;
      }
    }
    return out;
  }
  async function exportThemes(names) {
    const out = {};
    names.forEach((n) => { if (n !== LOCKED && !isBuiltinName(n) && presets[n]) out[n] = n === activeName && dirty ? draft : presets[n]; });
    if (!Object.keys(out).length) { toast('Nothing to export yet.'); return; }
    const stored = readEdits().themes, pageEdits = {};
    Object.keys(out).forEach((n) => { if (stored[n]) pageEdits[n] = stored[n]; });
    const json = JSON.stringify({ app: 'dc.theme', schema: SCHEMA, presets: out, pageEdits }, null, 2);
    const choice = await dialog({ title: 'Export', body: h('p', {}, Object.keys(out).length + ' theme(s) ready. Copy them, or save a .json file.'),
      actions: [{ label: 'Cancel', value: null }, { label: 'Copy', value: 'copy' }, { label: 'Save file', kind: 'primary', value: 'file' }] });
    if (choice === 'copy') copyText(json, 'Copied to the clipboard.', 'Exported themes');
    else if (choice === 'file') downloadFile((names.length === 1 ? names[0].replace(/[^\w-]+/g, '_') : 'dc.theme-presets') + '.json', json);
  }

  async function importText(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { toast('That is not valid JSON.'); return; }
    let incoming = data && typeof data === 'object' ? (data.presets && typeof data.presets === 'object' ? data.presets : data) : null;
    if (incoming && !Array.isArray(incoming) && 'bg' in incoming && typeof incoming.bg === 'string') incoming = { 'Imported theme': incoming }; // a single bare preset
    if (!incoming || Array.isArray(incoming)) { toast('That does not look like exported themes.'); return; }
    const importedEdits = (data.presets && data.pageEdits) || {};
    const found = Object.entries(incoming).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v)).slice(0, 50);
    if (!found.length) { toast('No themes found in that text.'); return; }
    const items = [], blocked = [], stripped = [];
    found.forEach(([key, v]) => {
      const name = String(key).slice(0, 40) || 'Imported theme';
      const raw = Object.assign({}, v);
      if (raw.bgImage && containsOutsiderLinks(raw.bgImage)) { delete raw.bgImage; stripped.push(name); }
      if (containsOutsiderLinks(raw)) blocked.push(name);
      else items.push({ name, p: normalize(raw), edits: cleanEdits(Object.prototype.hasOwnProperty.call(importedEdits, key) ? importedEdits[key] : null) });
    });
    const quoted = (names) => names.map((n) => '“' + n + '”').join(', ');
    if (!items.length) {
      await dialog({ title: 'Import blocked', body: h('p', {}, quoted(blocked) + ' contain links or import code and were not imported.'),
        actions: [{ label: 'Close', kind: 'primary', value: true }] });
      return;
    }
    const warn = [...new Set(items.flatMap((i) => risks(i.p).concat(Object.keys(i.edits).length ? ['it includes page edits that can hide, move or cover parts of the site'] : []).map((r) => `“${i.name}”: ${r}`)))];
    if (blocked.length) warn.push('Skipped because of links or import code: ' + quoted(blocked));
    if (stripped.filter((n) => !blocked.includes(n)).length) warn.push('Linked background image removed from: ' + quoted(stripped.filter((n) => !blocked.includes(n))));
    const body = h('div', {}, h('p', {}, 'Import ' + items.length + ' theme(s): ' + items.map((i) => '“' + i.name + '”').join(', ') + '?'),
      warn.length ? h('div', {}, h('p', {}, 'Heads up:'), h('ul', {}, warn.map((w) => h('li', {}, w)))) : null);
    if (!(await dialog({ title: 'Import themes', body, actions: [{ label: 'Cancel', value: false }, { label: 'Import', kind: 'primary', value: true }] }))) return;
    let first = null;
    const added = [];
    commit((all) => items.forEach((i) => {
      const n = uniqueIn(all, i.name === LOCKED || isBuiltinName(i.name) ? 'Imported theme' : i.name);
      all[n] = i.p; added.push([n, i.edits]); first = first || n;
    }));
    edits = readEdits();
    added.forEach(([n, e]) => { if (Object.keys(e).length) edits.themes[n] = e; else delete edits.themes[n]; });
    GM_setValue(KEY_EDITS, JSON.stringify(edits));
    switchTo(first);
    toast('Imported.');
  }
  async function importFromPaste() {
    if (!(await confirmDiscard())) return;
    const ta = h('textarea', { rows: '8', spellcheck: 'false', placeholder: 'Paste exported JSON here' });
    const text = await dialog({ title: 'Import (paste)', body: ta, actions: [{ label: 'Cancel', value: null }, { label: 'Next', kind: 'primary', compute: () => ta.value.trim() || undefined }] });
    if (text) importText(text);
  }

  // Check areas on this page
  const deepSummary = () => (draft && draft.deepTheme
    ? `Auto-theming looked at ${deep.stats.elements} elements and adjusted ${deep.stats.bg} backgrounds, ${deep.stats.fg} text colours and ${deep.stats.bd} borders.`
    : 'Auto-theming is switched off for this theme.');
  function auditAreas() {
    const list = h('div', { class: 'list' });
    SECTIONS.forEach((def) => {
      const n = countOnPage(def);
      list.append(h('div', {}, h('span', {}, def.label), h('span', { class: n ? '' : 'none' }, n ? '✓ ' + n : 'none here')));
    });
    dialog({ title: 'Areas on this page', body: h('div', {}, h('p', {}, deepSummary()), h('p', {}, 'How many elements each area styles on ' + location.pathname + '. “none here” is normal for areas that live on other pages (browse, forums, profile…). Open those pages and run this again to check them.'), list),
      actions: [{ label: 'Close', kind: 'primary', value: true }] });
  }

  // Element picker
  const describe = (el) => {
    const cls = [...el.classList].filter((c) => /^[\w-]+$/.test(c) && !/^(?:sm|md|lg)$/.test(c)).slice(0, 4);
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cls.map((c) => '.' + c).join('');
  };
  function startPicker() {
    if (pickerActive) return;
    pickerActive = true;
    setOpen(false);
    const hl = h('div', { class: 'hl' }), tip = h('div', { class: 'tip' });
    const bar = h('div', { class: 'pickbar' }, 'Click an element to find its area. Esc cancels.');
    const cursor = document.createElement('style');
    cursor.textContent = 'html, html * { cursor: crosshair !important; }';
    ui.root.append(hl, tip, bar);
    document.documentElement.append(cursor);

    const BLOCK = ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart'];
    const targetOf = (e) => (e.target && e.target !== ui.host && e.target.nodeType === 1 ? e.target : null);
    const stop = (e) => { if (targetOf(e)) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); } };
    const onMove = (e) => {
      const el = targetOf(e);
      if (!el) { hl.style.display = tip.style.display = 'none'; return; }
      const r = el.getBoundingClientRect();
      Object.assign(hl.style, { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      tip.textContent = describe(el);
      Object.assign(tip.style, { display: 'block', left: clamp(r.left, 4, Math.max(4, innerWidth - 200)) + 'px', top: (r.top > 30 ? r.top - 26 : r.bottom + 4) + 'px' });
    };
    const finish = () => {
      pickerActive = false;
      document.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
      BLOCK.forEach((t) => document.removeEventListener(t, stop, true));
      hl.remove(); tip.remove(); bar.remove(); cursor.remove();
      setOpen(true);
    };
    function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); } }
    function onClick(e) {
      const el = targetOf(e);
      if (!el) return;
      stop(e); finish(); showPicked(el);
    }
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
    BLOCK.forEach((t) => document.addEventListener(t, stop, true));
  }

  function openArea(id) {
    ui.tab = 'sections';
    areaFilter.text = ''; areaFilter.changedOnly = false;
    openSections.add(id);
    renderTab();
    const det = ui.body.querySelector('details[data-area="' + id + '"]');
    if (det) { det.open = true; det.scrollIntoView({ block: 'center' }); }
  }
  async function showPicked(el) {
    const direct = [], inside = [];
    SECTIONS.forEach((def) => {
      const sels = allSelectors(def);
      if (!sels.length || !def.allow.length) return;
      try {
        const sel = sels.join(',');
        if (el.matches(sel)) direct.push(def);
        else if (el.closest(sel)) inside.push(def);
      } catch (e) { /* ignore a selector this browser rejects */ }
    });
    // Often the colour you see comes from a parent: find the element that actually paints the background.
    let painter = null;
    for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
      const c = parseCSSColor(getComputedStyle(p).backgroundColor);
      if (c && c.a > 0.02) { painter = p; break; }
    }
    let closeDlg = null;
    const chips = (defs) => h('div', { class: 'chips' }, defs.map((d) => h('button', { type: 'button', class: 'mini primary', onclick: () => closeDlg && closeDlg('area:' + d.id) }, d.label)));
    const fixes = painter ? h('div', {}, h('p', {}, 'Background comes from ', h('span', { class: 'mono' }, describe(painter)),
      ' (' + getComputedStyle(painter).backgroundColor + '). Recolour everything matching it:'),
      h('div', { class: 'chips' }, [['Page', 'bg'], ['Panel', 'surface'], ['Raised', 'surface2'], ['Accent', 'accent']].map(([label, v]) =>
        h('button', { type: 'button', class: 'mini', onclick: () => closeDlg && closeDlg('fix:' + v) }, label)))) : null;
    const tagged = el.getAttribute('data-dcts-bg') || el.getAttribute('data-dcts-fg') || el.hasAttribute('data-dcts-bd');
    const body = h('div', {}, h('p', {}, h('span', { class: 'mono' }, describe(el))),
      direct.length ? h('div', {}, h('p', {}, 'Styled directly by:'), chips(direct)) : h('p', {}, tagged ? 'No area covers this element, but auto-theming has adjusted it.' : 'No area covers this element, and auto-theming left it alone (it may be a brand colour or sit over an image).'),
      inside.length ? h('div', {}, h('p', {}, 'Sits inside:'), chips(inside)) : null, fixes);
    const act = await dialog({ title: 'Found it', body, ready: (c) => { closeDlg = c; },
      actions: [{ label: 'Close', value: null }, { label: 'Add a custom CSS rule', kind: 'primary', value: 'css' }] });
    if (typeof act === 'string' && act.startsWith('area:')) openArea(act.slice(5));
    else if (typeof act === 'string' && act.startsWith('fix:')) {
      const v = act.slice(4), sel = describe(painter);
      edit((d) => { d.customCSS = (d.customCSS ? d.customCSS.replace(/\s*$/, '\n\n') : '') + `${sel} {\n  background-color: var(--dcts-${v}) !important;\n  background-image: none !important;\n}\n`; });
      ui.tab = 'advanced'; renderTab(); toast('Rule added to Custom CSS.');
    } else if (act === 'css') {
      const sel = describe(el);
      edit((d) => { d.customCSS = (d.customCSS ? d.customCSS.replace(/\s*$/, '\n\n') : '') + sel + ' {\n  \n}\n'; });
      ui.tab = 'advanced'; renderTab();
    }
  }

  function tabWip() {
    return h('div', {}, h('h4', {}, 'Sitewide editor (work in progress)'),
      h('p', { class: 'hint' }, 'Click anything on the site to hide, move, resize or recolour it. Saving on the original or a ready-made theme creates a new theme for you.'),
      h('button', { type: 'button', class: 'primary', title: 'Alt+Shift+E', onclick: openEditor }, '✎ Edit page'));
  }

  // Header, tabs and chrome
  const EXPERT = [['custom', 'Colours'], ['sections', 'Areas'], ['layout', 'Layout'], ['advanced', 'Advanced']];
  const mainTab = () => (EXPERT.some(([id]) => id === ui.tab) ? 'custom' : ui.tab);
  function renderTab(keepScroll) {
    if (!ui.body) return;
    const top = keepScroll ? ui.body.scrollTop : 0;
    refreshers = [];
    ui.body.textContent = '';
    if (mainTab() === 'custom') ui.body.append(h('div', { class: 'row' }, EXPERT.map(([id, label]) =>
      h('button', { type: 'button', class: 'mini' + (ui.tab === id ? ' primary' : ''), onclick: () => { ui.tab = id; renderTab(); } }, label))));
    ui.body.append(({ theme: tabTheme, wip: tabWip, custom: tabCustom, sections: tabSections, layout: tabLayout, advanced: tabAdvanced })[ui.tab]());
    ui.body.scrollTop = top;
    [...ui.tabsEl.children].forEach((b) => { const on = b.dataset.tab === mainTab(); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    updateChrome();
  }

  function renderHead() {
    ui.head.textContent = '';
    ui.pal = null;
    const onCb = h('input', { type: 'checkbox', checked: enabled });
    onCb.addEventListener('change', () => { enabled = onCb.checked; GM_setValue(KEY_ENABLED, enabled); applyTheme(); applyEdits(); });
    ui.undoBtn = h('button', { type: 'button', class: 'mini', title: 'Undo (Ctrl+Z)', onclick: undo }, '↶ Undo');
    ui.redoBtn = h('button', { type: 'button', class: 'mini', title: 'Redo (Ctrl+Y)', onclick: redo }, '↷ Redo');
    ui.head.append(h('div', { class: 'bar2' }, h('label', { class: 'onoff' }, onCb, 'Enable theme'), h('span', { class: 'sp' }), ui.undoBtn, ui.redoBtn));
  }
  function renderAll() { renderHead(); renderTab(); }

  // Window position and dragging
  function applyPos() {
    const pos = readJSON(KEY_POS, null);
    const w = ui.win.style;
    w.left = w.right = w.top = w.bottom = '';
    if (pos && typeof pos.left === 'number') {
      w.left = clamp(pos.left, 0, Math.max(0, innerWidth - 120)) + 'px';
      w.top = clamp(pos.top, 0, Math.max(0, innerHeight - 60)) + 'px';
      w.bottom = 'auto';
    } else if (pos && pos.side === 'right') { w.right = '16px'; w.left = 'auto'; w.bottom = '68px'; }
  }
  function enableDrag(handle) {
    handle.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a')) return;
      const r = ui.win.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      handle.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const left = clamp(ev.clientX - dx, 0, innerWidth - 80), top = clamp(ev.clientY - dy, 0, innerHeight - 40);
        Object.assign(ui.win.style, { left: left + 'px', top: top + 'px', right: 'auto', bottom: 'auto' });
      };
      const up = () => {
        handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up);
        const b = ui.win.getBoundingClientRect();
        GM_setValue(KEY_POS, JSON.stringify({ left: Math.round(b.left), top: Math.round(b.top) }));
      };
      handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up);
    });
  }

  function setOpen(open) {
    ui.win.classList.toggle('open', open);
    ui.gear.setAttribute('aria-expanded', String(open));
    if (open) applyPos();
  }
  const toggleWindow = () => { if (ui.win) setOpen(!ui.win.classList.contains('open')); };

  function ensureNavButton() {
    const navLinks = [...document.querySelectorAll('.dc-nav-shell .nav a')];
    const collections = navLinks.find((a) => a.textContent.replace(/\s+/g, ' ').trim().toLowerCase() === 'collections')
      || navLinks.find((a) => (a.getAttribute('href') || '').includes('/torrent-lists/community'));
    const item = collections && collections.closest('li');
    const list = item && item.parentElement;
    if (!item || !list) return;
    let entry = document.getElementById(NAV_ENTRY_ID);
    if (!entry || entry.parentElement !== list) {
      if (entry) entry.remove();
      entry = document.createElement('li');
      item.after(entry);
    } else if (item.nextElementSibling !== entry) item.after(entry);
    entry.id = NAV_ENTRY_ID;
    entry.className = 'menu';
    let link = entry.querySelector('a');
    if (!link) { link = document.createElement('a'); entry.replaceChildren(link); }
    link.href = '#';
    link.style.setProperty('font-weight', '700', 'important');
    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '⚙';
    icon.style.marginRight = '4px';
    link.replaceChildren(icon, document.createTextNode('dc.theme'));
    link.title = 'Open dc.theme';
    link.setAttribute('role', 'button');
    link.setAttribute('aria-label', 'Open dc.theme');
    link.onclick = (event) => { event.preventDefault(); toggleWindow(); };
  }

  function buildUI() {
    const stale = document.getElementById('dcts-host');
    if (stale) { if (ui.host === stale) return; stale.remove(); } // a leftover from an old version or a saved page: rebuild
    ui.host = document.createElement('div');
    ui.host.id = 'dcts-host';
    ui.root = ui.host.attachShadow({ mode: 'open' });
    ui.themeStyle = h('style');
    ui.root.append(h('style', {}, UI_CSS), ui.themeStyle);

    ui.gear = h('button', { class: 'gear', type: 'button', title: 'dc.theme (Alt+Shift+T)', 'aria-label': 'Open dc.theme', 'aria-expanded': 'false', onclick: toggleWindow }, '⚙', h('span', { class: 'dot' }));
    ui.head = h('div');
    ui.tabsEl = h('div', { class: 'tabs', role: 'tablist' }, [['theme', 'Themes'], ['custom', 'Custom theme'], ['wip', '(WIP)']]
      .map(([id, label]) => h('button', { type: 'button', role: 'tab', 'data-tab': id, onclick: () => { ui.tab = id; renderTab(); } }, label)));
    ui.tabsEl.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const tabs = [...ui.tabsEl.children], i = tabs.findIndex((b) => b.dataset.tab === mainTab());
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      ui.tab = next.dataset.tab; renderTab(); next.focus();
    });
    ui.body = h('div', { class: 'body', role: 'tabpanel' });
    ui.status = h('div', { class: 'st', role: 'status' });
    ui.saveBtn = h('button', { type: 'button', class: 'ok', title: 'Keep these changes', onclick: save }, '✔ Save changes');
    ui.revertBtn = h('button', { type: 'button', class: 'no', title: 'Throw away unsaved changes', onclick: revert }, '✖ Discard');
    ui.cmpBtn = h('button', { type: 'button', class: 'cmp', title: 'Show the site without your theme (click again to switch back)', 'aria-pressed': 'false',
      onclick: () => { comparing = !comparing; applyTheme(); applyEdits(); updateChrome(); } }, '👁 Preview original');
    ui.foot = h('div', { class: 'ft' }, ui.status, ui.cmpBtn, ui.revertBtn, ui.saveBtn);
    ui.fileInput = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
    ui.fileInput.addEventListener('change', async () => {
      const f = ui.fileInput.files && ui.fileInput.files[0];
      ui.fileInput.value = '';
      if (!f) return;
      if (f.size > 2e6) { toast('That file is too large.'); return; }
      if (!(await confirmDiscard())) return;
      importText(await f.text());
    });

    const hd = h('div', { class: 'hd' }, h('div', { class: 'brand' },
      h('b', {}, 'dc.theme'),
      h('a', { class: 'discord', href: 'https://discord.com/users/879110873346605076', target: '_blank', rel: 'noopener noreferrer' }, 'my discord')),
      h('button', { type: 'button', title: 'Dock to the other side', 'aria-label': 'Dock to the other side', onclick: () => {
        const right = ui.win.style.right === '16px';
        GM_setValue(KEY_POS, JSON.stringify({ side: right ? 'left' : 'right' }));
        applyPos();
      } }, '⇄'),
      h('button', { type: 'button', title: 'Close', 'aria-label': 'Close', onclick: () => setOpen(false) }, '✕'));
    enableDrag(hd);

    ui.win = h('div', { class: 'win', role: 'region', 'aria-label': 'dc.theme' }, hd, ui.head, ui.tabsEl, ui.body, ui.foot, ui.fileInput);
    ui.win.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase(), t = e.target.tagName;
      if (t === 'INPUT' && e.target.type !== 'color' && e.target.type !== 'checkbox' && e.target.type !== 'range') return; // let text fields undo natively
      if (t === 'TEXTAREA') return;
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    });
    ui.root.append(ui.gear, ui.win);
    document.documentElement.appendChild(ui.host);
    ensureNavButton();
    applyPos();
    renderAll();
  }

  function init() {
    buildUI();
    document.addEventListener('keydown', (e) => {
      if (e.altKey && e.shiftKey && (e.key === 'T' || e.key === 't')) { e.preventDefault(); toggleWindow(); }
      else if (e.key === 'Escape' && !dialogs && !pickerActive && ui.win.classList.contains('open')) setOpen(false);
    });
    window.addEventListener('resize', () => { if (ui.win) applyPos(); });
    window.addEventListener('beforeunload', (e) => { if (dirty || (ed && ed.dirty)) { e.preventDefault(); e.returnValue = ''; } });
    if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand('Open dc.theme', toggleWindow);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // 11. Edit mode: click anything on the page, or pick it in the Explorer, and restyle it
  const KEY_EDITS = 'dcts_page_edits_v1';
  const EDIT_PROPS = [['background-color', 'Background', 'color'], ['color', 'Text colour', 'color'], ['border-color', 'Border', 'color'],
    ['font-size', 'Text size', 8, 48], ['width', 'Width', 20, 2000], ['height', 'Height', 20, 2000], ['padding', 'Inner spacing', 0, 60], ['border-radius', 'Corners', 0, 60]];
  // edits belong to the theme they were made on: { themes: { name: { scope: { selector: props } } } }
  const readEdits = () => {
    const stored = readJSON(KEY_EDITS, {});
    if (stored.themes) return stored;
    const moved = { themes: Object.keys(stored).length ? { [activeName]: stored } : {} }; // from 1.8 / 1.9
    GM_setValue(KEY_EDITS, JSON.stringify(moved));
    return moved;
  };
  let edits = readEdits();
  const themeEdits = () => edits.themes[activeName] || {};
  function carryEdits(from, to, keepOld) {
    edits = readEdits();
    if (edits.themes[from]) edits.themes[to] = clone(edits.themes[from]); else delete edits.themes[to];
    if (!keepOld) delete edits.themes[from];
    GM_setValue(KEY_EDITS, JSON.stringify(edits));
  }
  let ed = null; // open editor state
  const pageKey = () => location.pathname.replace(/\/+$/, '') || '/';
  const sectionKey = () => '/' + (location.pathname.split('/').filter(Boolean)[0] || '');
  const scopesNow = () => [...new Set(['*', sectionKey(), pageKey()])];
  function editCSS(all) {
    const out = [];
    const POSITIONS = ['relative', 'absolute', 'fixed', 'sticky'];
    for (const scope of scopesNow()) {
      for (const [sel, props] of Object.entries(all[scope] || {})) {
        if (/[{}<;]/.test(sel)) continue;
        const d = [], hov = [], inner = [];
        const col = (v) => cleanColor(v);
        let sized = false;
        if (props.opacity != null) d.push(`opacity: ${cssNum(props.opacity, 0, 100, 100) / 100}`);
        for (const [name, , type, max] of EDIT_PROPS) {
          if (props[name] == null) continue;
          if (type === 'color') {
            const c = col(props[name]); if (!c) continue;
            d.push(`${name}: ${c}`);
            if (name === 'background-color') { d.push('background-image: none'); inner.push('background-color: transparent', 'background-image: none'); }
            if (name === 'color') inner.push(`color: ${c}`);
          } else {
            const px = `${name}: ${cssNum(props[name], type, max, type)}px`;
            d.push(px);
            if (name === 'font-size') inner.push(px);
            if (name === 'width') { d.push('max-width: none', 'min-width: 0'); sized = true; }
            if (name === 'height') { d.push('max-height: none', 'min-height: 0'); sized = true; }
          }
        }
        if (sized) d.push('box-sizing: border-box'); // matches the drag preview
        if (props.x != null || props.y != null) d.push(`translate: ${cssNum(props.x, -4000, 4000, 0)}px ${cssNum(props.y, -20000, 20000, 0)}px`);
        // Visual resize is deliberately separate from width/height: CSS scale does not
        // change the element's layout footprint, so neighbouring page content won't reflow.
        if (props.scaleX != null || props.scaleY != null) {
          const sx = cssNum(props.scaleX, 0.05, 20, 1);
          const sy = cssNum(props.scaleY, 0.05, 20, 1);
          d.push(`scale: ${sx} ${sy}`, 'transform-origin: 0 0');
        }
        for (const [key, name] of [['mt', 'margin-top'], ['mr', 'margin-right'], ['mb', 'margin-bottom'], ['ml', 'margin-left']]) {
          if (props[key] != null) d.push(`${name}: ${cssNum(props[key], -20000, 20000, 0)}px`);
        }
        if (props.mb != null) d.push('flex: 0 0 auto');
        const pos = POSITIONS.includes(props.layerPosition) ? props.layerPosition : 'relative';
        if (props.z != null) {
          const z = cssNum(props.z, -2147483648, 2147483647, 0);
          if (props.layerMode === 'page' || props.layerMode === 'scroll') { // fixed stays on screen, absolute moves with the page
            d.push(`position: ${props.layerMode === 'page' ? 'fixed' : 'absolute'}`, `left: ${cssNum(props.layerLeft, -10000, 10000, 0)}px`, `top: ${cssNum(props.layerTop, -10000, 10000, 0)}px`, `z-index: ${z}`);
          } else d.push(`position: ${pos}`, `z-index: ${z}`);
        } else if (props.x != null || props.y != null || props.mb != null) d.push(`position: ${pos}`, 'z-index: 1000');
        if (props.block) d.push('display: inline-block'); // plain text and links can't be resized or moved otherwise
        if (props.hide) d.push('display: none'); // last, so it always wins
        if (props.still) { // no highlight on hover: hold the colours it had
          const s = props.still;
          for (const [name, v] of [['background-color', props['background-color'] || s.bg], ['color', props.color || s.fg], ['border-color', props['border-color'] || s.bd]]) if (col(v)) hov.push(`${name}: ${v}`);
          hov.push('filter: none', 'box-shadow: none', 'transform: none', 'text-decoration: none');
        } else {
          if (col(props.hoverBg)) hov.push(`background-color: ${props.hoverBg}`, 'background-image: none', 'filter: none');
          if (col(props.hoverText)) hov.push(`color: ${props.hoverText}`);
        }
        const boost = layout2On ? ':not(#dcts-g):not(#dcts-h):not(#dcts-i)' : '';
        const root = `html:not(#dcts-e):not(#dcts-f)${boost} ${sel}`;
        if (d.length) out.push(`${root} { ${imp(d)}; }`);
        // buttons, links and rows have inner layers that would otherwise paint over the new colour
        const kids = ':not(.iconify):not(img):not(svg):not(svg *):not(.torrent-meta-badge)';
        if (props.fill && inner.length) out.push(`${root} ${kids} { ${imp(inner)}; }`);
        if (hov.length) out.push(`${root}:hover { ${imp(hov)}; }`);
        if (hov.length && props.fill) out.push(`${root}:hover ${kids} { ${imp(['background-color: transparent', ...hov.filter((x) => x.startsWith('color'))])}; }`);
      }
    }
    return out.join('\n');
  }
  function applyEdits() {
    let tag = document.getElementById('dcts-edit-style');
    if (!tag) { tag = document.createElement('style'); tag.id = 'dcts-edit-style'; document.documentElement.appendChild(tag); }
    const css = editCSS(ed ? ed.draft : enabled && !comparing ? themeEdits() : {});
    if (tag.textContent !== css) tag.textContent = css;
  }

  const goodClasses = (el) => [...el.classList].filter((c) => /^[a-z][\w-]*$/i.test(c) && !/^(router-|active$|is-|has-)/.test(c)).slice(0, 3);
  function onePath(el) {
    const parts = [];
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (n.id && /^[a-z][\w-]*$/i.test(n.id)) return ['#' + n.id, ...parts].join(' > ');
      const named = likeSel(n);
      if (named && document.querySelectorAll(named).length === 1) return [named, ...parts].join(' > ');
      const same = [...n.parentElement.children].filter((s) => s.tagName === n.tagName);
      parts.unshift(n.tagName.toLowerCase() + (same.length > 1 ? `:nth-of-type(${same.indexOf(n) + 1})` : ''));
    }
    return ['body', ...parts].join(' > ');
  }
  const likeSel = (el) => (goodClasses(el).length ? el.tagName.toLowerCase() + goodClasses(el).map((c) => '.' + c).join('') : null);
  const scopeKey = () => (ed.scope === 'all' ? '*' : ed.scope === 'section' ? sectionKey() : pageKey());
  const target = () => {
    const like = ed.all && likeSel(ed.el);
    return like ? ['*', like] : [scopeKey(), onePath(ed.el)];
  };
  const TAG_NAMES = { a: 'Link', button: 'Button', img: 'Image', table: 'Table', tr: 'Row', td: 'Cell', th: 'Column title', thead: 'Table header', tbody: 'Table rows', ul: 'List', ol: 'List', li: 'List item', nav: 'Menu', header: 'Header', footer: 'Footer', input: 'Text box', p: 'Paragraph', span: 'Text', h1: 'Title', h2: 'Title', h3: 'Title', h4: 'Title' };
  function friendly(el) {
    const area = SECTIONS.find((s) => s.box.length && s.id !== 'buttons' && el.matches(s.box.join(',')));
    const head = el.querySelector(':scope > .panel-heading, :scope > header, :scope > h1, :scope > h2, :scope > h3, :scope > h4');
    let text = (head || el.querySelector('.panel-heading, h1, h2, h3, h4') || (el.children.length && !el.matches('a, button') ? { textContent: '' } : el)).textContent.replace(/\s+/g, ' ').trim();
    if (text.length > 24) text = text.slice(0, 23) + '…';
    const kind = TAG_NAMES[el.tagName.toLowerCase()] || (area ? area.label.split(' (')[0] : 'Box');
    return text ? `${kind}: ${text}` : kind;
  }
  const kidsOf = (el) => [...el.children].filter((k) => !/^(SCRIPT|STYLE|SVG|BR|TEMPLATE|NOSCRIPT)$/i.test(k.tagName) && !k.id.startsWith('dcts-'));
  const unwrap = (el) => { while (!ed.everything && kidsOf(el).length === 1 && el.tagName === 'DIV') el = kidsOf(el)[0]; return el; };

  // Dragging uses translate for movement. Corner resizing changes the real width/height (so text
  // keeps its size and reflows), then negative/positive margins cancel the size change, so the
  // element takes up the same space as before and nothing around it moves.
  // Table rows and cells ignore margins, so they still resize with CSS scale.
  const followerOf = (el) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      for (let s = n.nextElementSibling; s; s = s.nextElementSibling) {
        const c = getComputedStyle(s);
        if (c.display !== 'none' && !/^(?:absolute|fixed)$/.test(c.position) && !s.id.startsWith('dcts-')) return s;
      }
    }
    return null;
  };
  function startDrag(e, sx, sy) {
    const el = ed.el;
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    const grip = e.currentTarget, now = propsNow();
    const x0 = Number(now.x) || 0, y0 = Number(now.y) || 0;
    const sx0 = cssNum(now.scaleX, 0.05, 20, 1), sy0 = cssNum(now.scaleY, 0.05, 20, 1);
    const px = e.clientX, py = e.clientY;
    const before = el.getAttribute('style');
    const cs = getComputedStyle(el);
    const resizing = !!(sx || sy);
    const sizing = resizing && !/^table-/.test(cs.display); // real resize
    if (sizing) el.style.setProperty('scale', 'none', 'important'); // drop an earlier visual scale before measuring
    const r = el.getBoundingClientRect();
    const block = cs.display === 'inline';
    const nativePos = now.layerPosition || (cs.position === 'static' ? 'relative' : cs.position);
    const page = now.z != null && (now.layerMode === 'page' || now.layerMode === 'scroll');
    const m0 = { t: parseFloat(cs.marginTop) || 0, r: parseFloat(cs.marginRight) || 0, b: parseFloat(cs.marginBottom) || 0, l: parseFloat(cs.marginLeft) || 0 };
    const set = (k, v) => el.style.setProperty(k, v, 'important');
    let result = null, latest = null, frame = 0;
    const snap = (n) => Math.round(n / ed.grid.size) * ed.grid.size;
    const guides = { v: ed.root.querySelector('.guide-v'), h: ed.root.querySelector('.guide-h') };
    const hideGuides = () => { guides.v.style.display = 'none'; guides.h.style.display = 'none'; };
    editDragging = true;
    if (block) set('display', 'inline-block');
    if (page) { set('position', now.layerMode === 'page' ? 'fixed' : 'absolute'); set('left', (now.layerLeft || 0) + 'px'); set('top', (now.layerTop || 0) + 'px'); }
    else set('position', nativePos);
    set('z-index', String(now.z != null ? now.z : 1000));
    set('translate', `${x0}px ${y0}px`);
    set('transform-origin', '0 0');
    set('transition', 'none');
    if (!sizing) set('scale', `${sx0} ${sy0}`);
    const follower = sizing && !page ? followerOf(el) : null;
    const followerTop = () => follower.getBoundingClientRect().top + window.scrollY;
    const top0 = follower ? followerTop() : 0;
    if (sizing) { set('box-sizing', 'border-box'); set('max-width', 'none'); set('min-width', '0'); set('max-height', 'none'); set('min-height', '0'); }
    grip.setPointerCapture(e.pointerId);
    const paint = () => {
      frame = 0;
      if (!latest) return;
      hideGuides();
      const dx = latest.x - px, dy = latest.y - py;
      let visualW = r.width, visualH = r.height;
      if (!resizing) result = { x: Math.round(x0 + dx), y: Math.round(y0 + dy) };
      else if (sizing) {
        let w = Math.round(clamp(r.width + dx * sx, 20, 2000)), ht = Math.round(clamp(r.height + dy * sy, 20, 2000));
        if (ed.grid.snap) { w = Math.max(20, snap(w)); ht = Math.max(20, snap(ht)); }
        result = { width: w, height: ht, mt: m0.t, ml: m0.l, mr: m0.r + r.width - w, mb: m0.b + r.height - ht };
        if (sx < 0) result.x = Math.round(x0 + r.width - w); // keep the opposite edge where it was
        if (sy < 0) result.y = Math.round(y0 + r.height - ht);
        set('width', w + 'px'); set('height', ht + 'px'); set('flex', '0 0 auto');
        set('margin-top', result.mt + 'px'); set('margin-left', result.ml + 'px');
        set('margin-right', result.mr + 'px'); set('margin-bottom', result.mb + 'px');
        // collapsing margins can leave a few px over: measure what follows and correct it
        for (let i = 0; follower && i < 3; i++) {
          const off = followerTop() - top0;
          if (Math.abs(off) < 0.5) break;
          result.mb -= off;
          set('margin-bottom', result.mb + 'px');
        }
        visualW = w; visualH = ht;
      } else {
        const factorX = Math.max(0.05, (r.width + dx * sx) / Math.max(1, r.width));
        const factorY = Math.max(0.05, (r.height + dy * sy) / Math.max(1, r.height));
        const snapScale = (v) => cssNum(Number((ed.grid.snap ? Math.round(v * 100 / ed.grid.size) * ed.grid.size / 100 : v).toFixed(3)), 0.05, 20, 1);
        result = { scaleX: snapScale(sx0 * factorX), scaleY: snapScale(sy0 * factorY) };
        const fx = result.scaleX / sx0, fy = result.scaleY / sy0;
        if (sx < 0) result.x = Math.round(x0 + r.width * (1 - fx));
        if (sy < 0) result.y = Math.round(y0 + r.height * (1 - fy));
        set('scale', `${result.scaleX} ${result.scaleY}`);
        visualW = r.width * fx;
        visualH = r.height * fy;
      }
      let tx = result.x != null ? result.x : x0, ty = result.y != null ? result.y : y0;
      let left = r.left - x0 + tx, top = r.top - y0 + ty;
      if (ed.grid.snap && !resizing) {
        const nl = snap(left), nt = snap(top);
        tx += nl - left; ty += nt - top; left = nl; top = nt;
        result.x = Math.round(tx); result.y = Math.round(ty);
      }
      if (ed.grid.guides && !resizing && ed.el.parentElement) {
        const parent = ed.el.parentElement;
        const candidates = [...parent.children].filter((c) => c !== ed.el && c !== ed.host && !c.closest(OWN_HOSTS));
        const threshold = 6;
        let xDiff = threshold + 1, yDiff = threshold + 1, guideX = null, guideY = null;
        for (const c of candidates) {
          const cr = c.getBoundingClientRect();
          if (!cr.width && !cr.height) continue;
          for (const a of [left, left + visualW / 2, left + visualW]) for (const b of [cr.left, cr.left + cr.width / 2, cr.left + cr.width]) {
            const d = b - a; if (Math.abs(d) < Math.abs(xDiff) && Math.abs(d) <= threshold) { xDiff = d; guideX = b; }
          }
          for (const a of [top, top + visualH / 2, top + visualH]) for (const b of [cr.top, cr.top + cr.height / 2, cr.top + cr.height]) {
            const d = b - a; if (Math.abs(d) < Math.abs(yDiff) && Math.abs(d) <= threshold) { yDiff = d; guideY = b; }
          }
        }
        if (guideX != null) { tx += xDiff; left += xDiff; result.x = Math.round(tx); guides.v.style.cssText = `display:block;left:${guideX}px;top:0px;height:100vh`; }
        if (guideY != null) { ty += yDiff; top += yDiff; result.y = Math.round(ty); guides.h.style.cssText = `display:block;top:${guideY}px;left:0px;width:100vw`; }
      }
      set('translate', `${tx}px ${ty}px`);
      Object.assign(ed.hl.style, { display: 'block', left: left + 'px', top: top + 'px', width: visualW + 'px', height: visualH + 'px' });
    };
    const move = (ev) => { latest = { x: ev.clientX, y: ev.clientY }; if (!frame) frame = requestAnimationFrame(paint); };
    const up = () => {
      grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
      if (frame) { cancelAnimationFrame(frame); paint(); }
      hideGuides();
      if (before == null) el.removeAttribute('style'); else el.setAttribute('style', before);
      setTimeout(() => { editDragging = false; }, 0);
      if (!result) { outline(ed.el); return; }
      change(() => {
        const [scope, sel] = target();
        const rules = ed.draft[scope] || (ed.draft[scope] = {});
        const p = rules[sel] = Object.assign(rules[sel] || {}, result, block ? { block: true } : {}, el.matches(CONTROLS) ? { fill: true } : {});
        if (sizing) { delete p.scaleX; delete p.scaleY; }
        if (!page && p.layerPosition == null) p.layerPosition = nativePos;
      });
    };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  }
  function putBack() {
    change(() => {
      const [scope, sel] = target(), props = (ed.draft[scope] || {})[sel];
      if (!props) return;
      ['x', 'y', 'width', 'height', 'scaleX', 'scaleY', 'block', 'mt', 'mr', 'mb', 'ml'].forEach((k) => delete props[k]);
      if (props.z == null) delete props.layerPosition;
      if (Object.keys(props).every((k) => k === 'fill')) delete ed.draft[scope][sel];
    });
  }
  function outline(el) {
    ed.hl.classList.toggle('picked', !!el && el === ed.el);
    const r = el && el.getBoundingClientRect();
    Object.assign(ed.hl.style, r && r.width ? { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' } : { display: 'none' });
  }
  function change(fn) {
    ed.undo.push(JSON.stringify(ed.draft));
    fn(); ed.dirty = true; applyEdits(); drawEditor(); outline(ed.el);
  }
  function setProp(name, value) {
    change(() => {
      const [scope, sel] = target();
      const rules = ed.draft[scope] || (ed.draft[scope] = {});
      const props = rules[sel] || (rules[sel] = {});
      if (value == null) delete props[name]; else props[name] = value;
      if (name === 'width' || name === 'height') ['mt', 'mr', 'mb', 'ml'].forEach((k) => delete props[k]);
      if (ed.el.matches(CONTROLS)) props.fill = true;
      if (Object.keys(props).every((k) => ['fill', 'block', 'layerPosition'].includes(k))) delete rules[sel];
    });
  }
  const CONTROLS = 'a, button, [role="button"], tr, td, th, .torrent-meta-badge, .label';
  const hexNow = (el, name) => { const c = parseCSSColor(getComputedStyle(el).getPropertyValue(name)); return c && c.a > 0.02 ? toHex([c.r, c.g, c.b]) : ''; };
  const propsNow = () => { const [scope, sel] = target(); return (ed.draft[scope] || {})[sel] || {}; };
  const OWN_HOSTS = '#dcts-host, #dcts-edit, #dcts-profile-music, #dcts-konami, #dcts-konami-invaders';
  function select(el) {
    ed.el = el;
    const path = onePath(el), like = likeSel(el);
    const has = (key) => !!(ed.draft[key] || {})[path];
    ed.all = !!like && !!(ed.draft['*'] || {})[like] && !has(pageKey()) && !has(sectionKey());
    ed.scope = has(pageKey()) && pageKey() !== sectionKey() ? 'page' : has(sectionKey()) ? 'section'
      : has('*') || !path.includes(':nth-of-type') ? 'all' : 'section';
    if (!ed.everything && el.tagName === 'DIV' && kidsOf(el).length === 1) { ed.everything = true; ed.everythingBox.checked = true; } // otherwise it's hidden from the list
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) ed.open.add(p);
    drawEditor(); outline(el);
    const row = ed.root.querySelector('[aria-selected="true"]');
    if (row) row.scrollIntoView({ block: 'nearest' });
  }
  const hiddenByYou = () => scopesNow().flatMap((s) => Object.entries(ed.draft[s] || {}).filter(([, p]) => p.hide).map(([sel]) => sel)).join(',') || 'dcts-none';
  const isHiddenByYou = (el) => { try { return el.matches(hiddenByYou()); } catch (_) { return false; } };
  function treeRows(el, depth, out) {
    for (let kid of kidsOf(el)) {
      kid = unwrap(kid);
      // leave out things the site keeps hidden, so only what you can see is listed
      const gone = getComputedStyle(kid).display === 'none';
      if (!ed.everything && gone && !isHiddenByYou(kid)) continue;
      const kids = kidsOf(kid);
      const open = ed.open.has(kid); // no forced-open, so selected branches can be collapsed
      out.push(h('div', { class: 'row', 'aria-selected': String(kid === ed.el), style: `padding-left:${depth * 12 + 4}px`,
        onmouseenter: () => outline(kid), onmouseleave: () => outline(ed.el), onclick: () => select(kid) },
      h('span', { class: 'arrow', onclick: (e) => { e.stopPropagation(); if (open) ed.open.delete(kid); else ed.open.add(kid); drawEditor(); } }, kids.length ? (open ? '▾' : '▸') : ''),
      h('span', { class: 'name' }, friendly(kid)),
      gone ? h('span', {}, '🚫') : null));
      if (open && depth < 30) treeRows(kid, depth + 1, out);
    }
    return out;
  }
  function scopePicker() {
    const first = sectionKey();
    const options = [['all', 'Every page'], ['section', 'All ' + first + ' pages']];
    if (pageKey() !== first) options.push(['page', 'Only this page']);
    const select = h('select', {}, options.map(([v, l]) => h('option', { value: v }, l)));
    select.value = ed.scope;
    select.addEventListener('change', () => change(() => {
      const [from, sel] = target();
      ed.scope = select.value;
      const [to] = target(), props = (ed.draft[from] || {})[sel];
      if (props && to !== from) { (ed.draft[to] || (ed.draft[to] = {}))[sel] = props; delete ed.draft[from][sel]; }
    }));
    return h('label', {}, h('span', {}, 'Applies to'), select);
  }
  function propPanel() {
    if (!ed.el) return h('p', {}, 'Click something on the page or in the list.');
    const now = propsNow(), cs = getComputedStyle(ed.el), like = likeSel(ed.el);
    const check = (label, on, fn) => { const c = h('input', { type: 'checkbox', checked: on }); c.addEventListener('change', () => fn(c.checked)); return h('label', {}, c, label); };
    const reset = (key) => (now[key] != null ? h('button', { title: 'Reset', onclick: () => setProp(key, null) }, '↺') : null);
    const setLayer = (value) => {
      change(() => {
        const [scope, sel] = target();
        const rules = ed.draft[scope] || (ed.draft[scope] = {});
        const props = rules[sel] || (rules[sel] = {});
        if (value == null) { ['z', 'layerMode', 'layerLeft', 'layerTop'].forEach((k) => delete props[k]); return; }
        props.z = cssNum(value, -2147483648, 2147483647, 0);
        if (props.layerPosition == null) { const pos = getComputedStyle(ed.el).position; props.layerPosition = pos === 'static' ? 'relative' : pos; }
      });
    };
    // mode: 'scroll' = lifted but moves with the page, 'page' = lifted and stays on screen, null = back to normal
    const setLift = (mode) => {
      const el = ed.el, seen = el.getBoundingClientRect(); // where it is now, before anything changes
      change(() => {
        const [scope, sel] = target();
        const rules = ed.draft[scope] || (ed.draft[scope] = {});
        const props = rules[sel] || (rules[sel] = {});
        const wasLifted = !!props.layerMode;
        ['layerMode', 'layerLeft', 'layerTop'].forEach((k) => delete props[k]);
        if (!mode) return;
        applyEdits(); // measure against the element's normal place
        const cs = getComputedStyle(el), box = mode === 'scroll' ? el.offsetParent : null;
        let left = seen.left, top = seen.top;
        if (mode === 'scroll') {
          if (box && box !== document.body && box !== document.documentElement) {
            const b = box.getBoundingClientRect();
            left -= b.left + box.clientLeft - box.scrollLeft; top -= b.top + box.clientTop - box.scrollTop;
          } else { left += window.scrollX; top += window.scrollY; }
        }
        props.layerMode = mode;
        props.layerLeft = Math.round(left - (props.x || 0) - (parseFloat(cs.marginLeft) || 0)); // the translate is applied on top
        props.layerTop = Math.round(top - (props.y || 0) - (parseFloat(cs.marginTop) || 0));
        props.z = props.z != null && wasLifted ? props.z : 999;
      });
    };
    const followsScreen = now.layerMode === 'page' || (!now.layerMode && /^(?:fixed|sticky)$/.test(cs.position));
    const setScrolling = (value) => {
      if (value === 'screen') { setLift('page'); return; }
      if (now.layerMode === 'page') { setLift('scroll'); return; }
      change(() => { // something the site itself pins to the screen
        const [scope, sel] = target();
        const rules = ed.draft[scope] || (ed.draft[scope] = {});
        const props = rules[sel] || (rules[sel] = {});
        props.layerPosition = 'relative';
        if (props.z == null) props.z = 1;
      });
    };
    const scrolling = h('select', {}, h('option', { value: 'page' }, 'Moves with the page'), h('option', { value: 'screen' }, 'Stays on screen'));
    scrolling.value = followsScreen ? 'screen' : 'page';
    scrolling.addEventListener('change', () => setScrolling(scrolling.value));
    const colour = (label, key, from) => {
      const input = h('input', { type: 'color', value: now[key] || hexNow(ed.el, from) || '#000000' });
      input.addEventListener('change', () => setProp(key, input.value)); // on release, so no lag
      return h('label', {}, h('span', {}, label), input, reset(key));
    };
    const size = ([name, label, type, max]) => {
      const input = h('input', { type: 'number', min: type, max, value: now[name] != null ? now[name] : Math.round(parseFloat(cs.getPropertyValue(name)) || type) });
      input.addEventListener('change', () => setProp(name, cssNum(input.value, type, max, type)));
      return h('label', {}, h('span', {}, label), input, reset(name));
    };
    const group = (title, ...kids) => h('details', { open: !ed.closed.has(title), ontoggle: (e) => { if (!ed) return; if (e.target.open) ed.closed.delete(title); else ed.closed.add(title); } }, h('summary', {}, title), ...kids);
    return h('div', {}, h('b', {}, friendly(ed.el)),
      like ? check(`Change all like this (${document.querySelectorAll(like).length})`, ed.all, (v) => { ed.all = v; drawEditor(); }) : null,
      ed.all && like ? null : scopePicker(),
      h('p', {}, 'Drag the ✥ to move it, or a corner dot to resize.'),
      ['x', 'y', 'width', 'height', 'scaleX', 'scaleY'].some((k) => now[k] != null) ? h('button', { onclick: putBack }, 'Reset position and size') : null,
      h('p', { class: 'hint' }, 'Corner dots change the real width and height, and nearby content stays in place. Table rows and cells are scaled instead.'),
      check('Hide it', !!now.hide, (v) => setProp('hide', v || null)),
      group('Transparency',
        h('label', {}, h('span', {}, 'Opacity'), h('input', {
          type: 'range', min: 0, max: 100, step: 1,
          value: now.opacity != null ? now.opacity : 100,
          onchange: (e) => setProp('opacity', cssNum(e.target.value, 0, 100, 100))
        }), h('span', {}, `${now.opacity != null ? now.opacity : 100}%`)),
        h('button', { onclick: () => setProp('opacity', null) }, 'Reset opacity')),
      group('Colours', colour('Background', 'background-color', 'background-color'), colour('Text', 'color', 'color'), colour('Border', 'border-color', 'border-top-color')),
      group('When the mouse is over it',
        check('No highlight at all', !!now.still, (v) => setProp('still', v ? { bg: hexNow(ed.el, 'background-color'), fg: hexNow(ed.el, 'color'), bd: hexNow(ed.el, 'border-top-color') } : null)),
        now.still ? null : [colour('Background', 'hoverBg', 'background-color'), colour('Text', 'hoverText', 'color')]),
      group('Size', EDIT_PROPS.filter((p) => p[2] !== 'color').map(size)),
      group('Layer',
        h('label', {}, h('span', {}, 'Z-index'), h('input', {
          type: 'number', min: -2147483648, max: 2147483647,
          value: now.z != null ? now.z : Math.round(parseFloat(cs.getPropertyValue('z-index')) || 0),
          onchange: (e) => setLayer(cssNum(e.target.value, -2147483648, 2147483647, 0))
        }), now.z != null ? h('button', { title: 'Reset', onclick: () => setLayer(null) }, '↺') : null),
        h('div', { class: 'layer-actions' },
          h('button', { onclick: () => setLayer(999) }, 'Bring to front'),
          h('button', { onclick: () => setLayer(-2147483648) }, 'Send to back')),
        h('div', { class: 'layer-actions' },
          h('button', { onclick: () => setLift(now.layerMode ? null : 'scroll') }, now.layerMode ? 'Use normal stacking' : 'Lift above page')),
        h('label', {}, h('span', {}, 'When scrolling'), scrolling)));
  }
  function drawEditor() {
    const tree = ed.root.querySelector('.tree'), top = tree.scrollTop;
    tree.replaceChildren(...treeRows(document.body, 0, []));
    tree.scrollTop = top;
    ed.root.querySelector('.props').replaceChildren(propPanel());
    ed.root.querySelector('.undo').disabled = !ed.undo.length;
  }
  function closeEditor(save, switching) {
    if (!save && ed.dirty && !window.confirm('Leave Edit mode and lose unsaved changes?')) return;
    const { theme, draft: mine, dirty: changed, host, onClick, follow, stop, stopEvents } = ed;
    document.removeEventListener('click', onClick, true);
    stopEvents.forEach((t) => document.removeEventListener(t, stop, true));
    document.removeEventListener('scroll', follow, true);
    window.removeEventListener('resize', follow);
    host.remove(); ed = null;
    let made = null;
    if (save && changed) {
      let name = theme;
      if (theme === LOCKED || isBuiltinName(theme)) {
        name = made = uniqueIn(presets, theme === LOCKED ? 'My theme' : presetBaseName(theme) + ' (mine)');
        const base = clone(presets[theme]);
        commit((p) => { p[name] = normalize(base); });
      }
      edits = readEdits();
      // drop empty rules so they are not saved
      for (const scope of Object.keys(mine)) {
        for (const s of Object.keys(mine[scope])) if (!Object.keys(mine[scope][s]).length) delete mine[scope][s];
        if (!Object.keys(mine[scope]).length) delete mine[scope];
      }
      if (Object.keys(mine).length) edits.themes[name] = mine; else delete edits.themes[name];
      if (made) delete edits.themes[theme]; // the ready-made one stays clean
      GM_setValue(KEY_EDITS, JSON.stringify(edits));
    }
    if (made && !switching) {
      activeName = made; GM_setValue(KEY_ACTIVE, made);
      loadDraft(); applyTheme(); ui.tab = 'theme'; renderAll(); setOpen(true);
      toast('Saved as a new theme: “' + made + '”');
    }
    applyEdits();
  }
  function openEditor() {
    if (ed) return;
    setOpen(false);
    const host = h('div', { id: 'dcts-edit' }), root = host.attachShadow({ mode: 'open' }), hl = h('div', { class: 'hl' });
    ed = { host, root, hl, el: null, all: false, everything: false, open: new Set(), closed: new Set(['Size']), undo: [], dirty: false, theme: activeName, draft: clone(themeEdits()),
      grid: { enabled: false, snap: false, guides: true, size: 8 } };
    const everything = h('input', { type: 'checkbox' });
    everything.addEventListener('change', () => { ed.everything = everything.checked; drawEditor(); });
    ed.everythingBox = everything;
    const gridEnabled = h('input', { type: 'checkbox' });
    const snapGrid = h('input', { type: 'checkbox' });
    const alignmentGuides = h('input', { type: 'checkbox', checked: true });
    const gridSize = h('input', { type: 'number', min: 2, max: 200, value: 8 });
    const gridOverlay = h('div', { class: 'grid-overlay' });
    ed.gridOverlay = gridOverlay;
    gridEnabled.addEventListener('change', () => { ed.grid.enabled = gridEnabled.checked; gridOverlay.classList.toggle('enabled', ed.grid.enabled); });
    snapGrid.addEventListener('change', () => { ed.grid.snap = snapGrid.checked; });
    alignmentGuides.addEventListener('change', () => { ed.grid.guides = alignmentGuides.checked; });
    gridSize.addEventListener('change', () => {
      ed.grid.size = cssNum(gridSize.value, 2, 200, 8);
      gridSize.value = ed.grid.size;
      gridOverlay.style.setProperty('--grid-size', ed.grid.size + 'px');
    });
    gridOverlay.style.setProperty('--grid-size', ed.grid.size + 'px');
    const side = h('div', { class: 'side' });
    side.append(h('div', { class: 'bar' }, h('b', {}, 'Explorer'),
      h('button', { title: 'Move to other side', onclick: () => side.classList.toggle('left') }, '⇄'),
      h('button', { onclick: () => closeEditor(false) }, '✕')),
    h('label', {}, everything, 'Show everything'),
    h('details', { open: true }, h('summary', {}, 'Grid & alignment'),
      h('label', {}, gridEnabled, 'Show grid'), h('label', {}, snapGrid, 'Snap dragging to grid'),
      h('label', {}, alignmentGuides, 'Show alignment guides'), h('label', {}, h('span', {}, 'Grid size'), gridSize)),
    h('div', { class: 'tree' }), h('div', { class: 'props' }),
    h('div', { class: 'bar' },
      h('button', { class: 'undo', onclick: () => { ed.draft = JSON.parse(ed.undo.pop()); ed.dirty = true; applyEdits(); drawEditor(); outline(ed.el); } }, '↶ Undo'),
      h('button', { onclick: () => { if (window.confirm('Remove all edits for this page and all “like this” edits?')) change(() => { scopesNow().forEach((key) => delete ed.draft[key]); }); } }, 'Reset page'),
      h('button', { class: 'save', onclick: () => closeEditor(true) }, 'Save & exit')));
    root.append(h('style', {}, `
      .side { position: fixed; top: 0; right: 0; bottom: 0; width: 290px; max-width: 80vw; display: flex; flex-direction: column; gap: 6px; padding: 8px; box-sizing: border-box;
        background: #1e1f24; color: #e8e8ee; font: 12px/1.4 system-ui, sans-serif; z-index: 2147483647; box-shadow: 0 0 18px #0009; }
      .side.left { right: auto; left: 0; }
      .bar { display: flex; gap: 6px; align-items: center; } .bar b { flex: 1; font-size: 14px; }
      .tree { flex: 1; overflow: auto; background: #15161a; border-radius: 5px; min-height: 100px; }
      .row { display: flex; gap: 4px; padding: 2px 4px; cursor: pointer; white-space: nowrap; } .row:hover { background: #2d3040; }
      .row[aria-selected="true"] { background: #2457c5; } .arrow { width: 12px; flex: none; } .name { flex: 1; overflow: hidden; text-overflow: ellipsis; }
      .props { max-height: 45%; overflow: auto; } label { display: flex; gap: 6px; align-items: center; margin-top: 5px; } label span { flex: 1; }
      details { margin: 2px 0; } details > label { margin-left: 6px; } details input[type=number] { width: 58px; }
      .layer-actions { display: flex; gap: 5px; margin-top: 6px; } .layer-actions button { flex: 1; }
      input[type=range] { min-width: 100px; }
      input[type=number] { width: 70px; background: #15161a; color: inherit; border: 1px solid #555; border-radius: 4px; }
      button { background: #353844; color: #fff; border: 0; border-radius: 4px; padding: 5px 9px; cursor: pointer; } button:disabled { opacity: .4; }
      .save { background: #23864f; margin-left: auto; }
      summary { cursor: pointer; margin-top: 8px; font-weight: 600; }
      .grip { position: absolute; display: none; width: 14px; height: 14px; box-sizing: border-box; border-radius: 50%; background: #fff; border: 3px solid #3d8bff; pointer-events: auto; touch-action: none; }
      .picked .grip { display: block; }
      .grip.mid { left: calc(50% - 14px); top: calc(50% - 14px); width: 28px; height: 28px; border-width: 2px; color: #1c4fb0; font: 17px/22px system-ui; text-align: center; cursor: move; }
      .grid-overlay { --grid-size: 8px; position: fixed; inset: 0; pointer-events: none; display: none; z-index: 2147483645;
        background-image: linear-gradient(to right, #ffffff22 1px, transparent 1px), linear-gradient(to bottom, #ffffff22 1px, transparent 1px);
        background-size: var(--grid-size) var(--grid-size); }
      .grid-overlay.enabled { display: block; }
      .guide-v, .guide-h { position: fixed; pointer-events: none; display: none; z-index: 2147483646; background: #ff4dca; box-shadow: 0 0 0 1px #0008; }
      .guide-v { width: 1px; } .guide-h { height: 1px; }
      .hl { position: fixed; pointer-events: none; display: none; border: 2px dashed #3d8bff; z-index: 2147483646; }`),
      gridOverlay, h('div', { class: 'guide-v' }), h('div', { class: 'guide-h' }), hl, side);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      hl.append(h('div', { class: 'grip', style: `${sx < 0 ? 'left' : 'right'}:-8px;${sy < 0 ? 'top' : 'bottom'}:-8px;cursor:${sx === sy ? 'nwse' : 'nesw'}-resize`, onpointerdown: (e) => startDrag(e, sx, sy) }));
    }
    hl.append(h('div', { class: 'grip mid', title: 'Drag to move', onpointerdown: (e) => startDrag(e, 0, 0) }, '✥'));
    ed.follow = () => outline(ed.el);
    document.addEventListener('scroll', ed.follow, true);
    window.addEventListener('resize', ed.follow);
    document.documentElement.appendChild(host);
    // Ignore the editor itself and other script widgets (the dc.theme gear, music box, …) so they can't be picked.
    const clickable = (e) => e.target instanceof Element && e.target !== host && e.target !== document.body
      && e.target !== document.documentElement && !e.target.closest(OWN_HOSTS);
    ed.onClick = (e) => {
      if (!clickable(e)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const hit = e.target.closest('svg') ? e.target.closest('svg').parentElement : e.target;
      select(hit.closest('a, button, [role="button"]') || hit);
    };
    ed.stop = (e) => { if (clickable(e)) { e.preventDefault(); e.stopImmediatePropagation(); } };
    ed.stopEvents = ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'auxclick', 'dblclick', 'submit'];
    ed.stopEvents.forEach((t) => document.addEventListener(t, ed.stop, true));
    document.addEventListener('click', ed.onClick, true);
    drawEditor();
  }
  document.addEventListener('keydown', (e) => { if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'e') { e.preventDefault(); if (ed) closeEditor(false); else openEditor(); } });
  applyEdits();
  // The site changes page without reloading: react when the address changes.
  let lastPath = location.pathname;
  const onRoute = () => {
    if (!document.getElementById('dcts-edit-style')) applyEdits();
    if (location.pathname === lastPath) return;
    lastPath = location.pathname;
    syncDoomEasterEgg(); scheduleProfileMusicSync(); applyEdits();
    if (ed) { ed.el = null; drawEditor(); outline(null); }
  };
  new MutationObserver(onRoute).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('popstate', onRoute);
  if (window.navigation) window.navigation.addEventListener('currententrychange', onRoute);

  // 10. Sync between tabs
  if (typeof GM_addValueChangeListener === 'function') {
    const resync = (n, o, v, remote) => {
      if (!remote) return;
      if (n === KEY_LAYOUT || n === KEY_LAYOUT2) {
        layoutOn = GM_getValue(KEY_LAYOUT, false) === true;
        layout2On = GM_getValue(KEY_LAYOUT2, false) === true;
        applyTheme(); applyEdits();
        if (ui.win) renderTab(true);
        return;
      }
      if (n === KEY_CHRISTMAS) {
        christmasVisible = GM_getValue(KEY_CHRISTMAS, true) !== false;
        applyTheme();
        if (ui.win) renderTab(true);
        return;
      }
      if (dirty) { staleRemote = true; toast('Another tab changed your themes. Save or revert here to pick them up.'); return; }
      presets = loadPresets().presets;
      activeName = GM_getValue(KEY_ACTIVE, LOCKED);
      if (!presets[activeName]) activeName = LOCKED;
      enabled = GM_getValue(KEY_ENABLED, true) !== false;
      christmasVisible = GM_getValue(KEY_CHRISTMAS, true) !== false;
      loadDraft(); applyTheme();
      if (!ed) { edits = readEdits(); applyEdits(); } // a theme switched in another tab brings its page edits along
      if (ui.win) renderAll();
    };
    [KEY_DATA, KEY_ACTIVE, KEY_ENABLED, KEY_CHRISTMAS, KEY_LAYOUT, KEY_LAYOUT2].forEach((k) => GM_addValueChangeListener(k, resync));
    GM_addValueChangeListener(KEY_EDITS, (n, o, v, remote) => { if (remote && !ed) { edits = readEdits(); applyEdits(); } });
  }
})();
