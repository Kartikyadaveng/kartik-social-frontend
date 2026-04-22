import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { resolveAssetUrl } from "@/api/client";
import NotificationIcon from "@/components/NotificationIcon";
import {
  Home,
  Search,
  PlusSquare,
  MessageCircle,
  User,
  Globe,
  LogOut,
  Flame,
  Clapperboard,
  Sparkles,
  ShieldAlert,
  LockKeyhole,
} from "lucide-react";

const navItems = [
  { to: "/", icon: Home, label: "Home" },
  { to: "/explore", icon: Search, label: "Discover" },
  { to: "/reels", icon: Clapperboard, label: "Reels" },
  { to: "/create", icon: PlusSquare, label: "Share" },
  { to: "/ai", icon: Sparkles, label: "AI Studio" },
  { to: "/settings", icon: LockKeyhole, label: "Settings" },
  { to: "/admin", icon: ShieldAlert, label: "Admin" },
  { to: "/messages", icon: MessageCircle, label: "Messages" },
  { to: "/online", icon: Globe, label: "Active" },
];

const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,153,61,0.16),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(255,72,145,0.12),transparent_24%)]" />
      <aside className="fixed left-0 top-0 z-40 h-screen w-20 overflow-y-auto overflow-x-hidden border-r border-border/80 bg-card/90 backdrop-blur-xl scrollbar-thin scrollbar-thumb-gray-700 hover:scrollbar-thumb-gray-500 lg:w-64">
        <div className="flex h-screen flex-col overflow-x-hidden">
          <div className="p-4 py-6">
            <NavLink to="/" className="flex items-center gap-2 px-4">
              <Flame className="h-8 w-8 text-primary" />
              <span className="hidden font-display text-xl font-bold gradient-text lg:block">
                Spark
              </span>
            </NavLink>
          </div>

          <div className="flex-1 overflow-y-auto overflow-x-hidden px-2 scrollbar-thin scrollbar-thumb-gray-700 hover:scrollbar-thumb-gray-500">
            <nav className="flex w-full flex-col gap-2 pb-4">
              {navItems.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-4 rounded-lg px-4 py-3 transition-all hover-lift ${
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`
                  }
                >
                  <Icon className="h-6 w-6 shrink-0" />
                  <span className="hidden text-sm font-medium lg:block">{label}</span>
                </NavLink>
              ))}

              <NavLink
                to="/profile/me"
                className={({ isActive }) =>
                  `flex items-center gap-4 rounded-lg px-4 py-3 transition-all hover-lift ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`
                }
              >
                <User className="h-6 w-6 shrink-0" />
                <span className="hidden text-sm font-medium lg:block">My Profile</span>
              </NavLink>
            </nav>
          </div>

          <div className="p-2 pb-6">
            <button
              onClick={() => {
                logout();
                navigate("/login");
              }}
              className="flex w-full items-center gap-4 rounded-lg px-4 py-3 text-muted-foreground transition-all hover:bg-secondary hover:text-accent"
            >
              <LogOut className="h-6 w-6 shrink-0" />
              <span className="hidden text-sm font-medium lg:block">Log out</span>
            </button>
          </div>
        </div>
      </aside>

      <main className="relative ml-20 flex-1 lg:ml-64">
        <div className="mx-auto max-w-6xl px-4 py-6">
          <div className="mb-6 flex items-center justify-end">
            <NotificationIcon />
          </div>
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">{children}</div>
            <aside className="hidden xl:block">
              <div className="glass-card sticky top-6 rounded-2xl p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-secondary font-display text-lg font-bold text-primary">
                    {user?.avatar ? (
                      <img src={resolveAssetUrl(user.avatar)} alt={user.displayName} className="h-full w-full object-cover" />
                    ) : (
                      user?.displayName?.[0] || "K"
                    )}
                  </div>
                  <div>
                    <p className="font-semibold">{user?.displayName}</p>
                    <p className="text-sm text-muted-foreground">@{user?.username}</p>
                  </div>
                </div>
                <div className="mt-5 rounded-2xl bg-secondary/60 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-primary/80">Your Space</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Catch up on posts, jump into reels, and keep your conversations moving.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AppLayout;
