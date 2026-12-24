import { LogOut, RotateCcw, Settings, Trash2 } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { api, IS_DEMO, IS_ON_DEVICE } from '../lib/api';
import { NAV, TAB_ROUTES } from '../lib/navigation';
import { useAuth } from '../store/auth';
import { useTranslation, useUi } from '../store/ui';
import { Modal } from './ui';

export async function resetDemo(question: string) {
  if (!window.confirm(question)) return;
  await api.logout();
  window.location.reload();
}

/** Every screen the phone's tab bar has no room for. */
export function MoreSheet() {
  const { dict } = useTranslation();
  const open = useUi((s) => s.moreOpen);
  const setOpen = useUi((s) => s.setMore);
  const signOut = useAuth((s) => s.signOut);
  const close = () => setOpen(false);

  const screens = [
    ...NAV.filter((entry) => !TAB_ROUTES.includes(entry.to)),
    { to: '/trash', icon: Trash2, key: 'trash' as const },
    { to: '/settings', icon: Settings, key: 'settings' as const },
  ];

  return (
    <Modal open={open} onClose={close} title={dict.nav.more} place="bottom">
      <nav className="more-grid" aria-label={dict.nav.more}>
        {screens.map(({ to, icon: Icon, key }) => (
          <NavLink key={to} to={to} onClick={close} className={({ isActive }) => `more-grid__item ${isActive ? 'is-active' : ''}`}>
            <Icon size={22} />
            <span>{dict.nav[key]}</span>
          </NavLink>
        ))}
      </nav>
      {IS_DEMO && <p className="more-grid__note faint">{dict.demo.short}</p>}
      {IS_DEMO && (
        <button className="btn btn-ghost btn-sm more-grid__exit" onClick={() => void resetDemo(dict.demo.resetConfirm)}>
          <RotateCcw size={15} />
          {dict.demo.reset}
        </button>
      )}
      {!IS_DEMO && !IS_ON_DEVICE && (
        <button className="btn btn-ghost btn-sm more-grid__exit" onClick={() => void signOut()}>
          <LogOut size={15} />
          {dict.nav.signOut}
        </button>
      )}
    </Modal>
  );
}
