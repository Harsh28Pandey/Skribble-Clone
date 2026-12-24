import { FormEvent, useEffect, useRef, useState } from 'react';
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
      // Ref stops StrictMode from showing the same invite toast twice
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
    <div className="home-page">
      <div className="home-grid">
        <section className="card home-main-card">
          <div className="home-hero">
            <div className="hero">
              <b>👑</b>
              <h1>
                Skribble <span>Clone</span>
              </h1>
              <p>A Multiplayer Drawing &amp; Guessing Game</p>
            </div>
          </div>

          <div className="profile-builder">
            <div className="avatar-preview-wrap">
              <div
                className="avatar-preview"
                style={{ backgroundColor: selectedAvatar.color }}
              >
                <span>{selectedAvatar.emoji}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={cycleRandomAvatar}
              >
                🔀 Randomize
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

              <div className="avatar-palette">
                {AVATAR_OPTIONS.map((item) => {
                  const active =
                    item.emoji === selectedAvatar.emoji &&
                    item.color === selectedAvatar.color;
                  return (
                    <button
                      key={item.emoji}
                      type="button"
                      className={`avatar-chip ${active ? 'active' : ''}`}
                      style={{ backgroundColor: item.color }}
                      onClick={() => setSelectedAvatar(item)}
                      title={`Pick ${item.emoji}`}
                    >
                      {item.emoji}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="home-bottom">
            <div className="home-actions">
              <div className="home-cta-group">
                <button
                  type="button"
                  className="btn btn-success btn-lg"
                  disabled={!connected || submitting}
                  onClick={handlePlayPublic}
                >
                  ▶ Play Now
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  disabled={!connected || submitting}
                  onClick={handleCreatePrivate}
                >
                  🔗 Create Private Room
                </button>
              </div>

              <div className="custom-create-toggle">
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setShowCreateSettings((s) => !s)}
                >
                  {showCreateSettings
                    ? '▲ Hide Custom Room Settings'
                    : '⚙️ Customize Room Settings Before Creating'}
                </button>
              </div>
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
                  Join Room
                </button>
              </div>

              <label className="spectator-checkbox">
                <input
                  type="checkbox"
                  checked={joinAsSpectator}
                  onChange={(e) => setJoinAsSpectator(e.target.checked)}
                />
                <span>Join as Spectator (watch & chat without drawing)</span>
              </label>
            </form>
          </div>
        </section>

        <section className="card public-rooms-card">
          <div className="card-header-row">
            <h2>Public Rooms</h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={refreshPublicRooms}
              disabled={!connected || loadingRooms}
            >
              {loadingRooms ? 'Refreshing…' : '↻ Refresh'}
            </button>
          </div>

          {publicRooms.length === 0 ? (
            <div className="empty-rooms">
              <span className="empty-icon">👥</span>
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
                      </div>
                      <div className="public-room-meta">
                        <span>
                          👥 {room.players}/{room.maxPlayers}
                        </span>
                        <span>🔄 {room.rounds} rounds</span>
                        <span>🎯 {room.wordMode}</span>
                        <span>🌍 {room.language.toUpperCase()}</span>
                        <span>{room.inGame ? '🎨 In Game' : '⏳ Lobby'}</span>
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
    </div>
  );
}
