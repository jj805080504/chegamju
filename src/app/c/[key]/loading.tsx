import { SiteHeader } from "@/components/SiteChrome";
import { SlowResponseBanner } from "@/components/StatusStates";

export default function CategoryLoading() {
  return (
    <>
      <SiteHeader weekLabel="카테고리 순위 불러오는 중" activeNav="categories" />
      <main className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
        <SlowResponseBanner message="GenRank.com 카테고리 주간 순위 변동과 상장 모회사 시세를 대조하고 있습니다." />
      </main>
    </>
  );
}
