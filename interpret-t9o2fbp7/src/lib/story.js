// 剧情数据访问与断点：JSON 只读，进度写 localStorage（interpret.story.ch01.v1）。
// 章节由同级 story 仓同步而来（npm run sync:story）；未同步时用占位章节，构建不依赖剧本仓。
import { load, save } from './storage.js'

export const STORY_KEY = 'story.ch01.v1'

const PLACEHOLDER = {
  id: 'unsynced',
  title: '章节未同步',
  dir: 'zh2en',
  scenes: [
    {
      id: 'unsynced_s1',
      index: 1,
      title: '未同步',
      place: '章节未同步',
      time: '',
      presentation: 'chat',
      caption: [],
      beats: [
        {
          id: 'unsynced_01',
          kind: 'narration',
          text: '章节未同步。先在游戏仓运行 npm run sync:story，再刷新页面。'
        }
      ]
    }
  ]
}

function build(chapterData, speakersData) {
  const chapter = chapterData || PLACEHOLDER
  const scenes = chapter.scenes || []
  const speakers = (speakersData?.speakers || []).reduce((map, speaker) => {
    map[speaker.id] = speaker
    return map
  }, {})

  function speakerName(id) {
    return speakers[id]?.displayName || id
  }

  // zh2en = 角色说英文（输出面），en2zh 反之；聊天流显示角色当前使用的语言
  function lineText(beat) {
    if (!beat || !beat.text) return ''
    return chapter.dir === 'zh2en' ? beat.text.en : beat.text.zh
  }

  function isPlayerBeat(beat) {
    return !!beat && beat.kind === 'player'
  }

  function hasSceneIntro(scene) {
    return scene?.presentation === 'scene'
  }

  return {
    chapter, scenes, speakers, speakerName, lineText, isPlayerBeat, hasSceneIntro
  }
}

/* ---------------- 状态条件：when / variants / endings ----------------
   when 形态：{ "flag": true|false|"值", "all": [when…], "any": [when…] }
   缺省或空对象 = 命中；flag 未落账按 false 处理。 */

export function whenMatches(when, flags) {
  if (!when || typeof when !== 'object') return true
  if (Array.isArray(when)) return when.every((item) => whenMatches(item, flags))
  if (Array.isArray(when.all) && !when.all.every((item) => whenMatches(item, flags))) return false
  if (Array.isArray(when.any) && !when.any.some((item) => whenMatches(item, flags))) return false
  return Object.keys(when).every((key) => {
    if (key === 'all' || key === 'any') return true
    const want = when[key]
    const got = flags ? flags[key] : undefined
    if (want === true) return got === true
    if (want === false) return got !== true
    return got === want
  })
}

// beat 是否出现在这一遍里（when 不命中就整条跳过，不占位）
export function beatVisible(beat, flags) {
  return !!beat && whenMatches(beat.when, flags)
}

// 多版本台词：按顺序取第一条命中的 variants，否则 default，否则原文
export function beatView(beat, flags) {
  if (!beat) return null
  if (Array.isArray(beat.variants)) {
    const hit = beat.variants.find((v) => whenMatches(v.when, flags))
    if (hit && hit.text) return { ...beat, text: hit.text }
    if (beat.default && beat.default.text) return { ...beat, text: beat.default.text }
  }
  return beat
}

// 结局：优先级数字小的先命中，必须留一条无 when 的兜底
export function pickEnding(endings, flags) {
  if (!Array.isArray(endings)) return null
  const list = endings.filter((e) => e && e.id).slice().sort(
    (a, b) => (Number(a.priority) || 0) - (Number(b.priority) || 0)
  )
  return list.find((e) => whenMatches(e.when, flags)) || null
}

// 结算页的线索回顾：按出现顺序去重的事件卡
export function recapCards(log) {
  const seen = new Set()
  const cards = []
  for (const message of Array.isArray(log) ? log : []) {
    if (message?.kind !== 'event' || !message.card) continue
    const key = `${message.event}:${message.card.title}`
    if (seen.has(key)) continue
    seen.add(key)
    cards.push({ event: message.event, title: message.card.title, meta: message.card.meta || '' })
  }
  return cards
}

const chapterModules = import.meta.glob('../data/story-import/ch01.json', { eager: true })
const speakerModules = import.meta.glob('../data/story-import/speakers.json', { eager: true })

// 测试与工具可以用任意章节数据构造一套访问器，不依赖导入目录
export function createStory(chapterData, speakersData) {
  return build(chapterData, speakersData)
}

const active = build(
  chapterModules['../data/story-import/ch01.json']?.default,
  speakerModules['../data/story-import/speakers.json']?.default
)

export const chapter = active.chapter
export const scenes = active.scenes
export const speakers = active.speakers
export const speakerName = active.speakerName
export const lineText = active.lineText
export const isPlayerBeat = active.isPlayerBeat
export const hasSceneIntro = active.hasSceneIntro

export function loadStoryState() {
  const state = load(STORY_KEY, null)
  if (!state || typeof state !== 'object') return null
  if (!Array.isArray(state.log) || typeof state.scene !== 'number') return null
  return state
}

export function saveStoryState(state) {
  return save(STORY_KEY, state)
}

export function resetStoryState() {
  return save(STORY_KEY, null)
}
