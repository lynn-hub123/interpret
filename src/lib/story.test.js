import { describe, it, expect } from 'vitest'
import fixture from '../data/story-fixture/ch01.json'
import speakerFile from '../data/story-fixture/speakers.json'
import {
  createStory, whenMatches, beatVisible, beatView, pickEnding, recapCards
} from './story.js'

const { chapter, scenes, speakers, speakerName, lineText, isPlayerBeat, hasSceneIntro } =
  createStory(fixture, speakerFile)

describe('样例章节', () => {
  it('场景数据完整，每场 8–14 条', () => {
    expect(chapter.dir).toBe('zh2en')
    expect(scenes).toHaveLength(1)
    for (const scene of scenes) {
      expect((scene.caption?.length || 0) + scene.beats.length).toBeGreaterThanOrEqual(8)
      expect((scene.caption?.length || 0) + scene.beats.length).toBeLessThanOrEqual(14)
    }
  })

  it('每回合候选不超过 2 条', () => {
    for (const scene of scenes) {
      for (const beat of scene.beats) {
        if (isPlayerBeat(beat)) expect(beat.candidates.length).toBeLessThanOrEqual(2)
      }
    }
  })

  it('硬门禁的槽位与候选一致', () => {
    const gates = scenes.flatMap((scene) => scene.beats).filter((beat) => beat.gate?.type === 'hard')
    expect(gates).toHaveLength(1)
    for (const beat of gates) {
      expect(beat.candidates).toHaveLength(1)
      expect(beat.gate.required).toEqual(beat.candidates[0].required)
      for (const slot of beat.gate.required) expect(beat.gate.accept[slot]).toBeTruthy()
    }
  })

  it('说话人都能解析，台词按输出语言取值', () => {
    for (const scene of scenes) {
      for (const beat of scene.beats) {
        if (beat.kind === 'npc') {
          expect(speakers[beat.speaker]).toBeTruthy()
          expect(lineText(beat)).toBeTruthy()
          expect(speakerName(beat.speaker)).toBeTruthy()
        }
      }
    }
  })

  it('只有第一场是场景界面，且四行台词', () => {
    expect(hasSceneIntro(scenes[0])).toBe(true)
    expect(scenes[0].caption).toHaveLength(4)
    expect(hasSceneIntro({ presentation: 'chat' })).toBe(false)
  })
})

describe('when 条件', () => {
  it('标记为 true 才命中，缺省按 false 处理', () => {
    expect(whenMatches({ opened_door: true }, { opened_door: true })).toBe(true)
    expect(whenMatches({ opened_door: true }, {})).toBe(false)
    expect(whenMatches({ opened_door: false }, {})).toBe(true)
    expect(whenMatches({ opened_door: false }, { opened_door: true })).toBe(false)
    expect(whenMatches(undefined, {})).toBe(true)
    expect(whenMatches({}, {})).toBe(true)
  })

  it('支持 all / any 组合', () => {
    expect(whenMatches({ all: [{ a: true }, { b: false }] }, { a: true })).toBe(true)
    expect(whenMatches({ all: [{ a: true }, { b: true }] }, { a: true })).toBe(false)
    expect(whenMatches({ any: [{ a: true }, { b: true }] }, { b: true })).toBe(true)
    expect(whenMatches({ any: [{ a: true }, { b: true }] }, {})).toBe(false)
  })

  it('条件不命中的 beat 整条跳过', () => {
    expect(beatVisible({ when: { opened_door: true } }, {})).toBe(false)
    expect(beatVisible({ when: { opened_door: true } }, { opened_door: true })).toBe(true)
    expect(beatVisible({ kind: 'narration' }, {})).toBe(true)
  })
})

describe('多版本台词', () => {
  const beat = {
    id: 'b1',
    kind: 'npc',
    speaker: 'door_voice',
    text: { en: 'base', zh: '原文' },
    variants: [
      { when: { said_name: true }, text: { en: 'said', zh: '说名字' } },
      { when: { read_reference: true }, text: { en: 'read', zh: '照读' } }
    ],
    default: { text: { en: 'fallback', zh: '兜底' } }
  }

  it('按顺序取第一条命中的版本', () => {
    expect(beatView(beat, { said_name: true }).text.en).toBe('said')
    expect(beatView(beat, { read_reference: true }).text.en).toBe('read')
    expect(beatView(beat, { said_name: true, read_reference: true }).text.en).toBe('said')
  })

  it('都不命中时用 default，没有 default 时保留原文', () => {
    expect(beatView(beat, {}).text.en).toBe('fallback')
    expect(beatView({ ...beat, default: undefined }, {}).text.en).toBe('base')
    expect(beatView(null, {})).toBe(null)
  })
})

describe('章末结局', () => {
  const endings = [
    { id: 'opened', priority: 1, when: { opened_door: true }, lines: ['a'] },
    { id: 'read', priority: 2, when: { read_reference: true }, lines: ['b'] },
    { id: 'rain', priority: 99, when: {}, lines: ['c'] }
  ]

  it('按 priority 取第一条命中', () => {
    expect(pickEnding(endings, { opened_door: true, read_reference: true }).id).toBe('opened')
    expect(pickEnding(endings, { read_reference: true }).id).toBe('read')
  })

  it('没有命中时落到兜底', () => {
    expect(pickEnding(endings, {}).id).toBe('rain')
    expect(pickEnding([], {})).toBe(null)
    expect(pickEnding(undefined, {})).toBe(null)
  })
})

describe('结算页线索回顾', () => {
  it('按出现顺序去重事件卡', () => {
    const log = [
      { kind: 'narration', text: '…' },
      { kind: 'event', event: 'clue', card: { title: '二十二年的值班表', meta: '线索 · 纸' } },
      { kind: 'event', event: 'clue', card: { title: '二十二年的值班表', meta: '线索 · 纸' } },
      { kind: 'event', event: 'relation', card: { title: '周砚挡在门前', meta: '关系 · 周砚' } }
    ]
    expect(recapCards(log).map((c) => c.title)).toEqual(['二十二年的值班表', '周砚挡在门前'])
    expect(recapCards([])).toEqual([])
  })
})
