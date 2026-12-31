import { MilestoneRoadmap } from "@/components/journey/MilestoneRoadmap";
import { WeekChecklist } from "@/components/journey/WeekChecklist";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 sm:px-8">
      <SiteHeader />
      <main className="flex flex-1 flex-col gap-12 pb-16">
        <HeroSection />
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <WeekChecklist />
          <MilestoneRoadmap />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function HeroSection() {
  return (
    <section className="border-b border-line pt-6 pb-10 sm:pt-10">
      <p className="font-mono text-xs tracking-[0.2em] text-accent uppercase">week 01 / 12</p>
      <h1 className="mt-4 font-serif text-3xl leading-tight text-balance text-ink sm:text-5xl">
        从写页面，
        <br />
        到做出能用的 AI 应用
      </h1>
      <p className="mt-5 max-w-xl text-base leading-7 text-ink-muted">
        12 周计划的前端工作台：流式聊天、文档入库、出处引用三块能力，逐一接通 FastAPI 后端。
      </p>
    </section>
  );
}
