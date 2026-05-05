import { useEffect, useMemo, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { PublicKey, SystemProgram, Transaction, VersionedTransaction } from '@solana/web3.js';
import { CityModal } from './components/CityModal';
import { AkitaGuide } from './components/AkitaGuide';
import { BoardJourney } from './components/BoardJourney';
import { LeaderboardPanel } from './components/LeaderboardPanel';
import { WheelMap } from './components/WheelMap';
import { ENTRY_TICKET_SOL, MAX_DESCRIPTION_BYTES, SEASON_SECONDS } from './lib/constants';
import { useWorldRelayData } from './hooks/useWorldRelayData';
import type { City } from './lib/types';
import { createProgram, createProvider, paymentKindVariant, pda, toBn } from './lib/onchain';
import type { WorldRelayMonopoly } from '../../target/types/world_relay_monopoly';

function formatCountdown(seconds: number) {
  const safe = Math.max(0, seconds);
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  return `${days}d ${hours}h ${mins}m`;
}

function randomDice() {
  return Math.floor(Math.random() * 6) + 1;
}

const EMPTY_OWNER = '11111111111111111111111111111111';

export function App() {
  const { connection } = useConnection();
  const { publicKey, signTransaction, signAllTransactions, connected } = useWallet();
  const [selectedCity, setSelectedCity] = useState<City | null>(null);
  const [draftDescription, setDraftDescription] = useState('');
  const [draftRentPrice, setDraftRentPrice] = useState('50');
  const [draftPaymentKind, setDraftPaymentKind] = useState<0 | 1>(0);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [roomId, setRoomId] = useState(0);
  const [isAdminAction, setIsAdminAction] = useState(false);
  const [lastRoll, setLastRoll] = useState<number | null>(null);
  const [showJourneyView, setShowJourneyView] = useState(false);
  const [displayIndex, setDisplayIndex] = useState(0);
  const [showStartModal, setShowStartModal] = useState(false);

  const provider = useMemo(() => {
    if (!publicKey || !signTransaction) return null;
    return createProvider(connection, {
      publicKey,
      signTransaction,
      signAllTransactions:
        signAllTransactions ??
        (async <T extends Transaction | VersionedTransaction>(txs: T[]) =>
          Promise.all(txs.map((tx) => signTransaction(tx) as Promise<T>))),
    });
  }, [connection, publicKey, signAllTransactions, signTransaction]);

  const program = useMemo(() => (provider ? createProgram(provider) : null), [provider]);
  const data = useWorldRelayData(program, publicKey ?? null);

  useEffect(() => {
    setRoomId(data.player?.roomId ?? data.walletRoomId ?? 0);
  }, [data.player?.roomId, data.walletRoomId]);

  useEffect(() => {
    if (typeof data.room?.currentLocationIndex === 'number') {
      setDisplayIndex(data.room.currentLocationIndex % 100);
    }
  }, [data.room?.currentLocationIndex]);

  const countdown = useMemo(() => {
    const end = Number(data.room?.endTime ?? BigInt(Math.floor(Date.now() / 1000) + SEASON_SECONDS));
    return formatCountdown(end - Math.floor(Date.now() / 1000));
  }, [data.room?.endTime]);

  const ready = connected && !!publicKey && !!signTransaction && !!program;
  const canClaimPrize =
    !!publicKey &&
    !!data.player &&
    !!data.globalState &&
    data.globalState.leaderPubkey === publicKey.toBase58() &&
    Number(data.room?.endTime ?? 0n) <= Math.floor(Date.now() / 1000);
  const activeCityTile = displayIndex % 2 === 0 ? data.cities[displayIndex / 2] : null;
  const canBuildHouse =
    !!publicKey &&
    !!activeCityTile &&
    activeCityTile.owner === publicKey.toBase58() &&
    activeCityTile.houseLevel < 3;

  const handleCityClick = (city: City) => {
    setSelectedCity(city);
    setDraftDescription(city.description);
    setDraftRentPrice((city.rentPrice || 50n).toString());
    setDraftPaymentKind(city.owner && city.owner !== EMPTY_OWNER ? 0 : 1);
  };

  const signAndSend = async (tx: Transaction) => {
    if (!publicKey || !signTransaction) {
      throw new Error('Wallet not connected');
    }

    const latest = await connection.getLatestBlockhash('confirmed');
    tx.feePayer = publicKey;
    tx.recentBlockhash = latest.blockhash;

    const signed = await signTransaction(tx);
    const signature = await connection.sendRawTransaction(signed.serialize(), {
      skipPreflight: false,
      preflightCommitment: 'confirmed',
    });
    await connection.confirmTransaction(
      {
        signature,
        blockhash: latest.blockhash,
        lastValidBlockHeight: latest.lastValidBlockHeight,
      },
      'confirmed',
    );
    return signature;
  };

  const handleBuyTicket = async () => {
    if (!publicKey || !program) return;
    setSubmitting(true);
    setMessage(null);

    try {
      const [globalState] = pda.globalState();
      const [room] = pda.room(roomId);
      const [player] = pda.player(publicKey);
      const tx = await program.methods
        .buyEntryTicket()
        .accountsPartial({
          globalState,
          gameRoom: room,
          player,
          buyer: publicKey,
          systemProgram: SystemProgram.programId,
        })
        .transaction();
      const signature = await signAndSend(tx);
      setMessage(`Entry ticket purchased: ${signature}`);
      data.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to buy entry ticket');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuildHouse = async () => {
    if (!publicKey || !program || !activeCityTile) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const [globalState] = pda.globalState();
      const [room] = pda.room(roomId);
      const [player] = pda.player(publicKey);
      const [city] = pda.city(activeCityTile.cityId);
      const tx = await program.methods
        .buildCityHouse()
        .accountsPartial({
          globalState,
          gameRoom: room,
          player,
          city,
          playerAuthority: publicKey,
        })
        .transaction();
      const signature = await signAndSend(tx);
      setMessage(`Building upgraded: ${signature}`);
      data.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to upgrade building');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInitializeSeason = async () => {
    if (!publicKey || !program) return;
    setSubmitting(true);
    setIsAdminAction(true);
    setMessage(null);

    try {
      const [globalState] = pda.globalState();
      const [firstRoom] = pda.room(0);
      const tx = await program.methods
        .initializeGlobalState()
        .accountsPartial({
          globalState,
          firstRoom,
          authority: publicKey,
          systemProgram: SystemProgram.programId,
        })
        .transaction();
      const signature = await signAndSend(tx);
      setMessage(`Season initialized: ${signature}`);
      data.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to initialize season');
    } finally {
      setSubmitting(false);
      setIsAdminAction(false);
    }
  };

  const handleRollDice = async () => {
    if (!publicKey || !program) return;
    setSubmitting(true);
    setMessage(null);

    try {
      const [globalState] = pda.globalState();
      const [room] = pda.room(roomId);
      const [player] = pda.player(publicKey);
      const diceRoll = randomDice();
      setLastRoll(diceRoll);
      setShowJourneyView(true);
      setDisplayIndex((value) => (value + diceRoll) % 100);
      const currentIndex = displayIndex;
      const targetIndex = (currentIndex + diceRoll) % 100;
      const targetCity = targetIndex % 2 === 0 ? data.cities[targetIndex / 2] : null;
      const remainingAccounts = [];

      if (targetCity?.owner && targetCity.owner !== EMPTY_OWNER) {
        const [city] = pda.city(targetCity.cityId);
        remainingAccounts.push({ pubkey: city, isSigner: false, isWritable: false });
        if (targetCity.ownerPlayer?.authority && targetCity.ownerPlayer.authority !== EMPTY_OWNER) {
          const [ownerPlayer] = pda.player(new PublicKey(targetCity.ownerPlayer.authority));
          remainingAccounts.push({ pubkey: ownerPlayer, isSigner: false, isWritable: true });
        }
      }

      const tx = await program.methods
        .moveRelay(diceRoll)
        .accountsPartial({
          globalState,
          gameRoom: room,
          player,
          playerAuthority: publicKey,
          systemProgram: SystemProgram.programId,
        })
        .remainingAccounts(remainingAccounts)
        .transaction();
      const signature = await signAndSend(tx);
      setMessage(`Move submitted: ${signature}`);
      data.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to move relay');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateCity = async () => {
    if (!publicKey || !program || !selectedCity) return;
    if (new TextEncoder().encode(draftDescription).length > MAX_DESCRIPTION_BYTES) {
      setMessage('Description exceeds 100 bytes');
      return;
    }

    setSubmitting(true);
    setMessage(null);
    try {
      const [globalState] = pda.globalState();
      const [room] = pda.room(roomId);
      const [player] = pda.player(publicKey);
      const [city] = pda.city(selectedCity.cityId);

      const remainingAccounts = [];
      const sellerPublicKey =
        selectedCity.owner && selectedCity.owner !== EMPTY_OWNER && selectedCity.owner !== publicKey.toBase58()
          ? new PublicKey(selectedCity.owner)
          : null;
      const sellerPlayerPublicKey =
        selectedCity.ownerPlayer?.authority &&
        selectedCity.ownerPlayer.authority !== EMPTY_OWNER &&
        selectedCity.ownerPlayer.authority !== publicKey.toBase58()
          ? pda.player(new PublicKey(selectedCity.ownerPlayer.authority))[0]
          : null;

      if (sellerPublicKey) {
        remainingAccounts.push({ pubkey: sellerPublicKey, isSigner: false, isWritable: true });
      }
      if (sellerPlayerPublicKey) {
        remainingAccounts.push({ pubkey: sellerPlayerPublicKey, isSigner: false, isWritable: true });
      }

      const tx = await program.methods
        .buyCityAsset(
          selectedCity.cityId,
          toBn(BigInt(draftRentPrice || '0')),
          draftDescription,
          paymentKindVariant(draftPaymentKind),
        )
        .accountsPartial({
          globalState,
          gameRoom: room,
          player,
          buyer: publicKey,
          city,
          systemProgram: SystemProgram.programId,
        })
        .remainingAccounts(remainingAccounts)
        .transaction();

      const signature = await signAndSend(tx);
      setMessage(`City trade/update submitted: ${signature}`);
      setSelectedCity(null);
      data.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to update city');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimPrize = async () => {
    if (!publicKey || !program) return;
    setSubmitting(true);
    setIsAdminAction(true);
    setMessage(null);

    try {
      const [globalState] = pda.globalState();
      const [room] = pda.room(roomId);
      const [player] = pda.player(publicKey);
      const tx = await program.methods
        .claimSeasonPrize()
        .accountsPartial({
          globalState,
          gameRoom: room,
          player,
          claimant: publicKey,
          systemProgram: SystemProgram.programId,
        })
        .transaction();
      const signature = await signAndSend(tx);
      setMessage(`Prize claimed: ${signature}`);
      data.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to claim season prize');
    } finally {
      setSubmitting(false);
      setIsAdminAction(false);
    }
  };

  const canEditDescription =
    !!publicKey &&
    !!selectedCity &&
    (selectedCity.owner === EMPTY_OWNER || selectedCity.owner === publicKey.toBase58());

  return (
    <div className="app-shell">
      {showJourneyView ? (
        <BoardJourney
          currentIndex={displayIndex}
          cities={data.cities}
          lastRoll={lastRoll}
          onClose={() => setShowJourneyView(false)}
          canBuildHouse={canBuildHouse}
          onBuildHouse={handleBuildHouse}
          building={submitting}
        />
      ) : null}
      <header className="topbar">
        <div>
          <h1>World Relay Monopoly</h1>
          <p>Anime relay travel board on Solana</p>
        </div>
        <WalletMultiButton />
      </header>

      <main className={`layout ${showJourneyView ? 'hidden-layout' : ''}`}>
        <aside className="panel sidebar">
          <span className="badge">Tour Counter</span>
          <h2>Start Your Caravan</h2>
          <p>
            Enter the relay, collect 1000 starting points, and send your travel dog guide across the
            world board.
          </p>
          <button className="roll-button start-game" disabled={!ready || submitting} onClick={() => setShowStartModal(true)}>
            Start Game
          </button>
          <div className="sidebar-note">
            <strong>Buy Ticket</strong>
            <span>Pay {ENTRY_TICKET_SOL} SOL to enter and receive 1000 points.</span>
          </div>
        </aside>
        <section className="hero panel">
          <div className="hero-background">
            <span className="spark spark-a" />
            <span className="spark spark-b" />
            <span className="spark spark-c" />
            <span className="speedline speedline-a" />
            <span className="speedline speedline-b" />
          </div>
          <div className="hero-copy">
            <span className="badge">Anime Relay Tour</span>
            <h2>travel the whole world, own the price</h2>
            <p>
              Follow the cutest Akita tour guide across the planet, collect landmark cities, dodge
              travel chaos, and turn your group into the poster star of the whole world relay.
            </p>
          </div>
          <div className="akita-stage" aria-hidden>
            <div className="akita-shadow" />
            <div className="akita-walker">
              <AkitaGuide />
            </div>
          </div>
          <div className="hero-stats">
            <div>
              <span>Season ends</span>
              <strong>{countdown}</strong>
            </div>
            <div>
              <span>Your points</span>
              <strong>{data.player?.points.toString() ?? '0'}</strong>
            </div>
            <div>
              <span>Prize pool</span>
              <strong>{data.room?.prizePool.toString() ?? '0'} lamports</strong>
            </div>
          </div>
          <div className="cta-row">
            <button
              className="roll-button admin"
              disabled={!ready || submitting}
              onClick={handleInitializeSeason}
            >
              {isAdminAction && submitting ? 'Initializing...' : 'Initialize Season'}
            </button>
            <button className="roll-button" disabled={!ready || submitting} onClick={handleRollDice}>
              🎲 Roll Dice
            </button>
            <button
              className="roll-button claim"
              disabled={!ready || !canClaimPrize || submitting}
              onClick={handleClaimPrize}
            >
              {isAdminAction && submitting ? 'Claiming...' : 'Claim Season Prize'}
            </button>
          </div>
          <div className="room-summary panel-sub">
            <div className="room-summary-head">
              <h3>Joined Rooms On Tour</h3>
              <span>{data.activeRooms.length} active</span>
            </div>
            <div className="room-chip-row">
              {data.activeRooms.length ? (
                data.activeRooms.map((entry) => (
                  <article key={entry.roomId} className="room-chip">
                    <strong>Room {entry.roomId}</strong>
                    <span>{entry.playerCount} travelers</span>
                    <span>{entry.prizePool.toString()} lamports</span>
                  </article>
                ))
              ) : (
                <p className="room-empty">No room has fully gathered yet.</p>
              )}
            </div>
          </div>
          {message ? <p className="status-line">{message}</p> : null}
          {data.error ? <p className="status-line error">{data.error}</p> : null}
        </section>

        <section className="panel">
          <h2>Dynamic Map</h2>
          <WheelMap
            currentIndex={displayIndex}
            cities={data.cities}
            onCityClick={handleCityClick}
          />
        </section>

        <LeaderboardPanel rows={data.leaderboard} />
      </main>

      <CityModal
        city={selectedCity}
        value={draftDescription}
        rentPrice={draftRentPrice}
        paymentKind={draftPaymentKind}
        onClose={() => setSelectedCity(null)}
        onChange={setDraftDescription}
        onRentPriceChange={setDraftRentPrice}
        onPaymentKindChange={setDraftPaymentKind}
        onSubmit={handleUpdateCity}
        submitting={submitting}
        canEditDescription={canEditDescription}
      />
      {showStartModal ? (
        <div className="modal-backdrop" onClick={() => setShowStartModal(false)}>
          <div className="modal-card start-modal" onClick={(e) => e.stopPropagation()}>
            <span className="badge">Start Game</span>
            <h3>Buy Ticket</h3>
            <p>Pay {ENTRY_TICKET_SOL} SOL to receive 1000 starting points and join the relay.</p>
            <div className="modal-actions">
              <button onClick={() => setShowStartModal(false)} disabled={submitting}>
                Close
              </button>
              <button
                onClick={async () => {
                  setShowStartModal(false);
                  await handleBuyTicket();
                }}
                disabled={submitting}
              >
                {submitting ? 'Buying...' : 'Buy Ticket'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
