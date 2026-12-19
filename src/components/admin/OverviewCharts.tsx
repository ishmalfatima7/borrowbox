"use client";

import { useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, CartesianGrid, Legend,
  PieChart, Pie, Cell, Tooltip, XAxis, YAxis,
} from "recharts";
import type { AdminOverviewPayload } from "@/lib/admin-data";
import { formatDay } from "@/lib/booking";
import { countLabel } from "@/lib/ledger";
import { formatPkr } from "@/lib/pricing";

const colors: Record<string, string> = {
  Cash: "#1d4ed8", Easypaisa: "#047857", JazzCash: "#be123c", Raast: "#a16207",
};
const panel = "min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const empty = <p className="py-12 text-center text-sm text-slate-500">No records in this range.</p>;

export function OverviewCharts({ charts }: { charts: AdminOverviewPayload["charts"] }) {
  const [pickup, setPickup] = useState(false);
  const groups = pickup ? charts.byPickupPoint : charts.byCategory;
  const total = charts.paymentMix.reduce((sum, item) => sum + item.value, 0);
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className={panel + " xl:col-span-2"}>
        <h2 className="text-sm font-bold">Platform Commission by Day (PKR)</h2>
        <p className="mt-1 text-xs text-slate-500">12% owner commission · Earned on return, pending by request date.</p>
        {!charts.byDay.length ? empty : (
          <div className="mt-4 h-56 text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.byDay} margin={{ top: 6, right: 12 }}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" tickFormatter={day => formatDay(day, false)} tickLine={false} />
                <YAxis width={85} tickLine={false} axisLine={false} tickFormatter={formatPkr} allowDecimals={false} />
                <Tooltip formatter={value => formatPkr(Number(value))} labelFormatter={day => formatDay(String(day))} />
                <Legend iconType="circle" />
                <Bar dataKey="earned" name="Earned" fill="#047857" maxBarSize={54} radius={[5, 5, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#d97706" maxBarSize={54} radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Rentals by {pickup ? "Pickup Point" : "Category"}</h2>
          <div className="flex rounded-lg bg-slate-100 p-1">
            {["Category", "Pickup Point"].map((label, i) => (
              <button key={label} type="button" aria-pressed={pickup === Boolean(i)}
                onClick={() => setPickup(Boolean(i))}
                className="rounded-md px-2 py-1.5 text-xs font-semibold aria-pressed:bg-white aria-pressed:text-emerald-800 aria-pressed:shadow-sm">
                {label}
              </button>
            ))}
          </div>
        </div>
        {!groups.length ? empty : (
          <div className="mt-5 h-60 text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groups}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" tickLine={false} fontSize={11} height={64} interval={0}
                  angle={groups.length > 2 ? -18 : 0} textAnchor={groups.length > 2 ? "end" : "middle"}
                  tickFormatter={value => value.replace("UVAS Business School Block", "Business School").replace("Presentation & Academic", "Academic").replace("Photography & Video", "Photography")} />
                <YAxis width={30} allowDecimals={false} domain={[0, "dataMax + 1"]} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="count" name="Rentals" fill="#0f766e" maxBarSize={56} radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
      <section className={panel}>
        <h2 className="text-sm font-bold">Payment Method Mix</h2>
        {!total ? empty : (
          <>
            <div className="relative h-52 text-xs">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={charts.paymentMix} dataKey="value" nameKey="name" innerRadius={60} outerRadius={86} paddingAngle={2}>
                    {charts.paymentMix.map(entry => <Cell key={entry.name} fill={colors[entry.name] ?? "#475569"} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <p className="pointer-events-none absolute inset-0 grid place-items-center text-sm font-extrabold">
                {countLabel(total, "booking")}
              </p>
            </div>
            <ul className="flex flex-wrap justify-center gap-3 text-xs font-semibold">
              {charts.paymentMix.map(entry => (
                <li key={entry.name} className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ background: colors[entry.name] }} />
                  {entry.name} · {entry.value} ({Math.round(entry.value * 100 / total)}%)
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
