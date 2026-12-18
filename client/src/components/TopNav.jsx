import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Mic, BookOpen, History as HistoryIcon, Settings as SettingsIcon, User as UserIcon,
} from "lucide-react";
import StreakCounter from "@/components/practice/StreakCounter";

const pill =
  "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition hover:border-primary/40";
const iconPill =
  "inline-flex items-center justify-center rounded-full border p-2 transition hover:border-primary/40";

function navClass(base, active) {
  return `${base} ${
    active ? "border-primary bg-primary text-primary-foreground hover:border-primary" : "border-border bg-card text-stone-600"
  }`;
}

const LINKS = [
  { to: "/", label: "Practice", icon: Mic },
  { to: "/vocabulary", label: "Vocabulary", icon: BookOpen },
  { to: "/history", label: "Progress", icon: HistoryIcon },
];

export default function TopNav() {
  const { pathname } = useLocation();
  const isActive = (path) => (path === "/" ? pathname === "/" : pathname.startsWith(path));

  return (
    <header className="sticky top-0 z-10 border-b border-border/70 bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2" title="Go to practice">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Mic className="h-4 w-4" />
            </div>
            <span className="font-heading text-lg font-semibold tracking-tight text-foreground">SpeaKen</span>
          </Link>
          <StreakCounter />
        </div>

        <nav className="flex items-center gap-2">
          {LINKS.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className={navClass(pill, isActive(to))}>
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
          <Link to="/profile" title="Profile" className={navClass(iconPill, isActive("/profile"))}>
            <UserIcon className="h-4 w-4" />
          </Link>
          <Link to="/settings" title="Settings" className={navClass(iconPill, isActive("/settings"))}>
            <SettingsIcon className="h-4 w-4" />
          </Link>
        </nav>
      </div>
    </header>
  );
}
