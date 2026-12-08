/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { getSavedPlayerName, useMindiGame } from './hooks/useMindiGame';
import { useFullscreen } from './hooks/useFullscreen';
import { LobbyView } from './components/LobbyView';
import { WaitingRoomView } from './components/WaitingRoomView';
import { GameTableView } from './components/GameTableView';
import { RulesModal } from './components/RulesModal';
import { LeaveConfirmModal } from './components/LeaveConfirmModal';
import { clubSound } from './utils/sound';

export default function App() {
  const game = useMindiGame();
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [muted, setMuted] = useState(() => clubSound.isMuted());

  const initialRoomCode = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').trim().toUpperCase().slice(0, 8);
  }, []);

  const initialPlayerName = useMemo(() => getSavedPlayerName(), []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    clubSound.setMuted(next);
  };

  const handleRequestLeave = () => {
    setLeaveConfirmOpen(true);
  };

  const handleConfirmLeave = () => {
    setLeaveConfirmOpen(false);
    game.leaveTable();
  };

  return (
    <>
      {!game.tableState ? (
        <LobbyView
          initialPlayerName={initialPlayerName}
          initialRoomCode={initialRoomCode}
          connecting={game.connecting}
          error={game.error}
          muted={muted}
          isFullscreen={isFullscreen}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={toggleFullscreen}
          onOpenRules={() => setRulesOpen(true)}
          onStartSolo={game.startSoloMatch}
          onCreateOnline={game.createOnlineRoom}
          onJoinOnline={game.joinOnlineRoom}
        />
      ) : game.tableState.status === 'waiting' ? (
        <WaitingRoomView
          state={game.tableState}
          error={game.error}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onSwitchSeat={game.switchSeat}
          onUpdateConfig={game.updateRoomConfig}
          onStartMatch={game.startOnlineMatch}
          onLeave={handleRequestLeave}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : (
        <GameTableView
          state={game.tableState}
          activeEmotes={game.activeEmotes}
          error={game.error}
          wsConnected={game.wsConnected}
          muted={muted}
          isFullscreen={isFullscreen}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={toggleFullscreen}
          onOpenRules={() => setRulesOpen(true)}
          onSelectTrumpCard={game.selectTrumpCard}
          onRevealTrump={game.revealTrump}
          onDeclineReveal={game.declineReveal}
          onPlayCard={game.playHandCard}
          onDealNextHand={game.dealNextHand}
          onVoteNextRound={game.voteNextRound}
          onSendEmote={game.sendEmote}
          onLeave={handleRequestLeave}
        />
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <LeaveConfirmModal
        open={leaveConfirmOpen && !!game.tableState}
        isOnline={!!game.tableState?.isOnline}
        isWaitingRoom={game.tableState?.status === 'waiting'}
        isHandSummary={game.tableState?.status === 'hand_summary'}
        onCancel={() => setLeaveConfirmOpen(false)}
        onConfirm={handleConfirmLeave}
      />
    </>
  );
}
