import { motion } from 'framer-motion';
import { BellOff, LogOut, Menu, Mic, Moon, Plus, RotateCcw, Search, Settings, Sun, Trash2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { IS_DEMO, IS_ON_DEVICE } from '../lib/api';
import { NAV, TAB_ROUTES } from '../lib/navigation';
import { isNative } from '../lib/native/bridge';
import { unlockAudio, isAudioUnlocked, onAudioUnlock } from '../lib/audio/player';
import { useAlarms } from '../store/alarms';
import { useAuth } from '../store/auth';
import { useTranslation, useUi } from '../store/ui';
import { AuroraBackground } from './AuroraBackground';
import { CaptureSheet } from './CaptureSheet';
import { ConnectionBar } from './ConnectionBar';
import { MoreSheet, resetDemo } from './MoreSheet';
import { NextAlarmBar } from './NextAlarmBar';

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform);

export function AppShell({ children }: { children: ReactNode }) {
  const { dict } = useTranslation();
  const ui = useUi();
  const location = useLocation();
  const signOut = useAuth((s) => s.signOut);
  const ringingCount = useAlarms((s) => s.ringing.length);
  const armedCount = useAlarms((s) => s.armed.length);
  // Subscribed, so the prompt leaves the moment sound is allowed — it used to
  // linger until something else happened to redraw the shell.
  const [audioReady, setAudioReady] = useState(isAudioUnlocked);
  useEffect(() => {
    const off = onAudioUnlock(setAudioReady);
    return () => void off();
  }, []);

  // Ctrl/Cmd-K opens search, Ctrl/Cmd-J starts voice.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        ui.setCommandPalette(!ui.commandPaletteOpen);
      }
      if (meta && event.key.toLowerCase() === 'j') {
        event.preventDefault();
        void unlockAudio();
        ui.setVoiceOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ui]);

  const tabs = NAV.filter((entry) => TAB_ROUTES.includes(entry.to));
  const renderTab = ({ to, icon: Icon, key, end }: (typeof NAV)[number]) => (
    <NavLink key={to} to={to} end={end} className={({ isActive }) => `tabbar__item ${isActive ? 'is-active' : ''}`}>
      <Icon size={20} />
      <span>{dict.nav[key]}</span>
      {key === 'alarms' && armedCount > 0 && <span className="tabbar__badge mono">{armedCount}</span>}
    </NavLink>
  );

  return (
    <div className="shell">
      <AuroraBackground />

      <nav className="rail glass" aria-label={dict.app.name}>
        <div className="rail__brand" title={dict.app.tagline}>
          <span className="rail__logo">◈</span>
        </div>

        <div className="rail__items">
          {NAV.map(({ to, icon: Icon, key, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `rail__item ${isActive ? 'is-active' : ''}`}
              title={dict.nav[key]}
            >
              {location.pathname === to && (
                <motion.span layoutId="rail-active" className="rail__active" transition={{ type: 'spring', stiffness: 350, damping: 30 }} />
              )}
              <Icon size={20} />
              <span className="rail__label">{dict.nav[key]}</span>
              {key === 'alarms' && armedCount > 0 && <span className="rail__badge mono">{armedCount}</span>}
            </NavLink>
          ))}
        </div>

        <div className="rail__footer">
          <NavLink to="/trash" className={({ isActive }) => `rail__item ${isActive ? 'is-active' : ''}`} title={dict.nav.trash}>
            <Trash2 size={19} />
            <span className="rail__label">{dict.nav.trash}</span>
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `rail__item ${isActive ? 'is-active' : ''}`} title={dict.nav.settings}>
            <Settings size={19} />
            <span className="rail__label">{dict.nav.settings}</span>
          </NavLink>
          {IS_DEMO ? (
            <button
              className="rail__item"
              title={dict.demo.reset}
              onClick={() => void resetDemo(dict.demo.resetConfirm)}
            >
              <RotateCcw size={19} />
              <span className="rail__label">{dict.demo.reset}</span>
            </button>
          ) : IS_ON_DEVICE ? null : (
            // A phone that keeps its own data has no account to sign out of,
            // and "signing out" of local storage would mean erasing it.
            <button className="rail__item" onClick={() => void signOut()} title={dict.nav.signOut}>
              <LogOut size={19} />
              <span className="rail__label">{dict.nav.signOut}</span>
            </button>
          )}
        </div>
      </nav>

      <div className="shell__main">
        <header className="topbar">
          <button className="topbar__search glass" onClick={() => ui.setCommandPalette(true)}>
            <Search size={16} />
            <span className="grow truncate faint">{dict.common.searchPlaceholder}</span>
            <kbd className="palette__kbd">{IS_MAC ? '⌘K' : 'Ctrl K'}</kbd>
          </button>

          <ConnectionBar />
          <NextAlarmBar />

          <button
            className="btn btn-icon"
            onClick={() => ui.setTheme(ui.theme === 'dark' ? 'light' : 'dark')}
            aria-label={dict.settings.theme}
          >
            {ui.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          <motion.button
            className={`voice-fab ${ringingCount > 0 ? 'is-muted' : ''}`}
            onClick={async () => {
              await unlockAudio();
              ui.setVoiceOpen(true);
            }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            aria-label={dict.voice.tapToSpeak}
            title={`${dict.voice.tapToSpeak} (${IS_MAC ? '⌘J' : 'Ctrl J'})`}
          >
            <Mic size={19} />
          </motion.button>
        </header>

        <main className="shell__content">{children}</main>
      </div>

      <nav className="tabbar glass" aria-label={dict.app.name}>
        {tabs.slice(0, 2).map(renderTab)}
        <button className="tabbar__add" onClick={() => ui.setCapture(true)} aria-label={dict.item.newItem}>
          <Plus size={24} />
        </button>
        {tabs.slice(2).map(renderTab)}
        <button
          className={`tabbar__item ${TAB_ROUTES.includes(location.pathname) ? '' : 'is-active'}`}
          onClick={() => ui.setMore(true)}
          aria-haspopup="dialog"
        >
          <Menu size={20} />
          <span>{dict.nav.more}</span>
        </button>
      </nav>

      <CaptureSheet />
      <MoreSheet />

      {/* Not on a phone: there the OS plays the alarm, with nothing to unlock. */}
      {!audioReady && !isNative() && <AudioUnlockPrompt />}
    </div>
  );
}

/**
 * Browsers refuse to play audio before the page has been interacted with, so
 * an alarm set now could ring silently later. One tap fixes it, and saying so
 * plainly is better than a silent failure at 6 a.m.
 */
function AudioUnlockPrompt() {
  const { dict } = useTranslation();
  const requestNotifications = useAlarms((s) => s.requestNotifications);

  return (
    // A slim pill, not a card: it has one thing to say and one button, and it
    // sits over every screen until the first tap — on a phone the old card
    // covered a third of whatever was underneath.
    <motion.div
      className="audio-unlock glass"
      role="status"
      title={dict.reminder.audioUnlockBody}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.2, type: 'spring', stiffness: 220, damping: 24 }}
    >
      <BellOff size={15} className="audio-unlock__icon" aria-hidden />
      <span className="audio-unlock__text">{dict.reminder.audioUnlockTitle}</span>
      <span className="sr-only">{dict.reminder.audioUnlockBody}</span>
      <button
        className="btn btn-primary btn-sm"
        onClick={async () => {
          await unlockAudio();
          await requestNotifications();
        }}
      >
        {dict.reminder.audioUnlock}
      </button>
    </motion.div>
  );
}
