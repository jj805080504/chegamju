import { SiteHeader } from "@/components/SiteChrome";
import { SlowResponseBanner } from "@/components/StatusStates";

export default function QuestionLoading() {
  return (
    <>
      <SiteHeader weekLabel="6개 AI 답변 대조 중" activeNav="questions" />
      <main className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
        <SlowResponseBanner message="질문별 6개 AI 답변 속 상장 브랜드를 추출하고 3개월 수익률을 계산하고 있습니다." />
      </main>
    </>
  );
}
