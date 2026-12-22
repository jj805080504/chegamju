import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";

export default function NotFound() {
  return (
    <>
      <SiteHeader weekLabel="페이지를 찾을 수 없음" activeNav="home" />
      <main className="container" style={{ paddingTop: 40, paddingBottom: 64 }}>
        <div className="empty-box">
          <h1 className="empty-title">요청하신 종목이나 페이지를 찾을 수 없습니다</h1>
          <p className="empty-desc">
            주소가 바뀌었거나 아직 상장 모회사 매핑 목록에 등록되지 않은 브랜드입니다.
          </p>
          <Link href="/" className="btn-primary" style={{ width: "auto", padding: "0 22px" }}>
            체감주 1면으로 돌아가기
          </Link>
        </div>
      </main>
      <SiteFooter weekLabel="출처: GenRank.com" />
    </>
  );
}
