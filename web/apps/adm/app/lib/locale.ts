export enum Locale {
  EN_US = 'en-US', // 英语
  ZH_CN = 'zh-CN', // 简中
  ZH_TW = 'zh-TW', // 繁中
  JA_JP = 'ja-JP', // 日语
}

export const locales = {
  [Locale.EN_US]: { k: 'locale.en.us', v: Locale.EN_US },
  [Locale.ZH_CN]: { k: 'locale.zh.cn', v: Locale.ZH_CN },
  [Locale.ZH_TW]: { k: 'locale.zh.tw', v: Locale.ZH_TW },
  [Locale.JA_JP]: { k: 'locale.ja.jp', v: Locale.JA_JP },
}
