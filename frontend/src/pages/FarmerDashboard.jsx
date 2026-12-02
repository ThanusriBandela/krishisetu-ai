import React from "react";
import { Link } from "react-router-dom";
import FarmerShell from "../components/FarmerShell.jsx";
import { Card, SectionEyebrow } from "../components/ui.jsx";
import { useAppState } from "../state.jsx";
import { useT } from "../i18n/index.jsx";

export default function FarmerDashboard() {
  const { user } = useAppState();
  const t = useT();
  const actions = [
    { to: "/farmer/request", title: t("reqTitle"), desc: t("reqDesc"), icon: "🚜" },
    { to: "/farmer/allocations", title: t("allocTitle"), desc: t("allocDesc"), icon: "📋" },
    { to: "/farmer/demo", title: t("learnTitle"), desc: t("learnDesc"), icon: "🎬" },
    { to: "/farmer/support", title: t("helpTitle"), desc: t("helpDesc"), icon: "📞" },
  ];
  return (
    <FarmerShell title={`${t("hello")}, ${user.name.split(" ")[0]} 🌾`}>
      <SectionEyebrow>{t("whatToDo")}</SectionEyebrow>
      <div className="mt-3 grid grid-cols-1 gap-3">
        {actions.map((a) => (
          <Link key={a.to} to={a.to}>
            <Card className="flex items-start gap-4 p-4 transition hover:border-field-400">
              <span className="text-2xl">{a.icon}</span>
              <div>
                <p className="font-display text-lg font-semibold text-field-700">{a.title}</p>
                <p className="text-sm text-field-700/70">{a.desc}</p>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </FarmerShell>
  );
}
