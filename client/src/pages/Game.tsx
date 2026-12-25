import {
  Clock,
  Film,
  Link2,
  LogOut,
  MessageSquare,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Canvas } from '../components/Canvas';
import { ChatBox } from '../components/ChatBox';
import { Leaderboard } from '../components/Leaderboard';
import { PlayerList } from '../components/PlayerList';
import { ReplayModal } from '../components/ReplayModal';
import { RoundEndOverlay } from '../components/RoundEndOverlay';
import { Toolbar } from '../components/Toolbar';
import { WordChoiceModal } from '../components/WordChoiceModal';
import { WordDisplay } from '../components/WordDisplay';
import { useGame } from '../context/GameContext';
import { socket } from '../socket';
import { DrawTool } from '../types';

export function Game() {
  const {
    roomId,
    playerId,
    hostId,
    phase,
    round,
    totalRounds,
    drawerId,
    maskedWord,
    word,
    wordLength,
    timeLeft,
    players,
    settings,
    wordOptions,
    roundEndData,
    gameOverData,
    lastRoundData,
    messages,
    soundEnabled,
    chooseWord,
    sendGuess,
    sendChat,
    kickPlayer,
    votekick,
    reportPlayer,
    reportedPlayerIds,
    backToLobby,
    leaveRoom,
    toggleSound,
    addToast,
  } = useGame();

  const [color, setColor] = useState('#000000');
  const [size, setSize] = useState(10);
  const [tool, setTool] = useState<DrawTool>('pen');
  const [showReplay, setShowReplay] = useState(false);

  const me = players.find((p) => p.id === playerId);
  const isHost = playerId === hostId;
  const isDrawer = Boolean(playerId && drawerId === playerId);
  const hasGuessed = Boolean(me?.hasGuessed);
  const isSpectator = Boolean(me?.isSpectator);
  const drawerName = players.find((p) => p.id === drawerId)?.name || 'Someone';

  const handleUndo = useCallback(() => {
    if (!isDrawer || phase !== 'drawing') return;
    socket.emit('draw_undo', {});
  }, [isDrawer, phase]);

  const handleClear = useCallback(() => {
    if (!isDrawer || phase !== 'drawing') return;
    socket.emit('canvas_clear', {});
  }, [isDrawer, phase]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isDrawer || phase !== 'drawing') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, isDrawer, phase]);

  const handleChatOrGuess = (text: string) => {
    if (phase === 'drawing' && !isDrawer && !hasGuessed && !isSpectator) {
      sendGuess(text);
    } else {
      sendChat(text);
    }
  };

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/room/${roomId}`;
    try {
      await navigator.clipboard.writeText(url);
      addToast('Invite link copied!', 'success');
    } catch {
      addToast(`Invite link: ${url}`, 'info');
    }
  };

  if (phase === 'game_over' && gameOverData) {
    return (
      <Leaderboard
        data={gameOverData}
        isHost={isHost}
        onBackToLobby={backToLobby}
        onLeave={leaveRoom}
      />
    );
  }

  let chatPlaceholder = 'Type your guess here…';
  if (isDrawer) {
    chatPlaceholder = 'Chat with guessed players (no spoilers)…';
  } else if (hasGuessed) {
    chatPlaceholder = 'You guessed it! Chat with others who guessed…';
  } else if (isSpectator) {
    chatPlaceholder = 'Spectator chat…';
  } else if (phase !== 'drawing') {
    chatPlaceholder = 'Chat…';
  }

  return (
    <div className="game-page">
      <header className="game-header card">
        <div className="header-left">
          <div className="round-badge">
            Round {round}/{totalRounds}
          </div>
          <div
            className={`timer-badge ${
              phase === 'drawing' && timeLeft <= 10 ? 'timer-urgent' : ''
            }`}
          >
            <Clock size={15} strokeWidth={2.3} aria-hidden="true" />
            <span>{timeLeft}s</span>
          </div>
        </div>

        <WordDisplay
          phase={phase}
          isDrawer={isDrawer}
          hasGuessed={hasGuessed}
          word={word}
          maskedWord={maskedWord}
          wordLength={wordLength}
          wordMode={settings.wordMode}
          drawerName={drawerName}
        />

        <div className="header-right">
          {lastRoundData && lastRoundData.strokes.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              title="Replay last round"
              onClick={() => setShowReplay(true)}
            >
              <Film size={15} strokeWidth={2.1} aria-hidden="true" />
              <span>Replay</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            title="Copy invite link"
            onClick={handleCopyInvite}
          >
            <Link2 size={14} strokeWidth={2.1} aria-hidden="true" />
            <span>{roomId}</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            title={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
            aria-label={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
            onClick={toggleSound}
          >
            {soundEnabled ? (
              <Volume2 size={15} strokeWidth={2.1} aria-hidden="true" />
            ) : (
              <VolumeX size={15} strokeWidth={2.1} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            onClick={leaveRoom}
          >
            <LogOut size={14} strokeWidth={2.1} aria-hidden="true" />
            <span>Leave</span>
          </button>
        </div>
      </header>

      <main className="game-layout">
        <aside className="card game-players-panel">
          <div className="panel-heading">
            <h3>
              <Users size={16} strokeWidth={2.1} aria-hidden="true" />
              <span>
                Players ({players.length}/{settings.maxPlayers})
              </span>
            </h3>
          </div>
          <PlayerList
            players={players}
            currentPlayerId={playerId}
            hostId={hostId}
            drawerId={drawerId}
            inGame={true}
            showTurnDeltas={phase === 'round_end'}
            reportedIds={reportedPlayerIds}
            onKick={kickPlayer}
            onVotekick={votekick}
            onReport={reportPlayer}
          />
        </aside>

        <section className="game-canvas-panel">
          <div className="canvas-wrapper card">
            <Canvas
              isDrawer={isDrawer}
              canDraw={phase === 'drawing'}
              color={color}
              size={size}
              tool={tool}
            />

            {!isDrawer && phase === 'choosing_word' && (
              <div className="canvas-status-banner">
                <Sparkles size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>{drawerName} is choosing a word…</span>
              </div>
            )}
          </div>

          {isDrawer && phase === 'drawing' && (
            <div className="toolbar-wrapper card">
              <Toolbar
                color={color}
                size={size}
                tool={tool}
                onColorChange={setColor}
                onSizeChange={setSize}
                onToolChange={setTool}
                onUndo={handleUndo}
                onClear={handleClear}
              />
            </div>
          )}
        </section>

        <aside className="card game-chat-panel">
          <div className="panel-heading">
            <h3>
              <MessageSquare size={16} strokeWidth={2.1} aria-hidden="true" />
              <span>Game Chat</span>
            </h3>
          </div>
          <ChatBox
            messages={messages}
            disabled={false}
            placeholder={chatPlaceholder}
            onSubmit={handleChatOrGuess}
          />
        </aside>
      </main>

      {isDrawer && phase === 'choosing_word' && wordOptions.length > 0 && (
        <WordChoiceModal
          options={wordOptions}
          timeLeft={timeLeft}
          onSelect={chooseWord}
        />
      )}

      {phase === 'round_end' && roundEndData && (
        <RoundEndOverlay data={roundEndData} players={players} />
      )}

      {showReplay && lastRoundData && (
        <ReplayModal
          word={lastRoundData.word}
          strokes={lastRoundData.strokes}
          onClose={() => setShowReplay(false)}
        />
      )}
    </div>
  );
}
