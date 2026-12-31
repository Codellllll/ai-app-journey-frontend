import { CapabilityBoard } from "@/components/workbench/CapabilityBoard";
import { ReadinessChecklist } from "@/components/workbench/ReadinessChecklist";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 sm:px-8">
      <SiteHeader />
      <main className="flex flex-1 flex-col gap-12 pb-16">
        <HeroSection />
        <div className="grid gap-6 sm:gap-8 lg:grid-cols-2">
          <ReadinessChecklist />
          <CapabilityBoard />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function HeroSection() {
  return (
    <section className="border-b border-border pt-6 pb-10 sm:pt-10">
      <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">
        游戏账号客服 · 知识库问答
      </p>
      <h1 className="mt-4 font-serif text-3xl leading-tight text-balance text-foreground sm:text-5xl">
        账号问题答得准，
        <br />
        每句都找得到出处
      </h1>
      <p className="mt-5 max-w-xl text-base leading-7 text-pretty text-muted-foreground">
        面向游戏账号客服的 RAG 前端工作台。
        <br />
        流式回答、出处引用、文档入库状态一屏可见，后端对接 FastAPI RAG 服务。
      </p>
    </section>
  );
}
