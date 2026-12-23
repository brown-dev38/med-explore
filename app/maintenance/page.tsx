"use client";

import { RefreshCw, Wrench } from "lucide-react";
import { FacultyLogo } from "@/components/faculty-logo";
import { BrandName } from "@/components/brand-name";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function MaintenancePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="border-b border-white/10 bg-[#17392d] px-4 py-3 text-white sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <FacultyLogo className="size-11" />
            <div className="leading-tight">
              <p className="text-[15px] font-bold">คณะแพทยศาสตร์</p>
              <p className="text-xs text-white/80">มหาวิทยาลัยพะเยา</p>
            </div>
          </div>
          <span className="rounded-full bg-white px-3.5 py-1 text-sm font-bold tracking-tight shadow-xs">
            <BrandName />
          </span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top,var(--accent),transparent_65%)] px-4 py-12">
        <Card className="w-full max-w-lg text-center shadow-xl shadow-primary/5">
          <CardContent className="space-y-5 p-8 sm:p-10">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#17392d]/10 text-[#17392d]">
              <Wrench className="size-8" aria-hidden="true" />
            </div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#eab308]/15 px-3 py-1 text-xs font-semibold text-amber-800">
              <span className="size-2 rounded-full bg-[#eab308]" aria-hidden="true" />
              ระบบอยู่ระหว่างการบำรุงรักษา
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-[#17392d]">
                กำลังปรับปรุงระบบชั่วคราว
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                ขออภัยในความไม่สะดวก ขณะนี้ทีมงานกำลังดำเนินการอัปเดตและปรับปรุงระบบ
                เพื่อประสิทธิภาพในการใช้งาน กรุณากลับมาลองใหม่อีกครั้งในภายหลัง
              </p>
            </div>
            <div className="pt-2">
              <Button
                type="button"
                onClick={() => window.location.reload()}
                className="gap-2 bg-[#17392d] text-white hover:bg-[#17392d]/90"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                ลองโหลดหน้าใหม่อีกครั้ง
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>

      <SiteFooter />
    </div>
  );
}
