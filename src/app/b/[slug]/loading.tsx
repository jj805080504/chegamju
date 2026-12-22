import { SiteHeader } from "@/components/SiteChrome";
import { SlowResponseBanner } from "@/components/StatusStates";

export default function BrandLoading() {
  return (
    <>
      <SiteHeader weekLabel="실시간 대조 불러오는 중" activeNav="home" />
      <main className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
        <SlowResponseBanner message="GenRank.com 주간 브랜드 순위와 상장 모회사 시계열 시세를 서버에서 대조하고 있습니다. 잠시만 기다려 주세요." />
      </main>
    </>
  );
}
