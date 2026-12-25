import React from 'react';
import type { User } from 'firebase/auth';
import { getStandaloneBrowserUrl } from '../lib/firebase';
import { sfx } from '../lib/sfx';

interface ArcadeHudProps {
  user: User | null;
  muted: boolean;
  crtOn: boolean;
  onToggleMute: () => void;
  onToggleCrt: () => void;
  onGoHome: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  roomBadge?: string | null;
}

export const ArcadeHud: React.FC<ArcadeHudProps> = ({
  user,
  muted,
  crtOn,
  onToggleMute,
  onToggleCrt,
  onGoHome,
  onSignIn,
  onSignOut,
  roomBadge,
}) => {
  return (
    <header className="arcade-hud">
      <div className="arcade-hud-inner">
        <button
          type="button"
          className="hud-brand"
          onClick={() => {
            sfx.click();
            onGoHome();
          }}
        >
          <span className="hud-brand-mark" aria-hidden="true">
            EF
          </span>
          <div>
            <div className="font-pixel" style={{ fontSize: '0.74rem', color: 'var(--gold)' }}>
              ESM FAMIL
            </div>
            <div className="font-arcade hud-brand-sub" style={{ fontSize: '0.68rem', color: '#cbd5e8', marginTop: '2px' }}>
              8-BIT FAMILY PARTY
            </div>
          </div>
        </button>

        <div className="hud-actions">
          {roomBadge && (
            <span className="px-badge px-badge-sole stamp-pop" title="Active Room">
              ROOM {roomBadge}
            </span>
          )}

          <button
            type="button"
            className={`px-btn px-btn-sm ${muted ? 'px-btn-dark' : 'px-btn-emerald'}`}
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute 8-bit sound' : 'Mute 8-bit sound'}
          >
            {muted ? 'SFX: OFF' : 'SFX: ON'}
          </button>

          <button
            type="button"
            className={`px-btn px-btn-sm ${crtOn ? 'px-btn-cobalt' : 'px-btn-dark'}`}
            onClick={() => {
              sfx.click();
              onToggleCrt();
            }}
            aria-label="Toggle retro CRT scanlines"
          >
            {crtOn ? 'CRT: ON' : 'CRT: OFF'}
          </button>

          {user && !user.isAnonymous ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <span
                className="font-body"
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  color: '#dbe7ff',
                  maxWidth: 140,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user.displayName || user.email || 'Signed In'}
              </span>
              <button
                type="button"
                className="px-btn px-btn-dark px-btn-sm"
                onClick={() => {
                  sfx.click();
                  onSignOut();
                }}
              >
                SIGN OUT
              </button>
            </div>
          ) : (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              {user?.isAnonymous && (
                <span className="px-badge px-badge-unique" title="Playing instantly as a guest">
                  GUEST READY
                </span>
              )}
              <button
                type="button"
                className="px-btn px-btn-gold px-btn-sm"
                onClick={() => {
                  sfx.click();
                  onSignIn();
                }}
              >
                GOOGLE SIGN-IN
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="hud-ribbon-trim" aria-hidden="true" />
    </header>
  );
};

interface AuthErrorBannerProps {
  message: string | null;
  needsStandaloneTab: boolean;
  onDismiss: () => void;
}

export const AuthErrorBanner: React.FC<AuthErrorBannerProps> = ({
  message,
  needsStandaloneTab,
  onDismiss,
}) => {
  if (!message && !needsStandaloneTab) return null;
  const standaloneUrl = getStandaloneBrowserUrl();

  return (
    <div className="px-alert" role="alert">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <strong className="font-arcade" style={{ fontSize: '0.88rem' }}>
          {message || 'Sign-in requires a standalone browser tab.'}
        </strong>
        {needsStandaloneTab && standaloneUrl && (
          <a
            href={standaloneUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-btn px-btn-gold px-btn-sm"
            style={{ width: 'fit-content' }}
          >
            OPEN IN BROWSER TO SIGN IN
          </a>
        )}
      </div>
      <button type="button" className="px-btn px-btn-sm" onClick={onDismiss}>
        DISMISS
      </button>
    </div>
  );
};
