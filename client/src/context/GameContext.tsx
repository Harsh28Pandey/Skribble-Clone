import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { SERVER_URL, socket } from '../socket';
import {
  AvatarConfig,
  ChatMessagePayload,
  DrawDataPayload,
  GameOverPayload,
  GamePhase,
  GameStatePayload,
  GuessResultPayload,
  PlayerReportedPayload,
  PublicPlayer,
  PublicRoomInfo,
  RoomSettings,
  RoundEndPayload,
  RoundStartPayload,
  Stroke,
  VotekickUpdatePayload,
} from '../types';
import {
  clearRoomToken,
  getRoomToken,
  getTabFingerprint,
  loadProfile,
  parseRoomCodeFromPath,
  saveProfile,
  saveRoomToken,
} from '../utils/session';
import { soundManager } from '../utils/sound';

export interface ToastItem {
  id: string;
  message: string;
  variant: 'error' | 'success' | 'info';
}

export interface CanvasSyncSubscriber {
  onDrawData: (data: DrawDataPayload) => void;
  onCanvasState: (strokes: Stroke[]) => void;
}

const DEFAULT_SETTINGS: RoomSettings = {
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

interface GameContextValue {
  connected: boolean;
  reconnecting: boolean;
  wakingBackend: boolean;
  connectionError: string | null;
  playerId: string | null;
  playerName: string;
  avatar: AvatarConfig;
  setProfile: (name: string, avatar: AvatarConfig) => void;
  inviteRoomCode: string | null;
  setInviteRoomCode: (code: string | null) => void;
  roomId: string | null;
  hostId: string;
  phase: GamePhase;
  round: number;
  totalRounds: number;
  drawerId: string | null;
  maskedWord: string;
  word: string;
  wordLength: number;
  timeLeft: number;
  hintsRevealed: number;
  players: PublicPlayer[];
  settings: RoomSettings;
  wordOptions: string[];
  roundEndData: RoundEndPayload | null;
  gameOverData: GameOverPayload | null;
  lastRoundData: { word: string; strokes: Stroke[] } | null;
  messages: ChatMessagePayload[];
  toasts: ToastItem[];
  soundEnabled: boolean;
  strokesRef: React.MutableRefObject<Stroke[]>;
  subscribeCanvas: (sub: CanvasSyncSubscriber) => () => void;
  createRoom: (
    hostName: string,
    settings: RoomSettings,
    avatar: AvatarConfig,
  ) => Promise<boolean>;
  joinRoom: (
    roomId: string,
    playerName: string,
    avatar: AvatarConfig,
    spectator?: boolean,
  ) => Promise<boolean>;
  leaveRoom: () => void;
  toggleReady: () => void;
  toggleSpectator: () => void;
  updateSettings: (settings: RoomSettings) => void;
  startGame: () => void;
  backToLobby: () => void;
  kickPlayer: (playerId: string, ban?: boolean) => void;
  votekick: (targetId: string) => void;
  reportPlayer: (targetId: string, reason?: string) => void;
  reportedPlayerIds: string[];
  listPublicRooms: () => Promise<PublicRoomInfo[]>;
  chooseWord: (word: string) => void;
  sendGuess: (text: string) => void;
  sendChat: (text: string) => void;
  addToast: (
    message: string,
    variant?: ToastItem['variant'],
    duration?: number,
  ) => void;
  dismissToast: (id: string) => void;
  toggleSound: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const initialProfile = useRef(loadProfile());
  const [connected, setConnected] = useState<boolean>(socket.connected);
  const [hasConnectedOnce, setHasConnectedOnce] = useState<boolean>(
    socket.connected,
  );
  const [wakingBackend, setWakingBackend] = useState<boolean>(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(socket.id ?? null);
  const [playerName, setPlayerName] = useState<string>(
    initialProfile.current.name,
  );
  const [avatar, setAvatar] = useState<AvatarConfig>(
    initialProfile.current.avatar,
  );
  const [inviteRoomCode, setInviteRoomCode] = useState<string | null>(() =>
    parseRoomCodeFromPath(),
  );

  const [roomId, setRoomId] = useState<string | null>(null);
  const [hostId, setHostId] = useState<string>('');
  const [phase, setPhase] = useState<GamePhase>('lobby');
  const [round, setRound] = useState<number>(0);
  const [totalRounds, setTotalRounds] = useState<number>(3);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [maskedWord, setMaskedWord] = useState<string>('');
  const [word, setWord] = useState<string>('');
  const [wordLength, setWordLength] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [hintsRevealed, setHintsRevealed] = useState<number>(0);
  const [players, setPlayers] = useState<PublicPlayer[]>([]);
  const [settings, setSettings] = useState<RoomSettings>(DEFAULT_SETTINGS);
  const [wordOptions, setWordOptions] = useState<string[]>([]);
  const [roundEndData, setRoundEndData] = useState<RoundEndPayload | null>(
    null,
  );
  const [gameOverData, setGameOverData] = useState<GameOverPayload | null>(
    null,
  );
  const [lastRoundData, setLastRoundData] = useState<{
    word: string;
    strokes: Stroke[];
  } | null>(null);
  const [messages, setMessages] = useState<ChatMessagePayload[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [reportedPlayerIds, setReportedPlayerIds] = useState<string[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const strokesRef = useRef<Stroke[]>([]);
  const canvasSubscribersRef = useRef<Set<CanvasSyncSubscriber>>(new Set());
  const roomIdRef = useRef<string | null>(null);
  const phaseRef = useRef<GamePhase>('lobby');

  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (
      message: string,
      variant: ToastItem['variant'] = 'info',
      duration = 4000,
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      setTimeout(() => {
        dismissToast(id);
      }, duration);
    },
    [dismissToast],
  );

  const setProfile = useCallback((name: string, nextAvatar: AvatarConfig) => {
    setPlayerName(name);
    setAvatar(nextAvatar);
    saveProfile(name, nextAvatar);
  }, []);

  const resetRoomState = useCallback((clearPath = true) => {
    setRoomId(null);
    setHostId('');
    setPhase('lobby');
    setRound(0);
    setDrawerId(null);
    setMaskedWord('');
    setWord('');
    setWordLength(0);
    setTimeLeft(0);
    setHintsRevealed(0);
    setPlayers([]);
    setSettings(DEFAULT_SETTINGS);
    setWordOptions([]);
    setRoundEndData(null);
    setGameOverData(null);
    setLastRoundData(null);
    setMessages([]);
    setReportedPlayerIds([]);
    strokesRef.current = [];
    if (clearPath && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
  }, []);

  const applyGameState = useCallback((state: GameStatePayload) => {
    setRoomId(state.roomId);
    setHostId(state.hostId);
    setSettings(state.settings);
    setPhase(state.phase);
    setRound(state.round);
    setTotalRounds(state.totalRounds);
    setDrawerId(state.drawerId);
    setMaskedWord(state.maskedWord);
    setWordLength(state.wordLength);
    setTimeLeft(state.timeLeft);
    setPlayers(state.players);
    setHintsRevealed(state.hintsRevealed);
    setWord(state.word ?? '');
    setWordOptions(state.wordOptions ?? []);

    if (state.phase === 'lobby') {
      setRoundEndData(null);
      setGameOverData(null);
      setLastRoundData(null);
      strokesRef.current = [];
    } else if (state.phase === 'choosing_word' || state.phase === 'drawing') {
      setRoundEndData(null);
      setGameOverData(null);
    }

    if (state.lastRoundWord && state.lastRoundStrokes) {
      setLastRoundData({
        word: state.lastRoundWord,
        strokes: state.lastRoundStrokes,
      });
    }

    if (Array.isArray(state.strokes)) {
      strokesRef.current = state.strokes;
      for (const sub of canvasSubscribersRef.current) {
        sub.onCanvasState(state.strokes);
      }
    }

    const expectedPath = `/room/${state.roomId}`;
    if (window.location.pathname !== expectedPath) {
      window.history.pushState({}, '', expectedPath);
    }
  }, []);

  const attemptAutoRejoin = useCallback(
    (code: string) => {
      const token = getRoomToken(code);
      if (!token) return;

      socket.emit(
        'rejoin_room',
        {
          roomId: code,
          playerToken: token,
          clientFingerprint: getTabFingerprint(),
        },
        (res: {
          ok: boolean;
          error?: string;
          playerId?: string;
          playerToken?: string;
          gameState?: GameStatePayload;
        }) => {
          if (res?.ok && res.gameState) {
            if (res.playerId) setPlayerId(res.playerId);
            if (res.playerToken)
              saveRoomToken(res.gameState.roomId, res.playerToken);
            applyGameState(res.gameState);
            setInviteRoomCode(null);
            return;
          }

          if (
            res?.error === 'Room not found.' ||
            res?.error === 'You cannot rejoin this room.'
          ) {
            clearRoomToken(code);
            addToast(res.error, 'error');
            setInviteRoomCode(null);
            if (window.location.pathname !== '/') {
              window.history.pushState({}, '', '/');
            }
            resetRoomState(false);
          } else if (res?.error === 'Session expired.') {
            clearRoomToken(code);
            if (roomIdRef.current) {
              resetRoomState(false);
              addToast('Session expired. Please rejoin the room.', 'info');
            }
            setInviteRoomCode(code);
          }
        },
      );
    },
    [addToast, applyGameState, resetRoomState],
  );

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      setHasConnectedOnce(true);
      setWakingBackend(false);
      setConnectionError(null);
      setPlayerId(socket.id ?? null);

      const activeRoom = roomIdRef.current || parseRoomCodeFromPath();
      if (activeRoom) {
        attemptAutoRejoin(activeRoom);
      }
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onConnectError = (err: Error) => {
      setConnected(false);
      setConnectionError(err?.message || 'Unable to reach server');
    };

    const onGameState = (state: GameStatePayload) => {
      setPlayerId(socket.id ?? null);
      applyGameState(state);
    };

    const onPlayerJoined = (payload: {
      player: PublicPlayer;
      players: PublicPlayer[];
    }) => {
      setPlayers(payload.players);
    };

    const onPlayerLeft = (payload: {
      playerId: string;
      players: PublicPlayer[];
    }) => {
      setPlayers(payload.players);
    };

    const onPlayersUpdated = (payload: {
      players: PublicPlayer[];
      hostId?: string;
    }) => {
      setPlayers(payload.players);
      if (payload.hostId) {
        setHostId(payload.hostId);
      }
    };

    const onRoomSettings = (payload: { settings: RoomSettings }) => {
      setSettings(payload.settings);
      setTotalRounds(payload.settings.rounds);
    };

    const onRoundStart = (payload: RoundStartPayload) => {
      setPhase('choosing_word');
      setDrawerId(payload.drawerId);
      setRound(payload.round);
      setTotalRounds(payload.totalRounds);
      setTimeLeft(payload.choiceTimeLeft);
      setWordOptions(payload.wordOptions ?? []);
      setWord('');
      setMaskedWord('');
      setWordLength(0);
      setHintsRevealed(0);
      setRoundEndData(null);
      strokesRef.current = [];
      for (const sub of canvasSubscribersRef.current) {
        sub.onCanvasState([]);
      }
      soundManager.playRoundStart();
    };

    const onTimerTick = (payload: { timeLeft: number }) => {
      setTimeLeft(payload.timeLeft);
      if (
        phaseRef.current === 'drawing' &&
        payload.timeLeft > 0 &&
        payload.timeLeft <= 5
      ) {
        soundManager.playTick();
      }
    };

    const onHintUpdate = (payload: {
      maskedWord: string;
      hintsRevealed?: number;
    }) => {
      setMaskedWord(payload.maskedWord);
      if (typeof payload.hintsRevealed === 'number') {
        setHintsRevealed(payload.hintsRevealed);
      }
    };

    const onRoundEnd = (payload: RoundEndPayload) => {
      setPhase('round_end');
      setRoundEndData(payload);
      setWord(payload.word);
      setMaskedWord(payload.word);
      setWordOptions([]);
      setLastRoundData({ word: payload.word, strokes: payload.strokes || [] });
    };

    const onGameOver = (payload: GameOverPayload) => {
      setPhase('game_over');
      setGameOverData(payload);
      setRoundEndData(null);
      setWordOptions([]);
      soundManager.playGameOver();
    };

    const onGuessResult = (payload: GuessResultPayload) => {
      if (payload.correct) {
        soundManager.playCorrectGuess();
      }
    };

    const onChatMessage = (payload: ChatMessagePayload) => {
      setMessages((prev) => [
        ...prev.slice(-149),
        { ...payload, timestamp: payload.timestamp || Date.now() },
      ]);
    };

    const onDrawData = (payload: DrawDataPayload) => {
      if (payload.type === 'start') {
        strokesRef.current.push({
          id: payload.strokeId,
          color: payload.color,
          size: payload.size,
          tool: payload.tool,
          points: [{ x: payload.x, y: payload.y }],
        });
      } else if (payload.type === 'move') {
        const target = strokesRef.current.find(
          (s) => s.id === payload.strokeId,
        );
        if (target) {
          target.points.push(...payload.points);
        }
      } else if (payload.type === 'fill') {
        strokesRef.current.push({
          id: payload.strokeId,
          color: payload.color,
          size: 1,
          tool: 'fill',
          points: [{ x: payload.x, y: payload.y }],
        });
      }

      for (const sub of canvasSubscribersRef.current) {
        sub.onDrawData(payload);
      }
    };

    const onCanvasState = (payload: { strokes: Stroke[] }) => {
      strokesRef.current = payload.strokes || [];
      for (const sub of canvasSubscribersRef.current) {
        sub.onCanvasState(strokesRef.current);
      }
    };

    const onKicked = (payload: { reason?: string }) => {
      const code = roomIdRef.current;
      if (code) clearRoomToken(code);
      addToast(payload.reason || 'You were removed from the room.', 'error');
      resetRoomState(true);
    };

    const onErrorToast = (payload: { message?: string }) => {
      if (payload.message) {
        addToast(payload.message, 'error');
      }
    };

    const onVotekickUpdate = (payload: VotekickUpdatePayload) => {
      addToast(
        `Votekick against ${payload.targetName}: ${payload.votes}/${payload.needed}`,
        'info',
      );
    };

    const onPlayerReported = (payload: PlayerReportedPayload) => {
      addToast(
        `Report: ${payload.reporterName} reported ${payload.targetName} (${payload.totalReports})`,
        'info',
      );
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('game_state', onGameState);
    socket.on('player_joined', onPlayerJoined);
    socket.on('player_left', onPlayerLeft);
    socket.on('players_updated', onPlayersUpdated);
    socket.on('room_settings', onRoomSettings);
    socket.on('round_start', onRoundStart);
    socket.on('timer_tick', onTimerTick);
    socket.on('hint_update', onHintUpdate);
    socket.on('round_end', onRoundEnd);
    socket.on('game_over', onGameOver);
    socket.on('guess_result', onGuessResult);
    socket.on('chat_message', onChatMessage);
    socket.on('draw_data', onDrawData);
    socket.on('canvas_state', onCanvasState);
    socket.on('kicked', onKicked);
    socket.on('error_toast', onErrorToast);
    socket.on('votekick_update', onVotekickUpdate);
    socket.on('player_reported', onPlayerReported);

    if (socket.connected) {
      onConnect();
    }

    const onPopState = () => {
      const code = parseRoomCodeFromPath();
      if (!code && roomIdRef.current) {
        socket.emit('leave_room');
        resetRoomState(false);
      } else if (code && !roomIdRef.current) {
        setInviteRoomCode(code);
        attemptAutoRejoin(code);
      }
    };
    window.addEventListener('popstate', onPopState);

    const healthBase = SERVER_URL || '';
    if (!socket.connected) {
      void fetch(`${healthBase}/health`).catch(() => {});
    }
    const wakeTimer = window.setTimeout(() => {
      if (!socket.connected) {
        setWakingBackend(true);
        void fetch(`${healthBase}/health`).catch(() => {});
      }
    }, 3500);

    return () => {
      window.clearTimeout(wakeTimer);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('game_state', onGameState);
      socket.off('player_joined', onPlayerJoined);
      socket.off('player_left', onPlayerLeft);
      socket.off('players_updated', onPlayersUpdated);
      socket.off('room_settings', onRoomSettings);
      socket.off('round_start', onRoundStart);
      socket.off('timer_tick', onTimerTick);
      socket.off('hint_update', onHintUpdate);
      socket.off('round_end', onRoundEnd);
      socket.off('game_over', onGameOver);
      socket.off('guess_result', onGuessResult);
      socket.off('chat_message', onChatMessage);
      socket.off('draw_data', onDrawData);
      socket.off('canvas_state', onCanvasState);
      socket.off('kicked', onKicked);
      socket.off('error_toast', onErrorToast);
      socket.off('votekick_update', onVotekickUpdate);
      socket.off('player_reported', onPlayerReported);
      window.removeEventListener('popstate', onPopState);
    };
  }, [addToast, applyGameState, attemptAutoRejoin, resetRoomState]);

  const subscribeCanvas = useCallback((sub: CanvasSyncSubscriber) => {
    canvasSubscribersRef.current.add(sub);
    return () => {
      canvasSubscribersRef.current.delete(sub);
    };
  }, []);

  const createRoom = useCallback(
    (
      hostName: string,
      nextSettings: RoomSettings,
      chosenAvatar: AvatarConfig,
    ): Promise<boolean> => {
      return new Promise((resolve) => {
        saveProfile(hostName, chosenAvatar);
        setPlayerName(hostName);
        setAvatar(chosenAvatar);

        socket.timeout(10000).emit(
          'create_room',
          {
            hostName,
            settings: nextSettings,
            avatar: chosenAvatar,
            clientFingerprint: getTabFingerprint(),
          },
          (
            err: Error | null,
            res: {
              ok?: boolean;
              roomId?: string;
              playerId?: string;
              playerToken?: string;
              gameState?: GameStatePayload;
              error?: string;
            },
          ) => {
            if (err) {
              addToast('Server timed out. Please try again.', 'error');
              resolve(false);
              return;
            }
            if (res?.roomId && res.gameState) {
              if (res.playerId) setPlayerId(res.playerId);
              if (res.playerToken) saveRoomToken(res.roomId, res.playerToken);
              setMessages([]);
              applyGameState(res.gameState);
              setInviteRoomCode(null);
              resolve(true);
            } else {
              addToast(res?.error || 'Could not create room.', 'error');
              resolve(false);
            }
          },
        );
      });
    },
    [addToast, applyGameState],
  );

  const joinRoom = useCallback(
    (
      code: string,
      name: string,
      chosenAvatar: AvatarConfig,
      spectator = false,
    ): Promise<boolean> => {
      return new Promise((resolve) => {
        const cleanCode = code.trim().toUpperCase();
        saveProfile(name, chosenAvatar);
        setPlayerName(name);
        setAvatar(chosenAvatar);

        socket.timeout(10000).emit(
          'join_room',
          {
            roomId: cleanCode,
            playerName: name,
            avatar: chosenAvatar,
            spectator,
            clientFingerprint: getTabFingerprint(),
          },
          (
            err: Error | null,
            res: {
              ok: boolean;
              error?: string;
              roomId?: string;
              playerId?: string;
              playerToken?: string;
              gameState?: GameStatePayload;
            },
          ) => {
            if (err) {
              addToast('Server timed out. Please try again.', 'error');
              resolve(false);
              return;
            }
            if (res?.ok && res.gameState) {
              if (res.playerId) setPlayerId(res.playerId);
              if (res.playerToken)
                saveRoomToken(res.gameState.roomId, res.playerToken);
              setMessages([]);
              applyGameState(res.gameState);
              setInviteRoomCode(null);
              resolve(true);
            } else {
              addToast(res?.error || 'Failed to join room.', 'error');
              if (res?.error === 'Room not found.') {
                setInviteRoomCode(null);
                if (window.location.pathname !== '/') {
                  window.history.pushState({}, '', '/');
                }
              }
              resolve(false);
            }
          },
        );
      });
    },
    [addToast, applyGameState],
  );

  const leaveRoom = useCallback(() => {
    const code = roomIdRef.current;
    if (code) clearRoomToken(code);
    socket.emit('leave_room');
    resetRoomState(true);
  }, [resetRoomState]);

  const toggleReady = useCallback(() => {
    socket.emit('toggle_ready');
  }, []);

  const toggleSpectator = useCallback(() => {
    socket.emit('toggle_spectator');
  }, []);

  const updateSettings = useCallback((nextSettings: RoomSettings) => {
    socket.emit('update_settings', { settings: nextSettings });
  }, []);

  const startGame = useCallback(() => {
    socket.emit('start_game');
  }, []);

  const backToLobby = useCallback(() => {
    socket.emit('back_to_lobby');
  }, []);

  const kickPlayer = useCallback((targetId: string, ban = false) => {
    socket.emit('kick_player', { playerId: targetId, ban });
  }, []);

  const votekick = useCallback((targetId: string) => {
    socket.emit('votekick', { targetId });
  }, []);

  const reportPlayer = useCallback(
    (targetId: string, reason = 'Inappropriate drawing or behavior') => {
      setReportedPlayerIds((prev) =>
        prev.includes(targetId) ? prev : [...prev, targetId],
      );
      socket.emit('report_player', { targetId, reason });
      addToast('Report submitted.', 'info');
    },
    [addToast],
  );

  const listPublicRooms = useCallback((): Promise<PublicRoomInfo[]> => {
    return new Promise((resolve) => {
      socket
        .timeout(8000)
        .emit(
          'list_public_rooms',
          (err: Error | null, rooms: PublicRoomInfo[]) => {
            if (err) {
              resolve([]);
              return;
            }
            resolve(Array.isArray(rooms) ? rooms : []);
          },
        );
    });
  }, []);

  const chooseWord = useCallback((chosenWord: string) => {
    socket.emit('word_chosen', { word: chosenWord });
  }, []);

  const sendGuess = useCallback((text: string) => {
    socket.emit('guess', { text });
  }, []);

  const sendChat = useCallback((text: string) => {
    socket.emit('chat', { text });
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundManager.enabled = next;
      return next;
    });
  }, []);

  return (
    <GameContext.Provider
      value={{
        connected,
        reconnecting: hasConnectedOnce && !connected,
        wakingBackend,
        connectionError,
        playerId,
        playerName,
        avatar,
        setProfile,
        inviteRoomCode,
        setInviteRoomCode,
        roomId,
        hostId,
        phase,
        round,
        totalRounds,
        drawerId,
        maskedWord,
        word,
        wordLength,
        timeLeft,
        hintsRevealed,
        players,
        settings,
        wordOptions,
        roundEndData,
        gameOverData,
        lastRoundData,
        messages,
        toasts,
        soundEnabled,
        strokesRef,
        subscribeCanvas,
        createRoom,
        joinRoom,
        leaveRoom,
        toggleReady,
        toggleSpectator,
        updateSettings,
        startGame,
        backToLobby,
        kickPlayer,
        votekick,
        reportPlayer,
        reportedPlayerIds,
        listPublicRooms,
        chooseWord,
        sendGuess,
        sendChat,
        addToast,
        dismissToast,
        toggleSound,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used inside GameProvider');
  }
  return ctx;
}
