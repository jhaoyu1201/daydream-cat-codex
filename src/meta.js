// 屬性主題色（UI 用，非遊戲素材）
export const ELEMENT_COLORS = {
  physical: '#c9d2e3',
  fire: '#ff6a3d',
  water: '#3db8ff',
  wind: '#5cf2b0',
  earth: '#d9a35b',
  holy: '#ffe36e',
  dark: '#b57bff',
}

export const SORTS = [
  { id: 'rarity', label: '稀有度' },
  { id: 'hp', label: '基礎生命' },
  { id: 'atk', label: '基礎攻擊' },
  { id: 'name', label: '名稱' },
]

// 遊戲內技能位順序：輸出技 → 被動 → 功能技 → 大招
export const SLOT_ORDER = ['輸出技', '被動', '功能技', '大招', '技能']
