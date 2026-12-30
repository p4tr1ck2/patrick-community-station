export interface FriendLink {
  name: string;
  url: string;
  description: string;
  /** 头像占位字符（1 个汉字或字母）；若不填则取 name 首字符 */
  badge?: string;
}

/**
 * 友链列表：按下面的格式添加条目。
 * { name: '站点名', url: 'https://…', description: '简介', badge: '站' }
 */
export const LINKS: FriendLink[] = [];
