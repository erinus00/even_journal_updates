// 감염 저널 새 논문 — Even Realities G2 (Even Hub) plugin prototype.
//
// Shows one article at a time on the 576x288 glasses canvas:
// journal + date + position, Korean title, one-line Korean summary.
//   tap / scroll down  -> next article
//   scroll up          -> previous article
//   double tap         -> exit (system confirmation dialog)
//
// Data is bundled from src/data/articles.json, generated from the sample
// report. A later version can fetch fresh JSON over the network instead
// (that needs a "network" permission with a whitelist in app.json).
import { waitForEvenAppBridge, TextContainerProperty, TextContainerUpgrade, CreateStartUpPageContainer, OsEventTypeList, } from '@evenrealities/even_hub_sdk';
import data from './data/articles.json';
const articles = data.articles;
let index = 0;
function render(i) {
    if (articles.length === 0) {
        return '새 논문이 없습니다.\n\n더블 탭: 종료';
    }
    const a = articles[i];
    return [
        `[${a.journal}] ${a.pubDate}  (${i + 1}/${articles.length})`,
        '',
        a.titleKo,
        '',
        a.summaryKo,
        '',
        '탭/아래 스크롤: 다음 · 위 스크롤: 이전 · 더블 탭: 종료',
    ].join('\n');
}
const bridge = await waitForEvenAppBridge();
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
});
const result = await bridge.createStartUpPageContainer(new CreateStartUpPageContainer({
    containerTotalNum: 1,
    textObject: [mainText],
}));
if (result !== 0) {
    console.error('createStartUpPageContainer failed:', result);
}
function show(i) {
    if (articles.length === 0)
        return;
    index = (i + articles.length) % articles.length;
    bridge.textContainerUpgrade(new TextContainerUpgrade({
        containerID: 1,
        containerName: 'main',
        content: render(index),
    }));
}
bridge.onEvenHubEvent((event) => {
    // Taps arrive on sysEvent; scroll-boundary events arrive on textEvent.
    // Hosts may omit the protobuf zero value for CLICK_EVENT.
    const sysType = event.sysEvent
        ? event.sysEvent.eventType ?? OsEventTypeList.CLICK_EVENT
        : undefined;
    const textType = event.textEvent?.eventType;
    if (sysType === OsEventTypeList.DOUBLE_CLICK_EVENT) {
        // Mode 1 shows the system exit-confirmation dialog (required on root page).
        bridge.shutDownPageContainer(1);
        return;
    }
    if (sysType === OsEventTypeList.CLICK_EVENT ||
        textType === OsEventTypeList.SCROLL_BOTTOM_EVENT) {
        show(index + 1);
    }
    else if (textType === OsEventTypeList.SCROLL_TOP_EVENT) {
        show(index - 1);
    }
});
