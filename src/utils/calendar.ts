import { AcademicCalendar, CalendarMonth, Project, PromesDistribution, TPItem } from '../types/app';

export function getSemesterMonths(calendar: AcademicCalendar, semester: 1 | 2): CalendarMonth[] {
  return semester === 1 ? calendar.semester1 : calendar.semester2;
}

export function countEffectiveWeeks(calendar: AcademicCalendar, semester: 1 | 2): number {
  return getSemesterMonths(calendar, semester).reduce(
    (sum, m) => sum + m.weeks.filter((w) => w.effective).length,
    0
  );
}

export function countTotalWeeks(calendar: AcademicCalendar, semester: 1 | 2): number {
  return getSemesterMonths(calendar, semester).reduce((sum, m) => sum + m.weeks.length, 0);
}

export function getEffectiveJP(project: Project, semester: 1 | 2): number {
  return countEffectiveWeeks(project.calendar, semester) * project.jpPerMinggu;
}

export function getAllocatedJP(atp: TPItem[], semester: 1 | 2): number {
  return atp.filter((t) => t.semester === semester).reduce((sum, t) => sum + (Number(t.jp) || 0), 0);
}

export function promesKey(tpId: string, monthIndex: number, weekNum: number): string {
  return `${tpId}__${monthIndex}__${weekNum}`;
}

export function scoreKey(studentId: string, tpId: string): string {
  return `${studentId}__${tpId}`;
}

/**
 * Automatically distributes each TP's JP into effective weeks of the chosen semester,
 * respecting jpPerMinggu capacity per week and preserving the other semester's distribution.
 */
export function autoDistributePromes(project: Project, semester: 1 | 2): PromesDistribution {
  const months = getSemesterMonths(project.calendar, semester);
  const tps = project.atp.filter((t) => t.semester === semester);
  const monthIndices = new Set(months.map((m) => m.monthIndex));

  // Keep entries from the other semester intact
  const next: PromesDistribution = {};
  Object.entries(project.promes).forEach(([k, v]) => {
    const parts = k.split('__');
    const mIdx = Number(parts[1]);
    if (!monthIndices.has(mIdx)) {
      next[k] = v;
    }
  });

  // Flatten effective slots
  const slots: Array<{ monthIndex: number; weekNum: number; remaining: number }> = [];
  months.forEach((m) => {
    m.weeks.forEach((w) => {
      if (w.effective) {
        slots.push({
          monthIndex: m.monthIndex,
          weekNum: w.weekNum,
          remaining: Math.max(1, project.jpPerMinggu),
        });
      }
    });
  });

  let slotIdx = 0;
  tps.forEach((tp) => {
    let jpLeft = Math.max(0, Number(tp.jp) || 0);
    while (jpLeft > 0 && slotIdx < slots.length) {
      const slot = slots[slotIdx];
      if (slot.remaining <= 0) {
        slotIdx += 1;
        continue;
      }
      const assign = Math.min(jpLeft, slot.remaining);
      const key = promesKey(tp.id, slot.monthIndex, slot.weekNum);
      next[key] = (next[key] || 0) + assign;
      slot.remaining -= assign;
      jpLeft -= assign;
      if (slot.remaining <= 0) {
        slotIdx += 1;
      }
    }
  });

  return next;
}

export function getTpPromesTotal(promes: PromesDistribution, tpId: string, months: CalendarMonth[]): number {
  let total = 0;
  months.forEach((m) => {
    m.weeks.forEach((w) => {
      total += promes[promesKey(tpId, m.monthIndex, w.weekNum)] || 0;
    });
  });
  return total;
}

export function getWeekPromesTotal(promes: PromesDistribution, tps: TPItem[], monthIndex: number, weekNum: number): number {
  return tps.reduce((sum, tp) => sum + (promes[promesKey(tp.id, monthIndex, weekNum)] || 0), 0);
}

export function formatJpValidation(allocated: number, effective: number): {
  status: 'match' | 'over' | 'under';
  message: string;
} {
  const diff = allocated - effective;
  if (diff === 0) {
    return {
      status: 'match',
      message: `Pas! Total alokasi JP (${allocated} JP) sesuai dengan JP efektif kalender akademik (${effective} JP).`,
    };
  }
  if (diff > 0) {
    return {
      status: 'over',
      message: `Melebihi ${diff} JP! Alokasi ATP (${allocated} JP) melebihi kapasitas kalender efektif (${effective} JP).`,
    };
  }
  return {
    status: 'under',
    message: `Kurang ${Math.abs(diff)} JP! Alokasi ATP (${allocated} JP) masih di bawah kapasitas kalender efektif (${effective} JP).`,
  };
}
