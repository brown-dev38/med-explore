import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SiteFooter } from "@/components/site-footer";
import { FacultyLogo } from "@/components/faculty-logo";
import { BrandName } from "@/components/brand-name";

export function AuthShell({ title, description, backHref, backLabel, children }: {
  title: string;
  description: string;
  backHref?: string;
  backLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top,var(--accent),transparent_65%)] px-4 py-10 sm:py-16">
        <div className="w-full max-w-lg space-y-7">
          {backHref && backLabel && (
            <Link href={backHref} className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary">
              <ArrowLeft className="size-4" /> {backLabel}
            </Link>
          )}
          <div className="flex items-center gap-3">
            <FacultyLogo className="size-16" />
            <div>
              <p className="text-lg font-bold tracking-tight"><BrandName /></p>
              <p className="text-sm text-muted-foreground">คณะแพทยศาสตร์ มหาวิทยาลัยพะเยา</p>
            </div>
          </div>
          <Card className="shadow-xl shadow-primary/5">
            <CardHeader className="p-6 pb-5 sm:p-8 sm:pb-5">
              <CardTitle className="text-2xl font-bold">{title}</CardTitle>
              <CardDescription className="leading-relaxed">{description}</CardDescription>
            </CardHeader>
            <CardContent className="p-6 pt-0 sm:p-8 sm:pt-0">{children}</CardContent>
          </Card>
          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            พบปัญหาการใช้งาน กรุณาติดต่อผู้ดูแลระบบโครงการ
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
