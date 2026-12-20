import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const chapter = {
  id: 'ch01',
  title: '第一章 · 十七层没有灯',
  dir: 'zh2en',
  scenes: [],
  endings: [
    { id: 'opened', priority: 1, when: { opened_door: true }, lines: ['你没把那句话说出来。', '门自己开了。'] },
    { id: 'rain', priority: 99, when: {}, lines: ['你说得清清楚楚。'] }
  ]
}

const log = [
  { kind: 'narration', uid: 'n1', text: '走廊的灯全灭了。' },
  { kind: 'event', uid: 'e1', event: 'clue', card: { title: '二十二年的值班表', body: '…', meta: '线索 · 纸' } },
  { kind: 'event', uid: 'e2', event: 'relation', card: { title: '周砚挡在门前', body: '…', meta: '关系 · 周砚' } },
  { kind: 'npc', uid: 'p1', speaker: 'zhou_yan', name: '周砚', text: 'The lift is working.', time: '00:07' },
  { kind: 'narration', uid: 'last', text: '电梯门开着，停在这一层。' }
]

const saved = { scene: 0, cursor: 0, phase: 'end', flags: { opened_door: true }, log }

vi.mock('../lib/story.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    chapter,
    scenes: [{ id: 's1', index: 1, title: '楼梯间', place: '十七层', time: '00:07', presentation: 'chat', beats: [] }],
    speakers: {},
    speakerName: (id) => id,
    lineText: (beat) => beat?.text || '',
    loadStoryState: () => saved,
    saveStoryState: () => true,
    resetStoryState: () => true
  }
})
vi.mock('../components/StoryComposer.vue', () => ({
  default: { name: 'StoryComposer', props: ['beat'], template: '<div class="composer-stub" />' }
}))
vi.mock('../lib/voice.js', () => ({ playText: vi.fn(), stop: vi.fn() }))
vi.mock('../lib/tts.js', () => ({ ttsSupported: () => false }))

const StoryView = (await import('./StoryView.vue')).default

beforeEach(() => localStorage.clear())

describe('章末结算页', () => {
  it('按 flag 取结局解释，并列出这一遍拿到的卡', async () => {
    const w = mount(StoryView)
    await flushPromises()
    expect(w.find('.end').exists()).toBe(true)
    expect(w.findAll('.end-lines li').map((li) => li.text())).toEqual(['你没把那句话说出来。', '门自己开了。'])
    expect(w.findAll('.end-cards li').map((li) => li.text())).toEqual(['二十二年的值班表', '周砚挡在门前'])
    expect(w.findAll('.end .end-btn').map((b) => b.text())).toEqual(['看记录', '从头再看'])
    w.unmount()
  })

  it('看记录能回看整段消息，回到结局后结算页还在', async () => {
    const w = mount(StoryView)
    await flushPromises()
    const record = w.findAll('.end .end-btn').find((b) => b.text().includes('看记录'))
    await record.trigger('click')
    expect(w.find('.record-bar').exists()).toBe(true)
    expect(w.find('.end').exists()).toBe(false)
    expect(w.findAll('.stream > *').length).toBe(log.length)
    expect(w.find('.composer-stub').exists()).toBe(false)

    const back = w.findAll('.record-bar .end-btn').find((b) => b.text().includes('回到结局'))
    await back.trigger('click')
    expect(w.find('.end').exists()).toBe(true)
    expect(w.find('.record-bar').exists()).toBe(false)
    w.unmount()
  })
})
