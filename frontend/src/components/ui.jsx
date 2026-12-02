import React from "react";
import { Link } from "react-router-dom";

export function Card({ children, className = "" }) {
  return (
    <div className={`bg-white rounded-field border border-field-100 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function Pill({ children, tone = "neutral" }) {
  const tones = {
    neutral: "bg-field-50 text-field-700",
    good: "bg-field-100 text-field-700",
    warn: "bg-grain-100 text-grain-600",
    bad: "bg-soil-400/10 text-soil-600",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function StatusPill({ status, labels }) {
  const map = {
    Available: { tone: "good", label: "Available" },
    Allocated: { tone: "neutral", label: "Allocated" },
    Maintenance: { tone: "bad", label: "Under maintenance" },
    "Pending Approval": { tone: "warn", label: "Pending approval" },
    Approved: { tone: "good", label: "Approved" },
    Rejected: { tone: "bad", label: "Rejected" },
    Completed: { tone: "neutral", label: "Completed" },
  };
  const m = map[status] || { tone: "neutral", label: status };
  return <Pill tone={m.tone}>{labels?.[status] || m.label}</Pill>;
}

export function PrimaryButton({ children, className = "", ...props }) {
  return (
    <button
      className={`focus-ring inline-flex items-center justify-center gap-2 rounded-field bg-field-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-field-700 disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ children, className = "", ...props }) {
  return (
    <button
      className={`focus-ring inline-flex items-center justify-center gap-2 rounded-field border border-field-600 px-5 py-3 text-sm font-semibold text-field-700 transition hover:bg-field-50 disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function BackLink({ to, label = "Back" }) {
  return (
    <Link to={to} className="focus-ring inline-flex items-center gap-1 text-sm text-field-700 hover:underline">
      ← {label}
    </Link>
  );
}

export function SectionEyebrow({ children }) {
  return <p className="text-xs font-semibold uppercase tracking-widest text-field-400">{children}</p>;
}
