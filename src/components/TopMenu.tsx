import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { useApp, AppView } from '../AppContext';
import { AutoSaveIndicator } from './AutoSaveIndicator';
import { Icon } from './Icon';
import { IconName } from '../utils/icons';
import { getTheme, toggleTheme, Theme } from '../utils/theme';
import {
  getStorageBackend,
  SaveDestination,
} from '../storage/SaveDestination';
import { getDonationUrl, noteDonateClicked } from '../utils/donation';

export interface SubMenuItem {
  name: string;
  action: () => void;
  icon?: IconName;
  divider?: boolean;
}

export interface MenuItem {
  name: string;
  view?: AppView;
  subMenu?: SubMenuItem[];
  icon?: IconName;
}

interface TopMenuProps {
  items: MenuItem[];
  currentFilename?: string;
  saveDestination?: SaveDestination;
}

/** Aantal stappen waarin het menu compacter wordt (zie .topmenu-compact-N in styles.css). */
const COMPACT_LEVELS = 5;

export const TopMenu: React.FC<TopMenuProps> = ({ items, currentFilename, saveDestination }) => {
  const { currentView, setCurrentView } = useApp();
  const [openSubmenu, setOpenSubmenu] = useState<number | null>(null);
  const [theme, setTheme] = useState<Theme>(getTheme);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Het menu past zich aan de beschikbare breedte aan: is er te weinig plaats, dan
  // verbergen we stap voor stap minder belangrijke tekst (zie .topmenu-compact-N in
  // styles.css). Zo overlapt niets, ongeacht het aantal tabbladen of de bestandsnaam.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const left = menu.querySelector<HTMLElement>('.topmenu-left');
    const right = menu.querySelector<HTMLElement>('.topmenu-right');
    const tabs = menu.querySelector<HTMLElement>('#minitabs');
    if (!left || !right || !tabs) return;

    const setLevel = (level: number) => {
      for (let i = 1; i <= COMPACT_LEVELS; i++) menu.classList.toggle(`topmenu-compact-${i}`, i <= level);
    };
    const fits = () => {
      const lastTab = tabs.lastElementChild?.getBoundingClientRect();
      const rightBox = right.getBoundingClientRect();
      return (!lastTab || lastTab.right <= rightBox.left - 8) && menu.scrollWidth <= menu.clientWidth;
    };
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      // Op mobiel staan de tabbladen in een uitklapmenu; daar niets verbergen.
      if (window.matchMedia('(max-width: 768px)').matches) {
        setLevel(0);
        return;
      }
      let level = 0;
      setLevel(level);
      while (!fits() && level < COMPACT_LEVELS) setLevel(++level);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };

    fit();
    const observer = new ResizeObserver(schedule);
    observer.observe(menu);
    observer.observe(right);
    // Tekst in de rechterkant (bv. "Opgeslagen om ...") verandert zonder resize van de menubalk.
    const mutations = new MutationObserver(schedule);
    mutations.observe(right, { childList: true, subtree: true, characterData: true });
    document.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      mutations.disconnect();
    };
  }, [items.length, currentFilename, saveDestination]);

  // Close submenu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenSubmenu(null);
        setMobileNavOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, []);

  const handleMenuClick = (item: MenuItem, index: number) => {
    if (item.subMenu) {
      setOpenSubmenu(openSubmenu === index ? null : index);
    } else if (item.view) {
      setCurrentView(item.view);
      setOpenSubmenu(null);
      setMobileNavOpen(false);
    }
  };

  const handleSubMenuClick = (action: () => void) => {
    action();
    setOpenSubmenu(null);
    setMobileNavOpen(false);
  };

  const handleThemeToggle = () => {
    setTheme(toggleTheme());
  };

  const destinationLabel = getStorageBackend(
    saveDestination ?? 'local-file'
  ).shortLabel;
  const donationUrl = getDonationUrl();
  const editingView = currentView === 'editor' || currentView === 'sitplan';
  const currentItem = items.find((item) => item.view && item.view === currentView);

  return (
    <div id="topmenu" ref={menuRef}>
      <div className="topmenu-left">
        <button
          type="button"
          className="topmenu-icon-btn topmenu-hamburger"
          aria-label={mobileNavOpen ? 'Menu sluiten' : 'Menu openen'}
          aria-expanded={mobileNavOpen}
          aria-controls="minitabs"
          onClick={() => {
            setMobileNavOpen(!mobileNavOpen);
            setOpenSubmenu(null);
          }}
        >
          <Icon name={mobileNavOpen ? 'x' : 'menu'} />
        </button>
        <div className="topmenu-brand">
          <span className="topmenu-brand-mark"><Icon name="schema" size={15} strokeWidth={2} /></span>
          <span className="topmenu-brand-text">Eendraadschema</span>
        </div>
        <span className="topmenu-current-view">{currentItem?.name ?? 'Eendraadschema'}</span>
        <ul id="minitabs" className={mobileNavOpen ? 'mobile-open' : undefined}>
          {items.map((item, index) => (
            <li key={index} className="menu-item">
              <a
                id={currentView === item.view ? 'current' : undefined}
                onClick={() => handleMenuClick(item, index)}
                title={item.name}
              >
                {item.icon && <Icon name={item.icon} />}
                <span className="tab-label">{item.name}</span>
                {item.subMenu && <Icon name="chevron-down" size={14} style={{ marginLeft: '-2px', opacity: 0.7 }} />}
              </a>
              {item.subMenu && openSubmenu === index && (
                <ul className="submenu">
                  {item.subMenu.map((subItem, subIndex) =>
                    subItem.divider ? (
                      <li key={subIndex} className="submenu-divider" role="separator" />
                    ) : (
                      <li key={subIndex}>
                        <a onClick={() => handleSubMenuClick(subItem.action)}>
                          {subItem.icon && <Icon name={subItem.icon} />}
                          {subItem.name}
                        </a>
                      </li>
                    )
                  )}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="topmenu-right">
        <button
          type="button"
          className="topmenu-icon-btn"
          title="Ongedaan maken (Ctrl/Cmd+Z)"
          aria-label="Ongedaan maken"
          disabled={!editingView}
          onClick={() => globalThis.undoClicked?.()}
        ><Icon name="undo" /></button>
        <button
          type="button"
          className="topmenu-icon-btn"
          title="Herhalen (Ctrl/Cmd+Y)"
          aria-label="Herhalen"
          disabled={!editingView}
          onClick={() => globalThis.redoClicked?.()}
        ><Icon name="redo" /></button>
        <span className="topmenu-divider" />
        <div className="topmenu-file" title={`Opslaan naar: ${destinationLabel}`}>
          <Icon name="file-text" size={14} style={{ color: 'var(--text-muted)' }} />
          <span className="topmenu-file-name" aria-label="Bestandsnaam">{currentFilename || 'Zonder titel'}</span>
          <span className="topmenu-file-dest">· {destinationLabel}</span>
        </div>
        <AutoSaveIndicator
          autoSaver={globalThis.autoSaver}
          savedLocation={destinationLabel}
        />
        {donationUrl && (
          <a
            className="topmenu-icon-btn topmenu-donate"
            href={donationUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Steun dit project"
            aria-label="Steun dit project"
            onClick={noteDonateClicked}
          ><Icon name="heart" /><span className="topmenu-donate-label">Steun</span></a>
        )}
        <button
          type="button"
          className="topmenu-icon-btn"
          onClick={handleThemeToggle}
          title={theme === 'dark' ? 'Lichte modus' : 'Donkere modus'}
          aria-label={theme === 'dark' ? 'Lichte modus' : 'Donkere modus'}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
      </div>
    </div>
  );
};
