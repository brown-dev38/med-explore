"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { ActivityDto } from "@/types/activity";
import { formatThaiDateTime, localInputToIso, toLocalInputValue } from "@/lib/datetime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function ActivityScheduleEditor({ activity, disabled = false, allowCompleted = false, onSaved, onConflict }: {
  activity: ActivityDto;
  disabled?: boolean;
  allowCompleted?: boolean;
  onSaved?: (activity: ActivityDto) => void;
  onConflict?: () => void;
}) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ startsAt: "", endsAt: "" });

  function changeOpen(next: boolean) {
    if (saving || disabled) return;
    if (next) setForm({
      startsAt: toLocalInputValue(activity.startsAt),
      endsAt: toLocalInputValue(activity.endsAt),
    });
    setOpen(next);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || disabled) return;
    if (!form.startsAt || !form.endsAt) {
      toast.error("กรุณาระบุเวลาเริ่มและเวลาสิ้นสุดให้ครบถ้วน");
      return;
    }
    const start = new Date(form.startsAt);
    const end = new Date(form.endsAt);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start >= end) {
      toast.error("เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มต้น");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/activities/${activity.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startsAt: form.startsAt === toLocalInputValue(activity.startsAt) ? activity.startsAt : localInputToIso(form.startsAt),
          endsAt: form.endsAt === toLocalInputValue(activity.endsAt) ? activity.endsAt : localInputToIso(form.endsAt),
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(json.message ?? "แก้ไขเวลากิจกรรมไม่สำเร็จ");
        if (response.status === 409) {
          setOpen(false);
          onConflict?.();
          router.refresh();
        }
        return;
      }
      setOpen(false);
      onSaved?.(json.data);
      toast.success("บันทึกเวลากิจกรรมเรียบร้อยแล้ว");
      router.refresh();
    } catch {
      toast.error("ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาลองใหม่");
    } finally {
      setSaving(false);
    }
  }

  const canEdit =
    activity.status === "DRAFT" ||
    activity.status === "PUBLISHED" ||
    (allowCompleted && activity.status === "COMPLETED");
  if (!canEdit) return null;

  const startYear = form.startsAt ? Number(form.startsAt.slice(0, 4)) : NaN;
  const endYear = form.endsAt ? Number(form.endsAt.slice(0, 4)) : NaN;
  const hasDoubleBeYear = (Number.isFinite(startYear) && startYear > 2400) || (Number.isFinite(endYear) && endYear > 2400);

  function shiftMinus543(value: string) {
    const match = value.match(/^(\d{4})-(.+)$/);
    if (!match) return value;
    const year = Number(match[1]);
    return year > 2400 ? `${String(year - 543).padStart(4, "0")}-${match[2]}` : value;
  }

  function fixDoubleBeYear() {
    setForm({
      startsAt: shiftMinus543(form.startsAt),
      endsAt: shiftMinus543(form.endsAt),
    });
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" disabled={disabled || saving} onClick={() => changeOpen(true)}>
        <CalendarClock className="size-3.5" aria-hidden="true" />แก้ไขเวลากิจกรรม
      </Button>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent showCloseButton={!saving} className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>แก้ไขเวลากิจกรรม</DialogTitle>
            <DialogDescription className="break-words">{activity.title} · แก้ไขวันและเวลากิจกรรม</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="space-y-5" aria-busy={saving}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={`${id}-start`}>วันและเวลาเริ่มกิจกรรม</Label>
                <Input id={`${id}-start`} type="datetime-local" required disabled={saving} value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} />
                {form.startsAt && Number.isFinite(new Date(form.startsAt).getTime()) && (
                  <p className="text-xs text-muted-foreground">แสดงผล: {formatThaiDateTime(new Date(form.startsAt).toISOString())}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${id}-end`}>วันและเวลาสิ้นสุดกิจกรรม</Label>
                <Input id={`${id}-end`} type="datetime-local" required disabled={saving} min={form.startsAt || undefined} value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} />
                {form.endsAt && Number.isFinite(new Date(form.endsAt).getTime()) && (
                  <p className="text-xs text-muted-foreground">แสดงผล: {formatThaiDateTime(new Date(form.endsAt).toISOString())}</p>
                )}
              </div>
            </div>
            {hasDoubleBeYear && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                <span>ตรวจพบปีที่อาจบวก พ.ศ. ซ้ำ (เช่น 2569 แทน ค.ศ. 2026) ทำให้แสดงผลเป็นปี 3112</span>
                <Button type="button" size="xs" variant="outline" onClick={fixDoubleBeYear} disabled={saving}>
                  แก้ปีให้ถูกต้อง (-543 ปี)
                </Button>
              </div>
            )}
            <p className="text-xs text-muted-foreground">เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มต้น สามารถกำหนดกิจกรรมข้ามวันได้</p>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={saving} onClick={() => changeOpen(false)}>ยกเลิก</Button>
              <Button type="submit" disabled={saving}>{saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}{saving ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
