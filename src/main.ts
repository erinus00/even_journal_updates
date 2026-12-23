// 감염 저널 새 논문 — Even Realities G2 (Even Hub) plugin prototype.
//
// Shows one article at a time on the 576x288 glasses canvas:
// journal + date + position, Korean title, and a short structured Korean
// summary in three items: 목적 (purpose) / 연구 형태 (design) / 결과 (result).
//   tap / scroll down  -> next article
//   scroll up          -> previous article
//   long press         -> toggle "자세히 정리해 주세요" request for the
//                         current article (request / cancel)
//   double tap         -> exit (system confirmation dialog)
//
// Detail requests are persisted in the phone webview's localStorage
// (key below) as a queue of {pmid, title, journal, requestedAt, status}.
// If DETAIL_REQUEST_ENDPOINT is set, each request/cancel is also POSTed
// there as JSON; failures leave the item queued locally. With the default
// empty endpoint nothing leaves the phone: Muse's daily check (or a future
// backend) reads the exported queue and delivers the detailed Korean
// summary in chat. In the webview console, `exportDetailRequests()`
// returns the queue as a JSON string for manual handoff.
//
// Data is bundled from src/data/articles.json, generated from the sample
// report. A later version can fetch fresh JSON over the network instead
// (that needs a "network" permission with a whitelist in app.json).

import {
  waitForEvenAppBridge,
  TextContainerProperty,
  TextContainerUpgrade,
  CreateStartUpPageContainer,
  OsEventTypeList,
} from '@evenrealities/even_hub_sdk'
import data from './data/articles.json'

interface Article {
  pmid: string
  journal: string
  pubDate: string
  titleEn: string
  titleKo: string
  summaryKo: {
    purpose: string
    design: string
    result: string
  }
  url: string
  doi: string
}

interface DetailRequest {
  pmid: string
  title: string
  journal: string
  requestedAt: string
  status: 'queued' | 'sent'
}

// Set to a backend URL to POST detail requests as they happen.
// Empty (default): requests stay in the local queue only.
const DETAIL_REQUEST_ENDPOINT = ''
const STORAGE_KEY = 'even-journal-detail-requests-v1'

const articles = data.articles as Article[]
let index = 0
let notice = ''
let noticeTimer: ReturnType<typeof setTimeout> | undefined
// A long press may be followed by a CLICK on release; swallow that click
// so requesting a summary does not also advance to the next article.
let suppressClickUntil = 0

function loadRequests(): DetailRequest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as DetailRequest[]) : []
  } catch {
    return []
  }
}

function saveRequests(requests: DetailRequest[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(requests))
  } catch {
    // Storage unavailable (private mode etc.): keep working in-memory only.
  }
}

let requests = loadRequests()

function isRequested(pmid: string): boolean {
  return requests.some((r) => r.pmid === pmid)
}

async function postToEndpoint(payload: Record<string, unknown>): Promise<boolean> {
  if (!DETAIL_REQUEST_ENDPOINT) return false
  try {
    const res = await fetch(DETAIL_REQUEST_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return res.ok
  } catch {
    return false // offline etc.: item stays queued locally
  }
}

async function toggleDetailRequest(article: Article): Promise<void> {
  if (isRequested(article.pmid)) {
    requests = requests.filter((r) => r.pmid !== article.pmid)
    saveRequests(requests)
    showNotice('자세히 정리 요청 취소됨')
    void postToEndpoint({
      action: 'cancel',
      pmid: article.pmid,
      title: article.titleEn,
      journal: article.journal,
      requestedAt: new Date().toISOString(),
    })
    return
  }
  const request: DetailRequest = {
    pmid: article.pmid,
    title: article.titleEn,
    journal: article.journal,
    requestedAt: new Date().toISOString(),
    status: 'queued',
  }
  requests = [...requests, request]
  saveRequests(requests)
  showNotice('자세히 정리 요청됨 ✓')
  const sent = await postToEndpoint({ action: 'request', ...request })
  if (sent) {
    requests = requests.map((r) =>
      r.pmid === request.pmid ? { ...r, status: 'sent' as const } : r,
    )
    saveRequests(requests)
  }
}

// Manual queue export for the prototype (webview console / future bridge).
;(window as unknown as Record<string, unknown>).exportDetailRequests = () =>
  JSON.stringify(requests, null, 2)

function render(i: number): string {
  if (articles.length === 0) {
    return '새 논문이 없습니다.\n\n더블 탭: 종료'
  }
  const a = articles[i]
  const lines = [
    `[${a.journal}] ${a.pubDate}  (${i + 1}/${articles.length})` +
      (requests.length > 0 ? `  · 정리 요청 ${requests.length}편` : ''),
    '',
    a.titleKo,
    `목적: ${a.summaryKo.purpose}`,
    `형태: ${a.summaryKo.design}`,
    `결과: ${a.summaryKo.result}`,
  ]
  if (notice) {
    lines.push(notice)
  } else if (isRequested(a.pmid)) {
    lines.push('★ 자세히 정리 요청됨 ✓ · 길게 누르면 취소')
  } else {
    lines.push('길게 누르기: 자세히 정리해 주세요')
  }
  lines.push('탭/아래: 다음 · 위: 이전 · 더블 탭: 종료')
  return lines.join('\n')
}

const bridge = await waitForEvenAppBridge()

function refresh(): void {
  bridge.textContainerUpgrade(
    new TextContainerUpgrade({
      containerID: 1,
      containerName: 'main',
      content: render(index),
    }),
  )
}

function showNotice(text: string): void {
  notice = text
  refresh()
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    notice = ''
    refresh()
  }, 2500)
}

const mainText = new TextContainerProperty({
  xPosition: 0,
  yPosition: 0,
  width: 576,
  height: 288,
  borderWidth: 0,
  borderColor: 5,
  paddingLength: 8,
  containerID: 1,
  containerName: 'main',
  content: render(index),
  isEventCapture: 1,
})

const result = await bridge.createStartUpPageContainer(
  new CreateStartUpPageContainer({
    containerTotalNum: 1,
    textObject: [mainText],
  }),
)

if (result !== 0) {
  console.error('createStartUpPageContainer failed:', result)
}

function show(i: number): void {
  if (articles.length === 0) return
  index = (i + articles.length) % articles.length
  notice = ''
  clearTimeout(noticeTimer)
  refresh()
}

bridge.onEvenHubEvent((event) => {
  // Taps and long presses arrive on sysEvent; scroll-boundary events
  // arrive on textEvent. Hosts may omit the protobuf zero value for
  // CLICK_EVENT. SDK 0.0.16 OsEventTypeList includes LONG_PRESS_EVENT (9)
  // and LONG_PRESS_RELEASE_EVENT (10).
  const sysType = event.sysEvent
    ? event.sysEvent.eventType ?? OsEventTypeList.CLICK_EVENT
    : undefined
  const textType = event.textEvent?.eventType

  if (sysType === OsEventTypeList.DOUBLE_CLICK_EVENT) {
    // Mode 1 shows the system exit-confirmation dialog (required on root page).
    bridge.shutDownPageContainer(1)
    return
  }
  if (sysType === OsEventTypeList.LONG_PRESS_EVENT) {
    suppressClickUntil = Date.now() + 1000
    if (articles.length > 0) void toggleDetailRequest(articles[index])
    return
  }
  if (sysType === OsEventTypeList.LONG_PRESS_RELEASE_EVENT) {
    suppressClickUntil = Date.now() + 500
    return
  }
  if (
    sysType === OsEventTypeList.CLICK_EVENT ||
    textType === OsEventTypeList.SCROLL_BOTTOM_EVENT
  ) {
    if (sysType === OsEventTypeList.CLICK_EVENT && Date.now() < suppressClickUntil) {
      return
    }
    show(index + 1)
  } else if (textType === OsEventTypeList.SCROLL_TOP_EVENT) {
    show(index - 1)
  }
})
