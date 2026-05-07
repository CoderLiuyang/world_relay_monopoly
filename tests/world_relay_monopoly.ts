import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { assert } from "chai";
import { PublicKey, SystemProgram, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { WorldRelayMonopoly } from "../target/types/world_relay_monopoly";

describe("world_relay_monopoly", () => {
  const ENTRY_TICKET_LAMPORTS = 30_000_000;
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace
    .worldRelayMonopoly as Program<WorldRelayMonopoly>;

  const authority = provider.wallet;
  const buyer = anchor.web3.Keypair.generate();
  const owner = anchor.web3.Keypair.generate();
  const eventPlayer = anchor.web3.Keypair.generate();
  const renter = anchor.web3.Keypair.generate();

  const [globalStatePda] = PublicKey.findProgramAddressSync(
    [Buffer.from("global-state")],
    program.programId
  );
  const [firstRoomPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("room"), Buffer.from(new Uint32Array([0]).buffer)],
    program.programId
  );
  const [buyerPlayerPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("player"), buyer.publicKey.toBuffer()],
    program.programId
  );

  let chosenCityId = 0;
  let chosenCityPda: PublicKey;
  let opponentCityId = 0;
  let opponentCityPda: PublicKey;
  let ownerPlayerPda: PublicKey;
  let eventPlayerPda: PublicKey;
  let renterPlayerPda: PublicKey;

  before(async () => {
    const signature = await provider.connection.requestAirdrop(
      buyer.publicKey,
      3 * LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(signature, "confirmed");

    const ownerAirdrop = await provider.connection.requestAirdrop(
      owner.publicKey,
      3 * LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(ownerAirdrop, "confirmed");

    const eventAirdrop = await provider.connection.requestAirdrop(
      eventPlayer.publicKey,
      3 * LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(eventAirdrop, "confirmed");

    const renterAirdrop = await provider.connection.requestAirdrop(
      renter.publicKey,
      3 * LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(renterAirdrop, "confirmed");

    const existing = await program.account.globalState.fetchNullable(globalStatePda);
    if (!existing) {
      await program.methods
        .initializeGlobalState()
        .accountsPartial({
          globalState: globalStatePda,
          firstRoom: firstRoomPda,
          authority: authority.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .rpc();
    }

    const allCities = await program.account.city.all();
    const buyerOwned = allCities
      .map(({ account }) => account)
      .find((city: any) => city.owner.toBase58() === buyer.publicKey.toBase58());

    if (buyerOwned) {
      chosenCityId = buyerOwned.cityId;
      [chosenCityPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("city"), Buffer.from(new Uint32Array([chosenCityId]).buffer)],
        program.programId
      );
      return;
    }

    const occupied = new Set(
      allCities.map(({ account }) => Number(account.cityId))
    );
    chosenCityId =
      Array.from({ length: 50 }, (_, i) => i).find((i) => !occupied.has(i)) ?? 0;
    [chosenCityPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("city"), Buffer.from(new Uint32Array([chosenCityId]).buffer)],
      program.programId
    );

    opponentCityId =
      Array.from({ length: 50 }, (_, i) => i).find((i) => i !== chosenCityId && !occupied.has(i)) ?? 1;
    [opponentCityPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("city"), Buffer.from(new Uint32Array([opponentCityId]).buffer)],
      program.programId
    );
    [ownerPlayerPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("player"), owner.publicKey.toBuffer()],
      program.programId
    );
    [eventPlayerPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("player"), eventPlayer.publicKey.toBuffer()],
      program.programId
    );
    [renterPlayerPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("player"), renter.publicKey.toBuffer()],
      program.programId
    );
  });

  it("initializes global state and first room", async () => {
    const globalState = await program.account.globalState.fetch(globalStatePda);
    const firstRoom = await program.account.gameRoom.fetch(firstRoomPda);

    assert.isAtLeast(globalState.totalRooms, 1);
    assert.equal(firstRoom.roomId, 0);
    assert.isAtLeast(firstRoom.playerCount, 0);
  });

  it("allows a buyer to purchase an entry ticket", async () => {
    const roomBefore = await program.account.gameRoom.fetch(firstRoomPda);

    const playerBefore = await program.account.player.fetchNullable(buyerPlayerPda);
    if (!playerBefore) {
      await program.methods
        .buyEntryTicket()
        .accountsPartial({
          globalState: globalStatePda,
          gameRoom: firstRoomPda,
          player: buyerPlayerPda,
          buyer: buyer.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([buyer])
        .rpc();
    }

    const player = await program.account.player.fetch(buyerPlayerPda);
    const roomAfter = await program.account.gameRoom.fetch(firstRoomPda);

    assert.equal(player.roomId, 0);
    assert.equal(player.points.toNumber(), 1000);
    assert.equal((player as any).hasPurchased, true);
    assert.isAtLeast(roomAfter.playerCount, roomBefore.playerCount);
    assert.equal(
      roomAfter.prizePool.toNumber() - roomBefore.prizePool.toNumber(),
      ENTRY_TICKET_LAMPORTS
    );
  });

  it("rejects buying more than once in the same season", async () => {
    try {
      await program.methods
        .buyEntryTicket()
        .accountsPartial({
          globalState: globalStatePda,
          gameRoom: firstRoomPda,
          player: buyerPlayerPda,
          buyer: buyer.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([buyer])
        .rpc();
      assert.fail("Expected AlreadyPurchased error");
    } catch (error) {
      assert.include(`${error}`, "AlreadyPurchased");
    }
  });

  it("allows the buyer to mint or update a city asset", async () => {
    await program.methods
      .buyCityAsset(
        chosenCityId,
        new anchor.BN(75),
        "Neon transit hub",
        { points: {} }
      )
      .accountsPartial({
        globalState: globalStatePda,
        gameRoom: firstRoomPda,
        player: buyerPlayerPda,
        buyer: buyer.publicKey,
        city: chosenCityPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([buyer])
      .rpc();

    const city = await program.account.city.fetch(chosenCityPda);
    const player = await program.account.player.fetch(buyerPlayerPda);

    assert.equal(city.cityId, chosenCityId);
    assert.equal(city.owner.toBase58(), buyer.publicKey.toBase58());
    assert.equal(city.description, "Neon transit hub");
    assert.equal(city.baseRentPrice.toNumber(), 75);
    assert.isAtLeast(city.houseLevel, 0);
    assert.isAtLeast(player.points.toNumber(), 0);
  });

  it("allows the city owner to build a house and increase rent", async () => {
    const cityBefore = await program.account.city.fetch(chosenCityPda);
    const playerBefore = await program.account.player.fetch(buyerPlayerPda);

    if (cityBefore.houseLevel < 3) {
      await program.methods
        .buildCityHouse()
        .accountsPartial({
          globalState: globalStatePda,
          gameRoom: firstRoomPda,
          player: buyerPlayerPda,
          city: chosenCityPda,
          playerAuthority: buyer.publicKey,
        })
        .signers([buyer])
        .rpc();
    }

    const cityAfter = await program.account.city.fetch(chosenCityPda);
    const playerAfter = await program.account.player.fetch(buyerPlayerPda);

    assert.isAtLeast(cityAfter.houseLevel, cityBefore.houseLevel);
    assert.isAtLeast(cityAfter.rentPrice.toNumber(), cityBefore.rentPrice.toNumber());
    assert.isAtMost(playerAfter.points.toNumber(), playerBefore.points.toNumber());
  });

  it("processes a city tile move and updates the room position", async () => {
    const roomBefore = await program.account.gameRoom.fetch(firstRoomPda);
    const currentIndex = Number(roomBefore.currentLocationIndex);
    const allCities = await program.account.city.all();
    const occupied = new Set(
      allCities.map(({ account }: any) => Number(account.cityId))
    );

    let validRoll = -1;
    let targetCityId = chosenCityId;
    let targetCityPda = chosenCityPda;
    for (let roll = 1; roll <= 6; roll++) {
      const nextIndex = (currentIndex + roll) % 100;
      if (nextIndex % 2 !== 0) continue;

      const candidateCityId = nextIndex / 2;
      if (candidateCityId !== chosenCityId && occupied.has(candidateCityId)) continue;

      validRoll = roll;
      targetCityId = candidateCityId;
      [targetCityPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("city"), Buffer.from(new Uint32Array([targetCityId]).buffer)],
        program.programId
      );
      break;
    }

    assert.isAtLeast(validRoll, 1, "Expected a reachable city tile within dice range");

    if (targetCityId !== chosenCityId) {
      await program.methods
        .buyCityAsset(
          targetCityId,
          new anchor.BN(60),
          "Reachable checkpoint",
          { points: {} }
        )
        .accountsPartial({
          globalState: globalStatePda,
          gameRoom: firstRoomPda,
          player: buyerPlayerPda,
          buyer: buyer.publicKey,
          city: targetCityPda,
          systemProgram: SystemProgram.programId,
        })
        .signers([buyer])
        .rpc();
    }

    await program.methods
      .moveRelay(validRoll)
      .accountsPartial({
        globalState: globalStatePda,
        gameRoom: firstRoomPda,
        player: buyerPlayerPda,
        playerAuthority: buyer.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .remainingAccounts([
        {
          pubkey: targetCityPda,
          isSigner: false,
          isWritable: false,
        },
      ])
      .signers([buyer])
      .rpc();

    const roomAfter = await program.account.gameRoom.fetch(firstRoomPda);
    assert.equal(
      Number(roomAfter.currentLocationIndex),
      (currentIndex + validRoll) % 100
    );
  });

  it("processes a blind-box event tile and applies a points penalty branch", async () => {
    const eventPlayerBefore = await program.account.player.fetchNullable(eventPlayerPda);
    if (!eventPlayerBefore) {
      await program.methods
        .buyEntryTicket()
        .accountsPartial({
          globalState: globalStatePda,
          gameRoom: firstRoomPda,
          player: eventPlayerPda,
          buyer: eventPlayer.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([eventPlayer])
        .rpc();
    }

    const roomBefore = await program.account.gameRoom.fetch(firstRoomPda);
    const playerBefore = await program.account.player.fetch(eventPlayerPda);
    const currentIndex = Number(roomBefore.currentLocationIndex);

    let chosenRoll = 1;
    for (let roll = 1; roll <= 6; roll++) {
      const nextIndex = (currentIndex + roll) % 100;
      const blindBoxSeed =
        (Number(roomBefore.roomId) + nextIndex + playerBefore.points.toNumber()) % 4;
      if (nextIndex % 2 === 1 && blindBoxSeed % 2 === 1) {
        chosenRoll = roll;
        break;
      }
    }

    await program.methods
      .moveRelay(chosenRoll)
      .accountsPartial({
        globalState: globalStatePda,
        gameRoom: firstRoomPda,
        player: eventPlayerPda,
        playerAuthority: eventPlayer.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([eventPlayer])
      .rpc();

    const playerAfter = await program.account.player.fetch(eventPlayerPda);
    const roomAfter = await program.account.gameRoom.fetch(firstRoomPda);

    assert.equal(
      Number(roomAfter.currentLocationIndex),
      (currentIndex + chosenRoll) % 100
    );
    assert.equal(
      playerAfter.points.toNumber(),
      playerBefore.points.toNumber() - 120
    );
  });

  it("charges scaled rent when landing on another player's city", async () => {
    const ownerPlayerBefore = await program.account.player.fetchNullable(ownerPlayerPda);
    if (!ownerPlayerBefore) {
      await program.methods
        .buyEntryTicket()
        .accountsPartial({
          globalState: globalStatePda,
          gameRoom: firstRoomPda,
          player: ownerPlayerPda,
          buyer: owner.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([owner])
        .rpc();
    }

    const roomBefore = await program.account.gameRoom.fetch(firstRoomPda);
    const currentIndex = Number(roomBefore.currentLocationIndex);
    const allCities = await program.account.city.all();
    const occupiedByBuyer = new Set(
      allCities
        .filter(({ account }: any) => account.owner.toBase58() === buyer.publicKey.toBase58())
        .map(({ account }: any) => Number(account.cityId))
    );

    let chosenRoll = -1;
    let targetCityId = -1;
    let targetCityPda = opponentCityPda;
    for (let roll = 1; roll <= 6; roll++) {
      const nextIndex = (currentIndex + roll) % 100;
      if (nextIndex % 2 !== 0) continue;
      const candidateCityId = nextIndex / 2;
      if (occupiedByBuyer.has(candidateCityId)) continue;
      chosenRoll = roll;
      targetCityId = candidateCityId;
      [targetCityPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("city"), Buffer.from(new Uint32Array([targetCityId]).buffer)],
        program.programId
      );
      break;
    }

    assert.isAtLeast(chosenRoll, 1, "Expected a reachable city tile within dice range");

    await program.methods
      .buyCityAsset(
        targetCityId,
        new anchor.BN(80),
        "Opponent plaza",
        { points: {} }
      )
      .accountsPartial({
        globalState: globalStatePda,
        gameRoom: firstRoomPda,
        player: ownerPlayerPda,
        buyer: owner.publicKey,
        city: targetCityPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc();

    await program.methods
      .buildCityHouse()
      .accountsPartial({
        globalState: globalStatePda,
        gameRoom: firstRoomPda,
        player: ownerPlayerPda,
        city: targetCityPda,
        playerAuthority: owner.publicKey,
      })
      .signers([owner])
      .rpc();

    const renterBefore = await program.account.player.fetchNullable(renterPlayerPda);
    if (!renterBefore) {
      await program.methods
        .buyEntryTicket()
        .accountsPartial({
          globalState: globalStatePda,
          gameRoom: firstRoomPda,
          player: renterPlayerPda,
          buyer: renter.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([renter])
        .rpc();
    }

    const buyerBefore = await program.account.player.fetch(renterPlayerPda);
    const ownerBefore = await program.account.player.fetch(ownerPlayerPda);
    const opponentCity = await program.account.city.fetch(targetCityPda);

    await program.methods
      .moveRelay(chosenRoll)
      .accountsPartial({
        globalState: globalStatePda,
        gameRoom: firstRoomPda,
        player: renterPlayerPda,
        playerAuthority: renter.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .remainingAccounts([
        {
          pubkey: targetCityPda,
          isSigner: false,
          isWritable: false,
        },
        {
          pubkey: ownerPlayerPda,
          isSigner: false,
          isWritable: true,
        },
      ])
      .signers([renter])
      .rpc();

    const buyerAfter = await program.account.player.fetch(renterPlayerPda);
    const ownerAfter = await program.account.player.fetch(ownerPlayerPda);
    const expectedRent = opponentCity.rentPrice.toNumber();

    assert.equal(
      buyerAfter.points.toNumber(),
      buyerBefore.points.toNumber() - expectedRent
    );
    assert.equal(
      ownerAfter.points.toNumber(),
      ownerBefore.points.toNumber() + expectedRent
    );
  });
});
