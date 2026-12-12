import {
  Building2,
  Download,
  Eye,
  EyeOff,
  FileUp,
  GraduationCap,
  Home,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Moon,
  PiggyBank,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ALL_MENUS } from '../data/categories';
import type { AppConfig, MenuId } from '../types/finance';

interface Props {
  config: AppConfig;
  activeMenu: MenuId;
  onSelectMenu: (menu: MenuId) => void;
  onTogglePrivacy: () => void;
  onToggleTheme: () => void;
  onQuickExport: () => void;
  children: ReactNode;
}

const MENU_ICONS: Record<MenuId, typeof LayoutDashboard> = {
  synthese: LayoutDashboard,
  import: FileUp,
  comptes: Building2,
  'livret-a': PiggyBank,
  'credit-immo': Home,
  etudiant: GraduationCap,
  conseils: Lightbulb,
  parametres: Settings,
};

const STATUS_LABELS: Record<AppConfig['profile']['status'], string> = {
  etudiant: 'Profil Étudiant',
  salarie: 'Profil Salarié',
  cadre: 'Profil Cadre',
  independant: 'Profil Indépendant',
  fonctionnaire: 'Profil Fonctionnaire',
  retraite: 'Profil Retraité',
  autre: 'Profil Personnel',
};

export function AppShell({
  config,
  activeMenu,
  onSelectMenu,
  onTogglePrivacy,
  onToggleTheme,
  onQuickExport,
  children,
}: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const orderedMenus = config.preferences.menuOrder
    .filter((id) => config.preferences.visibleMenus.includes(id) || id === 'parametres' || id === 'synthese')
    .map((id) => ALL_MENUS.find((m) => m.id === id)!)
    .filter(Boolean);

  const currentMeta = ALL_MENUS.find((m) => m.id === activeMenu) || ALL_MENUS[0];
  const initials = (config.profile.firstName || 'U').slice(0, 2).toUpperCase();
  const isDark =
    config.preferences.theme === 'dark' ||
    (config.preferences.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const handleNav = (id: MenuId) => {
    onSelectMenu(id);
    setDrawerOpen(false);
  };

  return (
    <div className="app-layout">
      <div
        className={`sidebar-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />

      <aside className={`sidebar ${drawerOpen ? 'open' : ''}`} aria-label="Navigation principale">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <ShieldCheck size={19} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="brand-title">ClairSolde</div>
            <div className="brand-sub">Banque 100 % locale</div>
          </div>
          <button
            type="button"
            className="btn-icon mobile-menu-btn"
            aria-label="Fermer le menu"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Pilotage</div>
          {orderedMenus.map((menu) => {
            const Icon = MENU_ICONS[menu.id];
            const isActive = activeMenu === menu.id;
            let badge: string | null = null;
            if (menu.id === 'comptes' && config.transactions.length > 0) {
              badge = String(config.transactions.length);
            } else if (menu.id === 'credit-immo' && config.mortgages.length > 0) {
              badge = String(config.mortgages.length);
            } else if (menu.id === 'etudiant' && config.studentLoans.length > 0) {
              badge = String(config.studentLoans.length);
            }
            return (
              <button
                key={menu.id}
                id={`nav-${menu.id}`}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => handleNav(menu.id)}
              >
                <Icon size={17} />
                <span>{menu.label}</span>
                {badge && <span className="nav-badge">{badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="offline-pill" title="Aucune requête réseau externe — Traitement 100% sur votre appareil">
            <ShieldCheck size={15} />
            <span>Hors-ligne · 0 donnée cloud</span>
          </div>

          <div className="profile-chip">
            <div className="profile-avatar">{initials}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {config.profile.firstName || 'Utilisateur'}
              </div>
              <div className="text-muted" style={{ fontSize: 11.5 }}>
                {STATUS_LABELS[config.profile.status]}
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="main-wrapper">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn-icon mobile-menu-btn"
              aria-label="Ouvrir le menu"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={18} />
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 className="topbar-title">{currentMeta.label}</h1>
              <div className="topbar-sub">{currentMeta.description}</div>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              id="btn-quick-import"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleNav('import')}
            >
              <FileUp size={15} /> Importer un relevé
            </button>
            <button
              id="btn-quick-export"
              type="button"
              className="btn-icon"
              title="Exporter le fichier de configuration portable (.clairsolde.json)"
              aria-label="Exporter la sauvegarde"
              onClick={onQuickExport}
            >
              <Download size={16} />
            </button>
            <button
              id="btn-privacy-toggle"
              type="button"
              className={`btn-icon ${config.preferences.privacyMode ? 'active' : ''}`}
              title={config.preferences.privacyMode ? 'Afficher les montants' : 'Mode discret (masquer les montants)'}
              aria-label="Mode discret"
              onClick={onTogglePrivacy}
            >
              {config.preferences.privacyMode ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            <button
              id="btn-theme-toggle"
              type="button"
              className="btn-icon"
              title={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
              aria-label="Changer le thème"
              onClick={onToggleTheme}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
