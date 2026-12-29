// These are starting points. Launcher aliases can vary by device and app release.
const entries = [
  ['微信', 'com.tencent.mm', '.ui.LauncherUI'],
  ['QQ', 'com.tencent.mobileqq', '.activity.SplashActivity'],
  ['支付宝', 'com.eg.android.AlipayGphone', '.AlipayLogin', 'com.alipay.mobile.quinox.LauncherActivity'],
  ['抖音', 'com.ss.android.ugc.aweme', '.splash.SplashActivity', '.main.MainActivity'],
  ['哔哩哔哩', 'tv.danmaku.bili', '.ui.splash.SplashActivity', '.MainActivityV2'],
  ['网易云音乐', 'com.netease.cloudmusic', '.activity.LoadingActivity'],
  ['淘宝', 'com.taobao.taobao', 'com.taobao.tao.welcome.Welcome'],
  ['高德地图', 'com.autonavi.minimap', 'com.autonavi.map.activity.SplashActivity'],
  ['小红书', 'com.xingin.xhs', '.index.v2.IndexActivityV2', '.index.v2.IndexActivityV2Alias'],
  ['知乎', 'com.zhihu.android', '.app.ui.activity.LauncherActivity'],
  ['微博', 'com.sina.weibo', '.SplashActivity'],
  ['百度', 'com.baidu.searchbox', '.SplashActivity'],
  ['百度地图', 'com.baidu.BaiduMap', 'com.baidu.baidumaps.MapsActivity'],
  ['京东', 'com.jingdong.app.mall', '.MainFrameActivity'],
  ['美团', 'com.sankuai.meituan', '.takeoutnew.ui.page.boot.WelcomeActivity', '.activity.Welcome'],
  ['QQ音乐', 'com.tencent.qqmusic', '.activity.AppStarterActivity'],
  ['腾讯视频', 'com.tencent.qqlive', '.ona.activity.WelcomeActivity'],
  ['爱奇艺', 'com.qiyi.video', 'org.qiyi.android.video.MainActivity'],
  ['酷安', 'com.coolapk.market', '.view.main.MainActivity'],
  ['钉钉', 'com.alibaba.android.rimet', '.biz.LaunchHomeActivity'],
  ['闲鱼', 'com.taobao.idlefish', '.maincontainer.activity.MainActivity'],
  ['QQ 邮箱', 'com.tencent.androidqqmail', 'com.tencent.qqmail.LaunchFolderActivity'],
  ['Chrome', 'com.android.chrome', 'com.google.android.apps.chrome.Main'],
  ['Edge', 'com.microsoft.emmx', 'com.microsoft.ruby.Main'],
  ['Firefox', 'org.mozilla.firefox', '.App'],
  ['YouTube', 'com.google.android.youtube', '.app.honeycomb.Shell$HomeActivity'],
  ['Gmail', 'com.google.android.gm', '.ConversationListActivityGmail'],
  ['Google 地图', 'com.google.android.apps.maps', 'com.google.android.maps.MapsActivity'],
  ['设置', 'com.android.settings', '.Settings'],
  ['相机', 'com.oplus.camera', '.Camera'],
  ['相册', 'com.coloros.gallery3d', 'com.oplus.gallery.main.app.MainActivity'],
  ['时钟', 'com.coloros.alarmclock', '.AlarmClock'],
  ['计算器', 'com.coloros.calculator', 'com.android.calculator2.Calculator'],
  ['便签', 'com.coloros.note', '.NoteListActivity'],
  ['文件管理', 'com.coloros.filemanager', 'com.oplus.filemanager.activity.FileManagerActivity']
];

export const presets = entries.map(([label,pkg,...activities]) => ({label,pkg,activities}));
export const sampleCount = 8;

function tile(a,b,content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="864" height="864">
  <defs><linearGradient id="bg" x1=".2" y1="0" x2=".7" y2="1">
  <stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <rect width="100" height="100" fill="url(#bg)"/><g fill="white">${content}</g></svg>`;
}
const note = 'M53 16H64C65 27 71 33 82 34V46Q71 46 64 40V63A23 23 0 1 1 44 40V52A11 11 0 1 0 53 63Z';
const artwork = [
  tile('#25e478','#02b958',`
    <path d="M18 70L21 60C-1 41 15 19 40 19C57 19 68 29 69 40C52 36 34 49 36 65Q31 65 27 63Z"/>
    <path d="M79 84L70 79C51 84 38 73 38 61C38 50 49 41 63 41S88 50 88 61Q88 71 78 76Z"/>
    <g fill="#0cc968"><circle cx="30" cy="35" r="3.8"/><circle cx="50" cy="35" r="3.8"/>
    <circle cx="55" cy="56" r="3.2"/><circle cx="72" cy="56" r="3.2"/></g>`),
  tile('#36c9ff','#0099f4',`
    <g fill="#ffbb12"><ellipse cx="37" cy="81" rx="15" ry="5"/><ellipse cx="63" cy="81" rx="15" ry="5"/></g>
    <path fill="#111728" d="M50 12Q72 12 73 43C84 58 85 77 74 65Q68 82 50 82Q32 82 26 65C15 77 16 58 27 43Q28 12 50 12"/>
    <ellipse cx="50" cy="57" rx="20" ry="22"/><ellipse cx="43" cy="30" rx="5.3" ry="8"/><ellipse cx="57" cy="30" rx="5.3" ry="8"/>
    <g fill="#191723"><ellipse cx="45" cy="31" rx="1.9" ry="3.5"/><ellipse cx="55" cy="31" rx="1.9" ry="3.5"/></g>
    <path fill="#ffba13" d="M33 42Q50 33 67 42Q50 52 33 42"/>
    <path fill="#fe3545" d="M27 44Q50 56 73 44L76 52Q59 60 41 57L40 68L30 66L32 55L24 52Z"/>`),
  tile('#22baff','#0876ff',`
    <path d="M46 15H56V24H80V29H56V38H76Q74 49 67 60Q83 66 100 67V81Q79 74 62 67C44 89 11 88 11 69C11 56 26 50 42 53L59 57Q63 50 64 43H24V38H46V29H19V24H46Z
    M55 64C40 57 20 54 19 67C19 79 42 79 55 64Z" fill-rule="evenodd"/>`),
  tile('#232534','#080811',`<path d="${note}" transform="translate(-4 -3)" fill="#2aebeb"/>
    <path d="${note}" transform="translate(4 3)" fill="#ff2d54"/><path d="${note}"/>`),
  tile('#ff93b9','#fa6597',`<g fill="none" stroke="white" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M33 18L44 30M67 18L56 30"/><rect x="16" y="30" width="68" height="49" rx="12"/>
    <path d="M34 50V56M66 50V56M42 64Q47 68 50 63Q53 68 58 64" stroke-width="5"/></g>`),
  tile('#ff5952','#ef1429',`<path d="M66 17C49 11 43 25 48 41C25 40 24 72 45 72C69 72 64 34 45 28C26 22 11 38 14 59C17 83 43 92 65 80C88 68 93 38 72 28" fill="none" stroke="white" stroke-width="7.5" stroke-linecap="round"/>`),
  tile('#ff9931','#ff4a0a',`<text x="50" y="74" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="68" font-weight="bold" font-style="italic">淘</text>`),
  tile('#fff','#f5f8ff',`<path fill="#24c887" d="M0 0H100L0 58Z"/><path fill="#fdd04c" d="M0 76L100 16V45L0 100Z"/>
    <path fill="#4083ff" d="M0 97L100 40V100H0Z"/><path d="M13 47L86 14L58 91L45 60Z" stroke="white" stroke-linejoin="round" stroke-width="8"/>
    <path fill="#285ff4" d="M13 47L86 14L58 91L45 60Z"/><path fill="#1741cc" d="M45 60L86 14L58 91Z"/>`)
];
export function sampleId(pkg) {
  return presets.slice(0,sampleCount).findIndex(app => app.pkg === pkg);
}
export const asSVG = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
export const sampleArt = artwork.map(asSVG);

export const dock = [
  tile('#5bea88','#12c761','<path d="M23 18Q16 22 20 38Q31 70 65 81Q76 84 82 74L83 65L64 56L56 65Q41 58 34 43L43 35L34 16Z"/>'),
  tile('#55dcff','#1687ff','<path d="M30 75L21 84L22 66Q13 57 15 42Q17 19 49 18Q85 18 85 49Q83 83 30 75"/><path d="M32 42H68M32 56H56" fill="none" stroke="#319eff" stroke-width="6" stroke-linecap="round"/>'),
  tile('#61baff','#1758fe','<circle cx="50" cy="50" r="35" fill="none" stroke="white" stroke-width="5"/><path d="M31 70L43 43L69 30L57 57Z"/><path d="M69 30L43 43L57 57Z" fill="#ff5252"/>'),
  tile('#fafbff','#d1d7e3','<circle cx="50" cy="51" r="34" fill="#111520"/><circle cx="50" cy="51" r="23" fill="#29304a"/><circle cx="50" cy="51" r="15" fill="#0a1028"/><circle cx="44" cy="45" r="6" fill="#5964a9"/><circle cx="83" cy="16" r="5" fill="#f6bd42"/>')
].map(asSVG);
