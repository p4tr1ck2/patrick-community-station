export const SITE = {
  /** 站点名称，显示在导航栏、标题与页脚 */
  name: 'Patrick Community Station',
  nameEn: 'PCS',
  /** 品牌方块里的字符 */
  mark: 'P',
  /** 浏览器标题后缀与 SEO 用全名 */
  title: 'Patrick Community Station',
  description: 'Patrick Community Station',
  /** 部署后改成你的正式域名（不带结尾斜杠），用于 canonical / sitemap / RSS */
  url: 'https://patrick-community-station.pages.dev',
  /** 作者 / 笔名 */
  author: '张晓',
  /** 账号 ID（仅在需要时使用） */
  handle: 'p4tr1ck',
  email: 'p4tr1ck@foxmail.com',
  /** GitHub 主页 */
  github: 'https://github.com/p4tr1ck2',
  /** Bilibili 主页与昵称 */
  bilibili: 'https://space.bilibili.com/415453587',
  bilibiliName: 'p4tr1ck-',
  /** QQ 交流群 */
  qqGroup: '606956408',
  /** Giscus 评论（基于该仓库的 GitHub Discussions） */
  giscus: {
    repo: 'p4tr1ck2/patrick-community-station',
    repoId: 'R_kgDOWn4O8A',
    category: 'General',
    categoryId: 'DIC_kwDOWn4O8M4DOw4N',
  },
  /** 作者头像（放在 public/images/ 下） */
  avatar: '/images/avatar.jpg',
  /** 首页大标题（留空则显示站点名称） */
  tagline: '网络无限宽广。',
  /** 首页简介（留空则不显示） */
  intro: '',
  /** 页脚备案信息，没有就留空 */
  icp: '',
  /** 版权声明，显示在文章底部与译文页（留空则不显示） */
  license: '',
  /** 非官方声明，显示在页脚（留空则不显示） */
  disclaimer: '',
};

export type NavItem = {
  label: string;
  href: string;
  icon: string;
  /** 用于判断导航高亮的前缀（默认与 href 相同） */
  match?: string | string[];
};

export const NAV: NavItem[] = [
  { label: '首页', href: '/', icon: 'home' },
  { label: '文章', href: '/articles/', icon: 'file', match: ['/articles', '/notes'] },
  { label: '译文', href: '/translations/', icon: 'translate', match: '/translations' },
  { label: '资料', href: '/materials/', icon: 'folder-open', match: '/materials' },
  { label: '归档', href: '/archive/', icon: 'archive' },
  { label: '标签', href: '/tags/', icon: 'tag', match: '/tags' },
  { label: '关于', href: '/about/', icon: 'user' },
  { label: '友链', href: '/links/', icon: 'link' },
];
