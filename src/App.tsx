import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArcadeStageBackdrop } from './components/ArcadeFX';
import { AuthErrorBanner, ArcadeHud } from './components/AuthBanner';
import { HomeView } from './components/HomeView';
import { HostView } from './components/HostView';
import { PlayerView } from './components/PlayerView';
import { auth, signInAsGuest, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  createRoom,
  fetchPlayerInRoom,
  fetchRoom,
  joinRoomAsPlayer,
  subscribeHostedRooms,
  wipeRoomCompletely,
} from './lib/roomService';
import { sfx } from './lib/sfx';
import type { RoomDoc, RoomSettings } from './types/game';

type RouteState =
  | { view: 'home'; joinCode: string }
  | { view: 'host'; roomCode: string }
  | { view: 'play'; roomCode: string };

function parseLocation(): RouteState {
  if (typeof window === 'undefined') return { view: 'home', joinCode: '' };
  const pathname = window.location.pathname;
  const hostMatch = pathname.match(/^\/host\/([A-Za-z2-9]{4})\/?$/);
  if (hostMatch) {
    return { view: 'host', roomCode: hostMatch[1].toUpperCase() };
  }
  const playMatch = pathname.match(/^\/play\/([A-Za-z2-9]{4})\/?$/);
  if (playMatch) {
    return { view: 'play', roomCode: playMatch[1].toUpperCase() };
  }
  const joinMatch = pathname.match(/^\/join\/([A-Za-z2-9]{4})\/?$/);
  if (joinMatch) {
    return { view: 'home', joinCode: joinMatch[1].toUpperCase() };
  }
  return { view: 'home', joinCode: '' };
}

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [route, setRoute] = useState<RouteState>(parseLocation);
  const [hostedRooms, setHostedRooms] = useState<RoomDoc[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsStandaloneTab, setNeedsStandaloneTab] = useState(false);
  const [muted, setMuted] = useState(false);
  const [crtOn, setCrtOn] = useState(true);

  const triedAutoGuestRef = useRef(false);
  const guestProviderDisabledRef = useRef(false);

  const navigateTo = useCallback((nextPath: string, nextRoute: RouteState) => {
    window.history.pushState({}, '', nextPath);
    setRoute(nextRoute);
    setErrorMessage(null);
  }, []);

  // Sync browser back/forward buttons
  useEffect(() => {
    const onPop = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Auth listener: silently initializes anonymous guest session for zero-login play
  useEffect(() => {
    let unsubHosted: (() => void) | null = null;
    let mounted = true;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubHosted?.();
      unsubHosted = null;

      if (!currentUser && !triedAutoGuestRef.current) {
        triedAutoGuestRef.current = true;
        void signInAsGuest().then((res) => {
          if (!mounted) return;
          if (!res.user) {
            guestProviderDisabledRef.current = res.providerDisabled;
            setUser(null);
            setAuthReady(true);
          }
        });
        return;
      }

      setUser(currentUser);
      setAuthReady(true);

      if (currentUser) {
        unsubHosted = subscribeHostedRooms(
          currentUser.uid,
          setHostedRooms,
          (err) => {
            setErrorMessage(err instanceof Error ? err.message : 'Unable to fetch your active rooms.');
          }
        );
      } else {
        setHostedRooms([]);
      }
    });

    return () => {
      mounted = false;
      unsubHosted?.();
      unsubAuth();
    };
  }, []);

  const ensureAuthenticated = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    if (!guestProviderDisabledRef.current) {
      const guestRes = await signInAsGuest();
      if (guestRes.user) return guestRes.user;
      guestProviderDisabledRef.current = guestRes.providerDisabled;
    }
    const res = await signInWithGoogle();
    if (res.errorMessage || res.needsStandaloneTab) {
      setErrorMessage(res.errorMessage);
      setNeedsStandaloneTab(res.needsStandaloneTab);
      return null;
    }
    return res.user;
  }, []);

  const handleSignInClick = async () => {
    setErrorMessage(null);
    setNeedsStandaloneTab(false);
    const res = await signInWithGoogle();
    if (res.errorMessage || res.needsStandaloneTab) {
      setErrorMessage(res.errorMessage);
      setNeedsStandaloneTab(res.needsStandaloneTab);
    }
  };

  const handleSignOutClick = async () => {
    await signOutUser();
    navigateTo('/', { view: 'home', joinCode: '' });
  };

  const handleCreateRoom = async (settings: RoomSettings) => {
    setErrorMessage(null);
    setBusyAction('create');
    try {
      const signedUser = await ensureAuthenticated();
      if (!signedUser) return;
      const room = await createRoom(signedUser, settings);
      sfx.join();
      navigateTo(`/host/${room.roomCode}`, { view: 'host', roomCode: room.roomCode });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not create TV room.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinRoom = async (code: string, name: string, avatarId: string) => {
    setErrorMessage(null);
    setBusyAction('join');
    try {
      const signedUser = await ensureAuthenticated();
      if (!signedUser) return;
      const existing = await fetchRoom(code);
      if (!existing) {
        setErrorMessage(`Room "${code}" was not found. Double-check the 4-letter code on the TV!`);
        return;
      }
      const existingPlayer = await fetchPlayerInRoom(existing.roomCode, signedUser.uid);
      if (!existingPlayer && existing.phase !== 'LOBBY') {
        setErrorMessage(
          `Room "${existing.roomCode}" is already in progress (${existing.phase}). Ask the host for a new lobby!`
        );
        return;
      }
      await joinRoomAsPlayer(existing.roomCode, signedUser, name, avatarId);
      sfx.join();
      navigateTo(`/play/${existing.roomCode}`, { view: 'play', roomCode: existing.roomCode });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleWipeHostedRoom = async (code: string) => {
    setBusyAction(`wipe-${code}`);
    try {
      await wipeRoomCompletely(code);
      sfx.click();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not wipe room data.');
    } finally {
      setBusyAction(null);
    }
  };

  const activeRoomBadge =
    route.view === 'host' || route.view === 'play' ? route.roomCode : null;

  return (
    <>
      <ArcadeStageBackdrop />
      <div className={`app-root ${crtOn ? 'crt-active' : ''}`}>
        <ArcadeHud
          user={user}
          muted={muted}
          crtOn={crtOn}
          onToggleMute={() => setMuted(sfx.toggleMute())}
          onToggleCrt={() => setCrtOn((v) => !v)}
          onGoHome={() => navigateTo('/', { view: 'home', joinCode: '' })}
          onSignIn={() => void handleSignInClick()}
          onSignOut={() => void handleSignOutClick()}
          roomBadge={activeRoomBadge}
        />

        <div style={{ maxWidth: 1200, width: '100%', margin: '0 auto', padding: '0.75rem 1rem 0' }}>
          <AuthErrorBanner
            message={errorMessage}
            needsStandaloneTab={needsStandaloneTab}
            onDismiss={() => {
              setErrorMessage(null);
              setNeedsStandaloneTab(false);
            }}
          />
        </div>

        {route.view === 'home' && (
          <HomeView
            user={user}
            initialJoinCode={route.joinCode}
            hostedRooms={hostedRooms}
            busyAction={busyAction}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onResumeHostedRoom={(code) => navigateTo(`/host/${code}`, { view: 'host', roomCode: code })}
            onWipeHostedRoom={handleWipeHostedRoom}
          />
        )}

        {(route.view === 'host' || route.view === 'play') && !authReady && (
          <main className="page-shell">
            <div className="px-card-dark" style={{ padding: '2.5rem', textAlign: 'center' }}>
              <div className="font-pixel bob-8bit" style={{ color: 'var(--gold)' }}>
                POWERING ON...
              </div>
            </div>
          </main>
        )}

        {(route.view === 'host' || route.view === 'play') && authReady && !user && (
          <main className="page-shell">
            <div className="px-card" style={{ padding: '2rem', textAlign: 'center', maxWidth: 480, margin: '2rem auto' }}>
              <h2 className="font-arcade" style={{ marginTop: 0 }}>
                ENTER ROOM {route.roomCode}
              </h2>
              <p className="font-body" style={{ color: 'var(--ink-muted)' }}>
                Sign in with Google to sync your controller or TV stage in real time.
              </p>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="px-btn px-btn-gold"
                  onClick={() => void handleSignInClick()}
                >
                  SIGN IN WITH GOOGLE
                </button>
                <button
                  type="button"
                  className="px-btn"
                  onClick={() => navigateTo('/', { view: 'home', joinCode: route.roomCode })}
                >
                  BACK HOME
                </button>
              </div>
            </div>
          </main>
        )}

        {route.view === 'host' && authReady && user && (
          <HostView
            roomCode={route.roomCode}
            hostUid={user.uid}
            onExitHome={() => navigateTo('/', { view: 'home', joinCode: '' })}
            onError={(msg) => setErrorMessage(msg)}
          />
        )}

        {route.view === 'play' && authReady && user && (
          <PlayerView
            roomCode={route.roomCode}
            user={user}
            onExitHome={() => navigateTo('/', { view: 'home', joinCode: '' })}
            onError={(msg) => setErrorMessage(msg)}
          />
        )}
      </div>
    </>
  );
};
