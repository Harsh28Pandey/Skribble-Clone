import {
  ArrowRight,
  ChevronUp,
  Clock,
  Gamepad2,
  Globe,
  Lock,
  Play,
  PlayCircle,
  PlusCircle,
  RefreshCw,
  RotateCw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Target,
  Ticket,
  Users,
  Zap,
} from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { getAvatarLabel, PlayerAvatar } from '../components/PlayerAvatar';
import { SettingsForm } from '../components/SettingsForm';
import { useGame } from '../context/GameContext';
import { AvatarConfig, PublicRoomInfo, RoomSettings } from '../types';
import { AVATAR_OPTIONS } from '../utils/session';

const INITIAL_SETTINGS: RoomSettings = {
  maxPlayers: 8,
  rounds: 3,
  drawTime: 80,
  wordCount: 3,
  hints: 2,
  wordMode: 'normal',
  language: 'en',
  categories: [
    'animals',
    'objects',
    'actions',
    'food',
    'places',
    'professions',
    'sports',
  ],
  isPrivate: true,
  customWords: '',
};

export function Home() {
  const {
    connected,
    playerName,
    avatar,
    inviteRoomCode,
    createRoom,
    joinRoom,
    listPublicRooms,
    addToast,
  } = useGame();

  const [name, setName] = useState(playerName);
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarConfig>(avatar);
  const [joinCode, setJoinCode] = useState(inviteRoomCode || '');
  const [joinAsSpectator, setJoinAsSpectator] = useState(false);
  const [showCreateSettings, setShowCreateSettings] = useState(false);
  const [createSettings, setCreateSettings] =
    useState<RoomSettings>(INITIAL_SETTINGS);
  const [publicRooms, setPublicRooms] = useState<PublicRoomInfo[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const notifiedInviteRef = useRef<string | null>(null);

  useEffect(() => {
    if (inviteRoomCode) {
      setJoinCode(inviteRoomCode);
      if (notifiedInviteRef.current !== inviteRoomCode) {
        notifiedInviteRef.current = inviteRoomCode;
        addToast(
          `You were invited to room ${inviteRoomCode}. Enter your name below to jump right in!`,
          'success',
          7000,
        );
      }
    }
  }, [inviteRoomCode, addToast]);

  const refreshPublicRooms = async () => {
    if (!connected) return;
    setLoadingRooms(true);
    const list = await listPublicRooms();
    setPublicRooms(list);
    setLoadingRooms(false);
  };

  useEffect(() => {
    if (connected) {
      void refreshPublicRooms();
    }
  }, [connected]);

  const ensureValidName = (): string | null => {
    const trimmed = name.trim();
    if (!trimmed) {
      addToast('Please enter your nickname first!', 'error');
      return null;
    }
    return trimmed;
  };

  const handleCreatePrivate = async () => {
    const validName = ensureValidName();
    if (!validName || submitting) return;
    setSubmitting(true);
    await createRoom(
      validName,
      { ...createSettings, isPrivate: true },
      selectedAvatar,
    );
    setSubmitting(false);
  };

  const handlePlayPublic = async () => {
    const validName = ensureValidName();
    if (!validName || submitting) return;
    setSubmitting(true);

    const rooms = await listPublicRooms();
    setPublicRooms(rooms);
    const openRoom = rooms.find((r) => r.players < r.maxPlayers);
    if (openRoom) {
      await joinRoom(
        openRoom.roomId,
        validName,
        selectedAvatar,
        joinAsSpectator,
      );
    } else {
      await createRoom(
        validName,
        { ...createSettings, isPrivate: false },
        selectedAvatar,
      );
    }
    setSubmitting(false);
  };

  const handleJoinWithCode = async (e: FormEvent) => {
    e.preventDefault();
    const validName = ensureValidName();
    const cleanCode = joinCode.trim().toUpperCase();
    if (!validName || submitting) return;
    if (!cleanCode) {
      addToast('Enter a 6-character room code.', 'error');
      return;
    }
    setSubmitting(true);
    await joinRoom(cleanCode, validName, selectedAvatar, joinAsSpectator);
    setSubmitting(false);
  };

  const cycleRandomAvatar = () => {
    const idx = Math.floor(Math.random() * AVATAR_OPTIONS.length);
    setSelectedAvatar(AVATAR_OPTIONS[idx]);
  };

  return (
    <main className="home-page">
      <section className="hero-card" aria-label="Skribble Clone Hero">
        <div className="hero-content">
          <span className="hero-eyebrow">
            <Sparkles size={13} strokeWidth={2.3} aria-hidden="true" />
            <span>Multiplayer Sketch &amp; Guess</span>
          </span>
          <h1>
            Draw Fast. Guess Smarter.{' '}
            <span className="hero-accent">Win the Arena.</span>
          </h1>
          <p className="hero-subtitle">
            Jump straight into live public lobbies or host a custom squad room
            with real-time canvas sync, multi-language word banks, and instant
            replays.
          </p>
          <div className="hero-highlights">
            <span className="hero-highlight-chip">
              <Users size={15} strokeWidth={2.1} aria-hidden="true" />
              <span>Up to 20 Players</span>
            </span>
            <span className="hero-highlight-chip">
              <Globe size={15} strokeWidth={2.1} aria-hidden="true" />
              <span>5 Languages</span>
            </span>
            <span className="hero-highlight-chip">
              <Zap size={15} strokeWidth={2.1} aria-hidden="true" />
              <span>Real-Time 60fps Canvas</span>
            </span>
          </div>
        </div>

        <div className="hero-visual">
          <img
            src="/images/hero-arena.jpg"
            alt="Stylized digital drawing tablet, stylus, game controller, and trophy in a bright gaming studio"
          />
          <div className="hero-visual-overlay" aria-hidden="true" />
        </div>
      </section>

      <div className="home-grid">
        <section className="card home-main-card">
          {inviteRoomCode && (
            <div className="invite-banner">
              <Ticket size={18} strokeWidth={2.1} aria-hidden="true" />
              <span>
                Invite active for room <strong>{inviteRoomCode}</strong>. Enter
                your nickname below and join!
              </span>
            </div>
          )}

          <div className="section-heading-row">
            <h2>Player Profile &amp; Match Setup</h2>
            <span className="muted-tag">{getAvatarLabel(selectedAvatar)}</span>
          </div>

          <div className="profile-builder">
            <div className="avatar-preview-wrap">
              <PlayerAvatar avatar={selectedAvatar} size="lg" />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={cycleRandomAvatar}
              >
                <Shuffle size={14} strokeWidth={2.1} aria-hidden="true" />
                <span>Randomize</span>
              </button>
            </div>

            <div className="name-and-avatars">
              <label htmlFor="player-name-input" className="field-label">
                Nickname
              </label>
              <input
                id="player-name-input"
                type="text"
                maxLength={20}
                placeholder="Enter your nickname"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-input"
              />

              <div className="avatar-palette" role="group" aria-label="Choose player emblem">
                {AVATAR_OPTIONS.map((item) => {
                  const active =
                    item.emoji === selectedAvatar.emoji &&
                    item.color === selectedAvatar.color;
                  const label = getAvatarLabel(item);
                  return (
                    <button
                      key={item.emoji}
                      type="button"
                      className={`avatar-chip ${active ? 'active' : ''}`}
                      style={{ backgroundColor: item.color }}
                      onClick={() => setSelectedAvatar(item)}
                      title={label}
                      aria-label={`Pick ${label}`}
                      aria-pressed={active}
                    >
                      <PlayerAvatar avatar={item} size="xs" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mode-cards-grid">
            <article className="mode-card">
              <div className="mode-thumb-wrap">
                <img
                  src="/images/mode-public-arena.jpg"
                  alt="Multiplayer public drawing arena with player pawns around a canvas stage"
                />
                <span className="mode-thumb-badge is-primary">
                  <Globe size={12} strokeWidth={2.2} aria-hidden="true" />
                  <span>Quick Match</span>
                </span>
              </div>
              <div className="mode-card-body">
                <h3>Public Arena</h3>
                <p>
                  Join an active public room right away or launch an open match.
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  disabled={!connected || submitting}
                  onClick={handlePlayPublic}
                >
                  <Play size={16} strokeWidth={2.3} aria-hidden="true" />
                  <span>Play Now</span>
                </button>
              </div>
            </article>

            <article className="mode-card">
              <div className="mode-thumb-wrap">
                <img
                  src="/images/mode-private-lounge.jpg"
                  alt="Private squad gaming lounge desk with controller, sketchpad, and VIP shield"
                />
                <span className="mode-thumb-badge is-secondary">
                  <Lock size={12} strokeWidth={2.2} aria-hidden="true" />
                  <span>Friends Only</span>
                </span>
              </div>
              <div className="mode-card-body">
                <h3>Private Squad Room</h3>
                <p>
                  Host an invite-only lobby with custom rules and word packs.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary-accent btn-lg"
                  disabled={!connected || submitting}
                  onClick={handleCreatePrivate}
                >
                  <PlusCircle size={16} strokeWidth={2.2} aria-hidden="true" />
                  <span>Create Private Room</span>
                </button>
              </div>
            </article>
          </div>

          <div className="custom-create-toggle">
            <button
              type="button"
              className="link-btn"
              onClick={() => setShowCreateSettings((s) => !s)}
            >
              {showCreateSettings ? (
                <>
                  <ChevronUp size={16} strokeWidth={2.2} aria-hidden="true" />
                  <span>Hide Custom Room Settings</span>
                </>
              ) : (
                <>
                  <SlidersHorizontal size={15} strokeWidth={2.2} aria-hidden="true" />
                  <span>Customize Room Settings Before Creating</span>
                </>
              )}
            </button>
          </div>

          {showCreateSettings && (
            <div className="home-settings-box">
              <SettingsForm
                settings={createSettings}
                onChange={setCreateSettings}
              />
            </div>
          )}

          <form className="join-code-form" onSubmit={handleJoinWithCode}>
            <label htmlFor="room-code-input" className="field-label">
              Join with Room Code
            </label>
            <div className="join-input-row">
              <input
                id="room-code-input"
                type="text"
                maxLength={8}
                placeholder="e.g. ABC234"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="text-input code-input"
              />
              <button
                type="submit"
                className="btn btn-warning"
                disabled={!connected || submitting}
              >
                <span>Join Room</span>
                <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>

            <label className="spectator-checkbox">
              <input
                type="checkbox"
                checked={joinAsSpectator}
                onChange={(e) => setJoinAsSpectator(e.target.checked)}
              />
              <span>Join as Spectator (watch &amp; chat without drawing)</span>
            </label>
          </form>
        </section>

        <section className="card public-rooms-card">
          <div className="card-header-row">
            <h2>
              <Globe size={18} strokeWidth={2.1} aria-hidden="true" />
              <span>Public Rooms</span>
              <span className="muted-tag">{publicRooms.length}</span>
            </h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={refreshPublicRooms}
              disabled={!connected || loadingRooms}
            >
              <RefreshCw
                size={14}
                strokeWidth={2.2}
                className={loadingRooms ? 'spin-icon' : ''}
                aria-hidden="true"
              />
              <span>{loadingRooms ? 'Refreshing…' : 'Refresh'}</span>
            </button>
          </div>

          {publicRooms.length === 0 ? (
            <div className="empty-rooms">
              <div className="empty-icon-wrap" aria-hidden="true">
                <Gamepad2 size={26} strokeWidth={2} />
              </div>
              <p>No active public rooms right now.</p>
              <p className="muted">
                Click <strong>Play Now</strong> to start a new public lobby!
              </p>
            </div>
          ) : (
            <div className="public-rooms-list">
              {publicRooms.map((room) => {
                const isFull = room.players >= room.maxPlayers;
                return (
                  <div key={room.roomId} className="public-room-item">
                    <div>
                      <div className="public-room-title">
                        <strong>{room.hostName}&apos;s Room</strong>
                        <span className="code-tag">{room.roomId}</span>
                        <span
                          className={`room-status-pill ${
                            room.inGame ? 'in-game' : 'in-lobby'
                          }`}
                        >
                          {room.inGame ? (
                            <>
                              <PlayCircle size={12} strokeWidth={2.2} aria-hidden="true" />
                              <span>In Game</span>
                            </>
                          ) : (
                            <>
                              <Clock size={12} strokeWidth={2.2} aria-hidden="true" />
                              <span>Lobby</span>
                            </>
                          )}
                        </span>
                      </div>
                      <div className="public-room-meta">
                        <span>
                          <Users size={13} strokeWidth={2.1} aria-hidden="true" />
                          <span>
                            {room.players}/{room.maxPlayers}
                          </span>
                        </span>
                        <span>
                          <RotateCw size={13} strokeWidth={2.1} aria-hidden="true" />
                          <span>{room.rounds} rounds</span>
                        </span>
                        <span>
                          <Target size={13} strokeWidth={2.1} aria-hidden="true" />
                          <span>{room.wordMode}</span>
                        </span>
                        <span>
                          <Globe size={13} strokeWidth={2.1} aria-hidden="true" />
                          <span>{room.language.toUpperCase()}</span>
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={!connected || isFull || submitting}
                      onClick={async () => {
                        const validName = ensureValidName();
                        if (!validName) return;
                        setSubmitting(true);
                        await joinRoom(
                          room.roomId,
                          validName,
                          selectedAvatar,
                          joinAsSpectator,
                        );
                        setSubmitting(false);
                      }}
                    >
                      {isFull ? 'Full' : 'Join'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
