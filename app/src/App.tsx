import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { PublicKey, SystemProgram, Transaction, VersionedTransaction } from '@solana/web3.js';
import { BoardGrid } from './components/BoardGrid';
import { CityModal } from './components/CityModal';
import {
  ENTRY_TICKET_SOL,
  MAX_DESCRIPTION_BYTES,
  SEASON_SECONDS,
  BOARD_SIZE,
  cityIdFromBoardIndex,
  isEventTile,
} from './lib/constants';
import { useWorldRelayData } from './hooks/useWorldRelayData';
import type { City } from './lib/types';
import { createProgram, createProvider, paymentKindVariant, pda, toBn } from './lib/onchain';

const EMPTY_OWNER = '11111111111111111111111111111111';
const EMPTY_PUBLIC_KEY = new PublicKey(EMPTY_OWNER);

const READONLY_WALLET = {
  publicKey: EMPTY_PUBLIC_KEY,
  signTransaction: async <T extends Transaction | VersionedTransaction>(tx: T) => tx,
  signAllTransactions: async <T extends Transaction | VersionedTransaction>(txs: T[]) => txs,
};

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

function truncateMiddle(value: string, leading = 4, trailing = 4) {
  if (value.length <= leading + trailing + 1) return value;
  return `${value.slice(0, leading)}...${value.slice(-trailing)}`;
}

function burstConfetti() {
  const originY = 0.56;
  confetti({
    particleCount: 120,
    spread: 120,
    startVelocity: 36,
    origin: { y: originY },
    scalar: 1.05,
    zIndex: 1200,
  });

  window.setTimeout(() => {
    confetti({
      particleCount: 60,
      spread: 90,
      startVelocity: 28,
      origin: { x: 0.18, y: originY },
      zIndex: 1200,
    });
    confetti({
      particleCount: 60,
      spread: 90,
      startVelocity: 28,
      origin: { x: 0.82, y: originY },
      zIndex: 1200,
    });
  }, 140);
}

function resolveLandingPath(startIndex: number, roll: number) {
  const path: number[] = [];
  let current = startIndex;
  let crossedStart = false;

  for (let step = 0; step < roll; step += 1) {
    current += 1;
    if (current >= BOARD_SIZE) {
      current = 0;
      crossedStart = true;
    }
    path.push(current);
  }

  return { path, landedIndex: current, crossedStart };
}

function DiceOrb({ rolling }: { rolling: boolean }) {
  return (
    <div className={`dice-orb ${rolling ? 'dice-orb--rolling' : ''}`} aria-hidden="true">
      <div className="dice-orb__glow" />
      <div className="dice-orb__cube">
        <span className="dice-face dice-face--1">1</span>
        <span className="dice-face dice-face--2">2</span>
        <span className="dice-face dice-face--3">3</span>
        <span className="dice-face dice-face--4">4</span>
        <span className="dice-face dice-face--5">5</span>
        <span className="dice-face dice-face--6">6</span>
      </div>
    </div>
  );
}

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
  const [displayIndex, setDisplayIndex] = useState(0);
  const [showTicketPrompt, setShowTicketPrompt] = useState(false);
  const [displayPath, setDisplayPath] = useState<number[]>([]);
  const [pathCursor, setPathCursor] = useState(0);
  const [broomFlight, setBroomFlight] = useState(false);
  const [eventBurst, setEventBurst] = useState<null | 'reward' | 'penalty'>(null);

  const provider = useMemo(() => {
    if (!publicKey || !signTransaction) {
      return createProvider(connection, READONLY_WALLET);
    }

    return createProvider(connection, {
      publicKey,
      signTransaction,
      signAllTransactions:
        signAllTransactions ??
        (async <T extends Transaction | VersionedTransaction>(txs: T[]) =>
          Promise.all(txs.map((tx) => signTransaction(tx) as Promise<T>))),
    });
  }, [connection, publicKey, signAllTransactions, signTransaction]);

  const program = useMemo(() => createProgram(provider), [provider]);
  const data = useWorldRelayData(program, publicKey ?? null);

  useEffect(() => {
    setRoomId(data.player?.roomId ?? data.walletRoomId ?? 0);
  }, [data.player?.roomId, data.walletRoomId]);

  useEffect(() => {
    if (typeof data.room?.currentLocationIndex === 'number') {
      setDisplayIndex(data.room.currentLocationIndex % 100);
    }
  }, [data.room?.currentLocationIndex]);

  useEffect(() => {
    if (!displayPath.length) return;

    if (pathCursor < displayPath.length) {
      const timer = window.setTimeout(() => {
        setDisplayIndex(displayPath[pathCursor]);
        setPathCursor((value) => value + 1);
      }, broomFlight ? 160 : 220);
      return () => window.clearTimeout(timer);
    }

    setDisplayPath([]);
    setPathCursor(0);
    return undefined;
  }, [broomFlight, displayPath, pathCursor]);

  const countdown = useMemo(() => {
    const end = Number(data.room?.endTime ?? BigInt(Math.floor(Date.now() / 1000) + SEASON_SECONDS));
    return formatCountdown(end - Math.floor(Date.now() / 1000));
  }, [data.room?.endTime]);

  const ready = connected && !!publicKey && !!signTransaction;
  const playerAlreadyJoined = !!data.player;
  const playerHasPurchasedThisSeason =
    !!data.player &&
    !!data.globalState &&
    data.player.hasPurchased &&
    data.player.seasonId === data.globalState.seasonId;
  const canClaimPrize =
    !!publicKey &&
    !!data.player &&
    !!data.globalState &&
    data.globalState.leaderPubkey === publicKey.toBase58() &&
    Number(data.room?.endTime ?? 0n) <= Math.floor(Date.now() / 1000);
  const activeCityId = cityIdFromBoardIndex(displayIndex);
  const currentCity = activeCityId >= 0 ? data.cities[activeCityId] : null;
  const activeCityTile = currentCity;
  const canBuildHouse =
    !!publicKey &&
    !!activeCityTile &&
    activeCityTile.owner === publicKey.toBase58() &&
    activeCityTile.houseLevel < 3;
  const walletLabel = connected && publicKey ? truncateMiddle(publicKey.toBase58(), 4, 4) : 'Guest Viewer';
  const statusText =
    data.error ??
    message ??
    (playerHasPurchasedThisSeason
      ? `Wallet already joined room ${roomId}. Roll dice to continue the relay.`
      : 'Join the journey with 0.03 SOL to receive 1000 points and unlock one season entry.');

  const handleCityClick = (city: City) => {
    setSelectedCity(city);
    setDraftDescription(city.description);
    setDraftRentPrice((city.rentPrice || 50n).toString());
    setDraftPaymentKind(city.owner && city.owner !== EMPTY_OWNER ? 0 : 1);
  };

  const handlePrimaryAction = async () => {
    if (playerHasPurchasedThisSeason) {
      setMessage(`Room ${roomId} is active. Roll Dice to continue the relay.`);
      return;
    }

    burstConfetti();
    await handleBuyTicket();
  };

  const signAndSend = async (tx: Transaction) => {
    if (!publicKey || !signTransaction) {
      throw new Error('Wallet not connected');
    }

    const latest = await connection.getLatestBlockhash('confirmed');
    tx.feePayer = publicKey;
    tx.recentBlockhash = latest.blockhash;

    const simulation = await connection.simulateTransaction(tx);
    if (simulation.value.err) {
      const details =
        simulation.value.logs?.slice(-4).join(' | ') ?? JSON.stringify(simulation.value.err);
      throw new Error(`Simulation failed: ${details}`);
    }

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
      setShowTicketPrompt(false);
      data.reload();
    } catch (error) {
      if (error instanceof Error && error.message.includes('AlreadyPurchased')) {
        setMessage('This wallet already bought a ticket for the current season.');
      } else {
        setMessage(error instanceof Error ? error.message : 'Failed to buy entry ticket');
      }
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
    setEventBurst(null);

    try {
      const [globalState] = pda.globalState();
      const [room] = pda.room(roomId);
      const [player] = pda.player(publicKey);
      const diceRoll = randomDice();
      setLastRoll(diceRoll);
      const { path, landedIndex, crossedStart } = resolveLandingPath(displayIndex, diceRoll);
      setDisplayPath(path);
      setPathCursor(0);
      if (crossedStart) setBroomFlight(true);
      const targetIndex = landedIndex;
      const targetCityId = cityIdFromBoardIndex(targetIndex);
      const targetCity = targetCityId >= 0 ? data.cities[targetCityId] : null;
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
      if (crossedStart) window.setTimeout(() => setBroomFlight(false), 1200);
      if (isEventTile(targetIndex)) setEventBurst(Math.random() > 0.5 ? 'reward' : 'penalty');
      setDisplayIndex(targetIndex);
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
    (!selectedCity.owner ||
      selectedCity.owner === EMPTY_OWNER ||
      selectedCity.owner === publicKey.toBase58());

  return (
    <div className="min-h-screen text-slate-900">
      <div className="mx-auto max-w-[1700px] px-4 py-5 sm:px-6 lg:pr-[25rem]">
        <header className="mb-6 rounded-[32px] border border-white/70 bg-white/55 p-5 shadow-[0_24px_60px_rgba(245,113,45,0.12)] backdrop-blur-2xl">
          <div className="flex flex-wrap items-center justify-end gap-3">
            <span className="rounded-full border border-white/80 bg-white/80 px-4 py-2 text-xs font-black uppercase tracking-[0.28em] text-slate-600 shadow-[0_10px_24px_rgba(13,38,76,0.08)]">
              {walletLabel}
            </span>
            <WalletMultiButton />
          </div>
          <div className="mt-4 text-center">
            <h1 className="hero-slogan mt-5 text-5xl font-black leading-[0.9] tracking-[-0.06em] text-slate-900 sm:text-6xl lg:text-[4.9rem]">
              Relay Across the Globe,
              <br />
              Bond with New Friends.
            </h1>
            <p className="mx-auto mt-4 max-w-4xl text-sm font-medium leading-6 text-slate-700 sm:text-base">
              100 个方格已经平铺成主舞台。城市、事件与空白格会在保持编号不变的前提下随机分布，旅程会围绕同一张世界棋盘持续展开。
            </p>
          </div>
        </header>

        <section className="mb-6">
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            <article className="rounded-[28px] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(255,240,197,0.8))] p-5 shadow-[0_18px_42px_rgba(255,138,60,0.12)]">
              <p className="text-xs font-black uppercase tracking-[0.3em] text-amber-600">Season Ends</p>
              <strong className="mt-3 block text-3xl font-black tracking-[-0.05em] text-slate-900">
                {countdown}
              </strong>
              <p className="mt-2 text-sm font-medium text-slate-600">Countdown pulled from the active room timer.</p>
            </article>

            <article className="rounded-[28px] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(219,248,255,0.88))] p-5 shadow-[0_18px_42px_rgba(15,157,197,0.14)]">
              <p className="text-xs font-black uppercase tracking-[0.3em] text-cyan-700">Your Points</p>
              <strong className="mt-3 block text-3xl font-black tracking-[-0.05em] text-slate-900">
                {data.player?.points.toString() ?? '0'}
              </strong>
              <p className="mt-2 text-sm font-medium text-slate-600">Wallet not joined yet? The board still loads in viewer mode.</p>
            </article>

            <article className="rounded-[28px] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(255,222,226,0.88))] p-5 shadow-[0_18px_42px_rgba(237,91,118,0.12)]">
              <p className="text-xs font-black uppercase tracking-[0.3em] text-rose-600">Prize Pool</p>
              <strong className="mt-3 block text-3xl font-black tracking-[-0.05em] text-slate-900">
                {data.room?.prizePool.toString() ?? '0'}
              </strong>
              <p className="mt-2 text-sm font-medium text-slate-600">Lamports stacked in the current room chest.</p>
            </article>

            <article className="rounded-[28px] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.82),rgba(227,255,222,0.88))] p-5 shadow-[0_18px_42px_rgba(108,202,103,0.12)]">
              <p className="text-xs font-black uppercase tracking-[0.3em] text-lime-700">Current Tile</p>
              <strong className="mt-3 block text-3xl font-black tracking-[-0.05em] text-slate-900">
                #{displayIndex + 1}
              </strong>
              <p className="mt-2 text-sm font-medium text-slate-600">
                {lastRoll ? `Latest roll: ${lastRoll}` : 'Roll once to push the relay marker forward.'}
              </p>
            </article>
          </div>

        </section>

        <section className="mb-6 rounded-[36px] border border-white/70 bg-white/48 p-4 shadow-[0_30px_80px_rgba(255,142,61,0.12)] backdrop-blur-2xl sm:p-6">
          <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="space-y-2">
              <span className="inline-flex rounded-full bg-[linear-gradient(135deg,#2de4ff,#6cf28d)] px-4 py-1 text-[11px] font-black uppercase tracking-[0.32em] text-teal-950 shadow-[0_10px_24px_rgba(20,196,171,0.18)]">
                Randomized 10x10 Board
              </span>
              <h2 className="text-3xl font-black tracking-[-0.05em] text-slate-900">50 city tiles + 50 event tiles</h2>
              <p className="max-w-3xl text-sm font-medium leading-6 text-slate-700">
                鼠标滑过方格会轻微放大并抬升。点中间的 Start Game 会把中心按钮翻成购票确认卡，同时触发一波全屏彩纸喷发。
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="rounded-full border border-amber-200 bg-[linear-gradient(135deg,#ffe174,#ffae54)] px-5 py-3 text-sm font-black text-amber-950 shadow-[0_14px_28px_rgba(255,163,51,0.22)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!ready || submitting}
                onClick={handleInitializeSeason}
              >
                {isAdminAction && submitting ? 'Initializing...' : 'Initialize Season'}
              </button>
            </div>
          </div>

          <div className="relative rounded-[34px] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.72),rgba(255,243,206,0.6))] p-3 shadow-[0_18px_42px_rgba(35,90,180,0.08)]">
            <BoardGrid
              currentIndex={displayIndex}
              cities={data.cities}
              playerIndex={displayIndex}
              onCityClick={handleCityClick}
            />
            {broomFlight ? <div className="broom-flight">🧹</div> : null}
            {eventBurst ? <div className={`event-burst event-burst--${eventBurst}`}>★</div> : null}
          </div>

          <div className="mt-5 grid gap-3 xl:grid-cols-[minmax(0,1fr)_420px]">
            <div className="flex flex-wrap gap-3">
              <span className="rounded-full border border-white/80 bg-white/80 px-4 py-2 text-xs font-black uppercase tracking-[0.22em] text-slate-600 shadow-[0_8px_20px_rgba(13,38,76,0.08)]">
                City = tradable tile
              </span>
              <span className="rounded-full border border-white/80 bg-white/80 px-4 py-2 text-xs font-black uppercase tracking-[0.22em] text-slate-600 shadow-[0_8px_20px_rgba(13,38,76,0.08)]">
                Event = blind-box effect
              </span>
              <span className="rounded-full border border-white/80 bg-white/80 px-4 py-2 text-xs font-black uppercase tracking-[0.22em] text-slate-600 shadow-[0_8px_20px_rgba(13,38,76,0.08)]">
                Hover = scale + glow
              </span>
              <span className="rounded-full border border-white/80 bg-white/80 px-4 py-2 text-xs font-black uppercase tracking-[0.22em] text-slate-600 shadow-[0_8px_20px_rgba(13,38,76,0.08)]">
                Center = buy flow
              </span>
            </div>

            <div className="rounded-[26px] border border-white/80 bg-white/82 px-4 py-4 text-sm font-semibold leading-6 text-slate-700 shadow-[0_16px_36px_rgba(13,38,76,0.08)]">
              {statusText}
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(data.activeRooms.length ? data.activeRooms : [{ roomId: 0, playerCount: 0, prizePool: 0n, currentLocationIndex: displayIndex }]).map(
            (entry) => (
              <article
                key={entry.roomId}
                className="rounded-[28px] border border-white/70 bg-white/58 p-5 shadow-[0_20px_48px_rgba(21,58,112,0.08)] backdrop-blur-xl"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-full bg-[linear-gradient(135deg,#9af4ff,#9dffae)] px-3 py-1 text-[11px] font-black uppercase tracking-[0.28em] text-teal-950">
                    Room {entry.roomId}
                  </span>
                  <span className="text-sm font-black text-slate-700">
                    tile #{entry.currentLocationIndex + 1}
                  </span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[22px] bg-white/80 p-4">
                    <p className="text-[11px] font-black uppercase tracking-[0.28em] text-slate-500">Travelers</p>
                    <strong className="mt-2 block text-2xl font-black tracking-[-0.04em] text-slate-900">
                      {entry.playerCount}
                    </strong>
                  </div>
                  <div className="rounded-[22px] bg-white/80 p-4">
                    <p className="text-[11px] font-black uppercase tracking-[0.28em] text-slate-500">Prize Pool</p>
                    <strong className="mt-2 block text-2xl font-black tracking-[-0.04em] text-slate-900">
                      {entry.prizePool.toString()}
                    </strong>
                  </div>
                </div>
              </article>
            ),
          )}
        </section>

        <aside className="mt-6 grid gap-4 lg:fixed lg:right-6 lg:top-6 lg:mt-0 lg:h-[calc(100vh-3rem)] lg:w-[22rem]">
          <div className="rounded-[30px] border border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(210,244,255,0.9))] p-4 shadow-[0_24px_54px_rgba(61,149,255,0.16)]">
            <p className="text-[11px] font-black uppercase tracking-[0.32em] text-cyan-700">Action Deck</p>
            <h3 className="mt-2 text-2xl font-black tracking-[-0.05em] text-slate-900">Join + Roll</h3>
            <p className="mt-2 text-sm font-medium leading-6 text-slate-700">
              支付 0.03 SOL 即可入场并领取 1000 points。每个钱包每轮只能购买一次。
            </p>

            <div className="mt-4 grid gap-3">
              <button
                type="button"
                className="rounded-full border border-amber-200 bg-[linear-gradient(135deg,#ffe368,#ff9a5d)] px-5 py-3 text-sm font-black uppercase tracking-[0.14em] text-orange-950 shadow-[0_18px_36px_rgba(255,145,54,0.24)] transition hover:-translate-y-1 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!ready || submitting}
                onClick={handlePrimaryAction}
              >
                {playerHasPurchasedThisSeason ? 'Resume Game' : `Join the Journey (${ENTRY_TICKET_SOL} SOL)`}
              </button>
              <button
                type="button"
                className="rounded-full border border-sky-200 bg-[linear-gradient(135deg,#6fe1ff,#4fa4ff)] px-5 py-3 text-sm font-black uppercase tracking-[0.14em] text-sky-950 shadow-[0_14px_28px_rgba(76,153,255,0.22)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!ready || !playerHasPurchasedThisSeason || submitting}
                onClick={handleRollDice}
              >
                {submitting ? 'Rolling...' : 'Roll Dice'}
              </button>
            </div>

            <div className="mt-4 flex justify-center">
              <DiceOrb rolling={submitting} />
            </div>

            <div className="mt-4 grid gap-3">
              <button
                type="button"
                className="rounded-full border border-lime-200 bg-[linear-gradient(135deg,#d7ff7a,#7be37b)] px-5 py-3 text-sm font-black text-lime-950 shadow-[0_14px_28px_rgba(108,202,103,0.22)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!ready || !canClaimPrize || submitting}
                onClick={handleClaimPrize}
              >
                {isAdminAction && submitting ? 'Claiming...' : 'Claim Prize'}
              </button>
              {canBuildHouse ? (
                <button
                  type="button"
                  className="rounded-full border border-fuchsia-200 bg-[linear-gradient(135deg,#ff9bf3,#ff6f8b)] px-5 py-3 text-sm font-black text-fuchsia-950 shadow-[0_14px_28px_rgba(255,111,168,0.22)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={submitting}
                  onClick={handleBuildHouse}
                >
                  {submitting ? 'Upgrading...' : 'Upgrade House'}
                </button>
              ) : null}
            </div>
          </div>
          <article className="rounded-[30px] border border-white/70 bg-white/58 p-5 shadow-[0_18px_42px_rgba(35,90,180,0.12)] backdrop-blur-2xl">
            <p className="text-xs font-black uppercase tracking-[0.32em] text-fuchsia-700">Live Snapshot</p>
            <h2 className="mt-3 text-2xl font-black tracking-[-0.04em] text-slate-900">
              {playerAlreadyJoined ? `Room ${roomId} is active` : 'Viewer mode is active'}
            </h2>
            <p className="mt-2 text-sm font-medium leading-6 text-slate-700">
              {playerAlreadyJoined
                ? 'This wallet has already joined the season. Use the action deck to resume the journey.'
                : 'Join once per season with 0.03 SOL, unlock 1000 points, then resume from the same wallet.'}
            </p>

            <div className="mt-4">
              <div className="min-w-0 rounded-[22px] bg-white/80 p-4 shadow-[0_12px_28px_rgba(9,53,105,0.08)]">
                <p className="text-[11px] font-black uppercase tracking-[0.28em] text-slate-500">Leaderboard Note</p>
                <p className="mt-2 break-all text-sm font-bold leading-6 text-slate-800">
                  {data.globalState?.globalLeaderboardSummary ?? 'Waiting for season setup'}
                </p>
              </div>
            </div>
          </article>
        </aside>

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
      </div>
    </div>
  );
}
