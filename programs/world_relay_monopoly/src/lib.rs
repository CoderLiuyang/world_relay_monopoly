use anchor_lang::prelude::*;
use anchor_lang::solana_program::{program::invoke_signed, system_instruction};
use anchor_lang::system_program::Transfer;

declare_id!("JB4mgX3x38nYiNst8743N1y9gsTBwsJpgxrcxfwTeTpm");

// ====================== 游戏常量 ======================
// 赛季持续时间、入场费、棋盘大小、房租与事件奖励等核心参数

const SEASON_DURATION_SECONDS: i64 = 5 * 24 * 60 * 60;
const BUY_WINDOW_SECONDS: i64 = 4 * 24 * 60 * 60;
const ENTRY_TICKET_LAMPORTS: u64 = 30_000_000;
const ROOM_CAPACITY: u16 = 50;
const BOARD_SIZE: u32 = 100;
const CITY_TILE_COUNT: usize = 50;
const START_BONUS_POINTS: u64 = 10;
const EVENT_REWARD_POINTS: u64 = 80;
const EVENT_PENALTY_POINTS: u64 = 60;
const HOUSE_MAX_LEVEL: u8 = 3;
const HOUSE_BUILD_BASE_COST_POINTS: u64 = 100;
const MAX_DESCRIPTION_BYTES: usize = 100;
const MAX_SUMMARY_BYTES: usize = 160;
// 事件格在棋盘上的固定索引位置（共15个）
const EVENT_TILE_INDICES: [u32; 15] = [7, 13, 19, 25, 31, 37, 43, 49, 55, 61, 67, 73, 79, 85, 93];
// 城市格在棋盘上的固定索引位置（共50个）
const CITY_BOARD_INDICES: [u32; 50] = [
    1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24, 26, 27, 28,
    29, 30, 32, 33, 34, 35, 36, 38, 39, 40, 41, 42, 44, 45, 46, 47, 48, 50, 51, 52, 53, 54, 56,
    57, 58, 59,
];

#[program]
pub mod world_relay_monopoly {
    use super::*;

    /// Bootstrap the season state and create the first room.
    /// 初始化全局赛季状态并创建第一个游戏房间
    pub fn initialize_global_state(ctx: Context<InitializeGlobalState>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;

        let global_state = &mut ctx.accounts.global_state;
        global_state.authority = ctx.accounts.authority.key();
        global_state.total_rooms = 1;
        global_state.leader_pubkey = Pubkey::default();
        global_state.leader_points = 0;
        global_state.global_leaderboard_summary = "season initialized".to_string();
        global_state.season_id = 1;
        global_state.bump = ctx.bumps.global_state;

        let first_room = &mut ctx.accounts.first_room;
        first_room.room_id = 0;
        first_room.current_location_index = 0;
        first_room.player_count = 0;
        first_room.start_time = now;
        first_room.end_time = now
            .checked_add(SEASON_DURATION_SECONDS)
            .ok_or(GameError::MathOverflow)?;
        first_room.prize_pool = 0;
        first_room.bump = ctx.bumps.first_room;

        Ok(())
    }

    /// Buy a 0.03 SOL entry ticket. If the active room is full, the next room is created on demand.
    /// 购买0.03 SOL入场券；若当前房间已满，则通过remaining_accounts动态创建下一个房间
    pub fn buy_entry_ticket<'a, 'b, 'c, 'info>(
        ctx: Context<'a, 'b, 'c, 'info, BuyEntryTicket<'info>>,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let global_state = &mut ctx.accounts.global_state;
        let current_room = &mut ctx.accounts.game_room;
        let payer_key = ctx.accounts.buyer.key();

        require!(now >= current_room.start_time, GameError::SeasonNotStarted);
        require!(
            now < current_room.start_time + BUY_WINDOW_SECONDS,
            GameError::TicketWindowClosed
        );
        require!(
            current_room.room_id + 1 == global_state.total_rooms,
            GameError::StaleRoomPassed
        );

        let player = &mut ctx.accounts.player;
        let already_purchased = player.authority != Pubkey::default()
            && player.season_id == global_state.season_id
            && player.has_purchased;
        require!(!already_purchased, GameError::AlreadyPurchased);

        // By default the player joins the current active room.
        let mut target_room_id = current_room.room_id;
        let mut target_room_info = current_room.to_account_info();
        let mut target_room_bump = current_room.bump;
        let mut target_room_is_new = false;

        // When the room is full, the caller provides the next room in remaining accounts.
        if current_room.player_count >= ROOM_CAPACITY {
            let next_room_info = ctx
                .remaining_accounts
                .get(0)
                .ok_or(GameError::MissingNextRoomAccount)?;

            let next_room_id = current_room
                .room_id
                .checked_add(1)
                .ok_or(GameError::MathOverflow)?;
            let (expected_key, next_room_bump) =
                Pubkey::find_program_address(&[b"room", &next_room_id.to_le_bytes()], ctx.program_id);

            require_keys_eq!(
                *next_room_info.key,
                expected_key,
                GameError::InvalidNextRoomAddress
            );

            // Create the new room PDA, then write the room state directly into the account.
            let room_space = GameRoom::space();
            let rent = Rent::get()?.minimum_balance(room_space);
            let room_id_bytes = next_room_id.to_le_bytes();
            let signer_seeds: &[&[u8]] = &[b"room", &room_id_bytes, &[next_room_bump]];
            invoke_signed(
                &system_instruction::create_account(
                    ctx.accounts.buyer.key,
                    next_room_info.key,
                    rent,
                    room_space as u64,
                    ctx.program_id,
                ),
                &[
                    ctx.accounts.buyer.to_account_info(),
                    next_room_info.to_account_info(),
                    ctx.accounts.system_program.to_account_info(),
                ],
                &[signer_seeds],
            )?;

            let mut data = next_room_info.try_borrow_mut_data()?;
            let new_room = GameRoom {
                room_id: next_room_id,
                current_location_index: 0,
                player_count: 0,
                start_time: current_room.start_time,
                end_time: current_room.end_time,
                prize_pool: 0,
                bump: next_room_bump,
            };
            new_room.try_serialize(&mut *data)?;

            global_state.total_rooms = next_room_id + 1;
            target_room_id = next_room_id;
            target_room_info = next_room_info.to_account_info();
            target_room_bump = next_room_bump;
            target_room_is_new = true;
        }

        // Ticket payment goes into the active room prize pool.
        anchor_lang::system_program::transfer(CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            Transfer {
                from: ctx.accounts.buyer.to_account_info(),
                to: target_room_info.clone(),
            },
        ), ENTRY_TICKET_LAMPORTS)?;

        if target_room_is_new {
            // The new room was created above, so update its serialized data by rewriting the full struct.
            let mut data = target_room_info.try_borrow_mut_data()?;
            let room = GameRoom {
                room_id: target_room_id,
                current_location_index: 0,
                player_count: 1,
                start_time: current_room.start_time,
                end_time: current_room.end_time,
                prize_pool: ENTRY_TICKET_LAMPORTS,
                bump: target_room_bump,
            };
            room.try_serialize(&mut *data)?;
        } else {
            current_room.player_count = current_room
                .player_count
                .checked_add(1)
                .ok_or(GameError::MathOverflow)?;
            current_room.prize_pool = current_room
                .prize_pool
                .checked_add(ENTRY_TICKET_LAMPORTS)
                .ok_or(GameError::MathOverflow)?;
        }

        player.authority = payer_key;
        player.points = 1000;
        player.room_id = target_room_id;
        player.last_move_timestamp = now;
        player.season_id = global_state.season_id;
        player.has_purchased = true;
        player.bump = ctx.bumps.player;

        sync_leaderboard(global_state, player)?;
        Ok(())
    }

    /// Move the relay by one dice roll.
    /// The board now has a launch tile, 50 city tiles, 34 plain tiles and 15 star event tiles.
    /// 掷骰子前进：经过起点获得奖励，落到城市需支付租金，落到事件格获得奖励或惩罚
    pub fn move_relay<'a, 'b, 'info, 'c: 'info>(
        ctx: Context<'a, 'b, 'c, 'info, MoveRelay<'info>>,
        dice_roll: u8,
    ) -> Result<()> {
        require!((1..=6).contains(&dice_roll), GameError::InvalidDiceRoll);

        let now = Clock::get()?.unix_timestamp;
        let global_state = &mut ctx.accounts.global_state;
        let game_room = &mut ctx.accounts.game_room;
        let player = &mut ctx.accounts.player;

        require!(now < game_room.end_time, GameError::SeasonEnded);
        require_keys_eq!(
            player.authority,
            ctx.accounts.player_authority.key(),
            GameError::UnauthorizedPlayer
        );
        require_eq!(player.room_id, game_room.room_id, GameError::RoomMismatch);

        let raw_next_location = game_room
            .current_location_index
            .checked_add(dice_roll as u32)
            .ok_or(GameError::MathOverflow)?;
        let passed_start = raw_next_location >= BOARD_SIZE;
        let next_location = raw_next_location % BOARD_SIZE;
        game_room.current_location_index = next_location;
        player.last_move_timestamp = now;

        if passed_start {
            player.points = player
                .points
                .checked_add(START_BONUS_POINTS)
                .ok_or(GameError::MathOverflow)?;
        }

        if let Some(expected_city_id) = city_id_from_board_index(next_location) {
            let city_info = ctx
                .remaining_accounts
                .first()
                .ok_or(GameError::MissingCityAccount)?;
            if let Ok(city) = Account::<City>::try_from(city_info) {
                require_eq!(city.city_id, expected_city_id, GameError::CityMismatch);

                if city.owner == player.authority {
                    msg!(
                        "Player landed on owned city {} and may build up to {} levels",
                        city.city_id,
                        HOUSE_MAX_LEVEL
                    );
                } else if city.owner != Pubkey::default() {
                    let rent = scaled_rent(city.base_rent_price, city.house_level)?;
                    player.points = player
                        .points
                        .checked_sub(rent)
                        .ok_or(GameError::InsufficientPoints)?;

                    // If the owner player account is provided, credit the rent in points too.
                    if let Some(owner_player_info) = ctx.remaining_accounts.get(1) {
                        require!(owner_player_info.is_writable, GameError::MissingOwnerPlayerAccount);
                        let mut owner_player = Account::<Player>::try_from(owner_player_info)?;
                        require_keys_eq!(
                            owner_player.authority,
                            city.owner,
                            GameError::CityOwnerMismatch
                        );
                        owner_player.points = owner_player
                            .points
                            .checked_add(rent)
                            .ok_or(GameError::MathOverflow)?;
                        sync_leaderboard(global_state, &owner_player)?;
                        persist_account(owner_player_info, &*owner_player)?;
                    }
                }
            }
        } else {
            // Blind-box event squares alternate between direct SOL rewards and point penalties.
            if is_event_tile(next_location) {
                let event_seed =
                    (game_room.room_id + next_location + dice_roll as u32 + (player.points % 97) as u32)
                        % 2;
                if event_seed == 0 {
                    player.points = player
                        .points
                        .checked_add(EVENT_REWARD_POINTS)
                        .ok_or(GameError::MathOverflow)?;
                } else {
                    player.points = player
                        .points
                        .checked_sub(EVENT_PENALTY_POINTS)
                        .ok_or(GameError::InsufficientPoints)?;
                }
            } else {
                msg!("Player landed on a plain tile {}", next_location + 1);
            }
        }

        sync_leaderboard(global_state, player)?;
        Ok(())
    }

    /// Buy or sell a city asset. The city PDA is created lazily if it does not exist yet.
    /// 购买或交易城市资产：未铸造的城市会惰性初始化；支持点数或SOL两种支付方式
    pub fn buy_city_asset<'a, 'b, 'info, 'c: 'info>(
        ctx: Context<'a, 'b, 'c, 'info, BuyCityAsset<'info>>,
        city_id: u32,
        rent_price: u64,
        description: String,
        payment_kind: PaymentKind,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let global_state = &mut ctx.accounts.global_state;
        let game_room = &mut ctx.accounts.game_room;
        let buyer = &ctx.accounts.buyer;
        let player = &mut ctx.accounts.player;
        let city = &mut ctx.accounts.city;

        require!(now < game_room.end_time, GameError::SeasonEnded);
        require!(
            description.as_bytes().len() <= MAX_DESCRIPTION_BYTES,
            GameError::DescriptionTooLong
        );
        require_keys_eq!(player.authority, buyer.key(), GameError::UnauthorizedPlayer);
        require_eq!(player.room_id, game_room.room_id, GameError::RoomMismatch);
        let is_new_city = city.owner == Pubkey::default();
        if !is_new_city {
            require_eq!(city.city_id, city_id, GameError::CityMismatch);
        }

        // Secondary market flow: if the city is already owned by someone else, they must sign as the seller.
        if !is_new_city && city.owner != buyer.key() {
            let seller_info = ctx
                .remaining_accounts
                .first()
                .ok_or(GameError::MissingSellerAccount)?;
            require!(seller_info.is_signer, GameError::MissingSellerSignature);
            require!(seller_info.is_writable, GameError::MissingSellerAccount);
            require_keys_eq!(*seller_info.key, city.owner, GameError::CityOwnerMismatch);

            if let PaymentKind::Points = payment_kind {
                player.points = player
                    .points
                    .checked_sub(rent_price)
                    .ok_or(GameError::InsufficientPoints)?;
                let seller_player_info = ctx
                    .remaining_accounts
                    .get(1)
                    .ok_or(GameError::MissingSellerPlayerAccount)?;
                require!(seller_player_info.is_writable, GameError::MissingSellerPlayerAccount);
                let mut seller_player = Account::<Player>::try_from(seller_player_info)?;
                require_keys_eq!(
                    seller_player.authority,
                    city.owner,
                    GameError::CityOwnerMismatch
                );
                seller_player.points = seller_player
                    .points
                    .checked_add(rent_price)
                    .ok_or(GameError::MathOverflow)?;
                sync_leaderboard(global_state, &seller_player)?;
                persist_account(seller_player_info, &*seller_player)?;
            } else {
                anchor_lang::system_program::transfer(
                    CpiContext::new(
                        ctx.accounts.system_program.to_account_info(),
                        Transfer {
                            from: buyer.to_account_info(),
                            to: seller_info.to_account_info(),
                        },
                    ),
                    rent_price,
                )?;
            }
        } else if is_new_city && matches!(payment_kind, PaymentKind::Sol) {
            // Unowned cities pay into the room prize pool; self-owned updates keep the funds with the room.
            anchor_lang::system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.to_account_info(),
                    Transfer {
                        from: buyer.to_account_info(),
                        to: game_room.to_account_info(),
                    },
                ),
                rent_price,
            )?;
            game_room.prize_pool = game_room
                .prize_pool
                .checked_add(rent_price)
                .ok_or(GameError::MathOverflow)?;
        } else if is_new_city {
            // Points are consumed when the city is first minted or refreshed by the buyer.
            player.points = player
                .points
                .checked_sub(rent_price)
                .ok_or(GameError::InsufficientPoints)?;
        }

        city.city_id = city_id;
        city.owner = buyer.key();
        if is_new_city {
            city.base_rent_price = rent_price;
            city.house_level = 0;
        }
        city.rent_price = scaled_rent(city.base_rent_price, city.house_level)?;
        city.description = description;
        city.bump = ctx.bumps.city;

        sync_leaderboard(global_state, player)?;
        Ok(())
    }

    /// Upgrade a city owned by the current player. Each house level increases rent by 50%.
    /// 升级当前玩家拥有的城市建筑，每升一级租金增加50%
    pub fn build_city_house(ctx: Context<BuildCityHouse>) -> Result<()> {
        let global_state = &mut ctx.accounts.global_state;
        let game_room = &ctx.accounts.game_room;
        let player = &mut ctx.accounts.player;
        let city = &mut ctx.accounts.city;

        require_eq!(player.room_id, game_room.room_id, GameError::RoomMismatch);
        require_keys_eq!(
            player.authority,
            ctx.accounts.player_authority.key(),
            GameError::UnauthorizedPlayer
        );
        require_keys_eq!(city.owner, player.authority, GameError::CityOwnerMismatch);
        require!(city.house_level < HOUSE_MAX_LEVEL, GameError::MaxHouseLevelReached);

        let upgrade_cost = HOUSE_BUILD_BASE_COST_POINTS
            .checked_mul((city.house_level as u64) + 1)
            .ok_or(GameError::MathOverflow)?;
        player.points = player
            .points
            .checked_sub(upgrade_cost)
            .ok_or(GameError::InsufficientPoints)?;
        city.house_level = city
            .house_level
            .checked_add(1)
            .ok_or(GameError::MathOverflow)?;
        city.rent_price = scaled_rent(city.base_rent_price, city.house_level)?;
        sync_leaderboard(global_state, player)?;

        Ok(())
    }

    /// After the season ends, the top scorer in the room can claim the accumulated prize pool.
    /// 赛季结束后，全球排行榜第一的玩家可从其所在房间领取累计奖池
    pub fn claim_season_prize(ctx: Context<ClaimSeasonPrize>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let global_state = &mut ctx.accounts.global_state;
        let game_room = &mut ctx.accounts.game_room;
        let player = &mut ctx.accounts.player;

        require!(now >= game_room.end_time, GameError::SeasonNotEnded);
        require_keys_eq!(
            player.authority,
            ctx.accounts.claimant.key(),
            GameError::UnauthorizedPlayer
        );
        require_eq!(player.room_id, game_room.room_id, GameError::RoomMismatch);
        require_keys_eq!(
            player.authority,
            global_state.leader_pubkey,
            GameError::NotSeasonLeader
        );
        require_eq!(player.points, global_state.leader_points, GameError::NotSeasonLeader);

        let prize = game_room.prize_pool;
        require!(prize > 0, GameError::NoPrizePool);

        transfer_lamports_from_room(game_room, &ctx.accounts.claimant, prize)?;
        game_room.prize_pool = 0;

        global_state.global_leaderboard_summary = format!(
            "winner={} prize_claimed={} room={}",
            player.authority, prize, player.room_id
        );
        Ok(())
    }
}

// ====================== 账户定义 ======================
// 每个指令对应的账户校验与约束

#[derive(Accounts)]
// 初始化全局状态与第一个房间
pub struct InitializeGlobalState<'info> {
    #[account(
        init,
        payer = authority,
        space = GlobalState::space(),
        seeds = [b"global-state"],
        bump
    )]
    pub global_state: Account<'info, GlobalState>,

    #[account(
        init,
        payer = authority,
        space = GameRoom::space(),
        seeds = [b"room", &0u32.to_le_bytes()],
        bump
    )]
    pub first_room: Account<'info, GameRoom>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
// 购买入场券：若房间已满，需在remaining_accounts中传入下一个房间PDA
pub struct BuyEntryTicket<'info> {
    #[account(mut, seeds = [b"global-state"], bump = global_state.bump)]
    pub global_state: Account<'info, GlobalState>,

    #[account(mut, seeds = [b"room", &game_room.room_id.to_le_bytes()], bump = game_room.bump)]
    pub game_room: Account<'info, GameRoom>,

    #[account(
        init_if_needed,
        payer = buyer,
        space = Player::space(),
        seeds = [b"player", buyer.key().as_ref()],
        bump
    )]
    pub player: Account<'info, Player>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
// 掷骰子前进：remaining_accounts中可传入落点城市的City PDA及房主Player PDA以结算租金
pub struct MoveRelay<'info> {
    #[account(mut, seeds = [b"global-state"], bump = global_state.bump)]
    pub global_state: Account<'info, GlobalState>,

    #[account(mut, seeds = [b"room", &game_room.room_id.to_le_bytes()], bump = game_room.bump)]
    pub game_room: Account<'info, GameRoom>,

    #[account(
        mut,
        seeds = [b"player", player_authority.key().as_ref()],
        bump = player.bump
    )]
    pub player: Account<'info, Player>,

    #[account(mut)]
    pub player_authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(city_id: u32, rent_price: u64, description: String, payment_kind: PaymentKind)]
// 购买城市资产：购买已拥有城市时，需在remaining_accounts中传入卖家签名及卖家Player PDA
pub struct BuyCityAsset<'info> {
    #[account(mut, seeds = [b"global-state"], bump = global_state.bump)]
    pub global_state: Account<'info, GlobalState>,

    #[account(mut, seeds = [b"room", &game_room.room_id.to_le_bytes()], bump = game_room.bump)]
    pub game_room: Account<'info, GameRoom>,

    #[account(
        mut,
        seeds = [b"player", buyer.key().as_ref()],
        bump = player.bump
    )]
    pub player: Account<'info, Player>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    #[account(
        init_if_needed,
        payer = buyer,
        space = City::space(),
        seeds = [b"city", &city_id.to_le_bytes()],
        bump
    )]
    pub city: Account<'info, City>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
// 领取赛季大奖：只有global_state记录的全球排行榜第一玩家可以调用
pub struct ClaimSeasonPrize<'info> {
    #[account(mut, seeds = [b"global-state"], bump = global_state.bump)]
    pub global_state: Account<'info, GlobalState>,

    #[account(mut, seeds = [b"room", &game_room.room_id.to_le_bytes()], bump = game_room.bump)]
    pub game_room: Account<'info, GameRoom>,

    #[account(
        mut,
        seeds = [b"player", claimant.key().as_ref()],
        bump = player.bump
    )]
    pub player: Account<'info, Player>,

    #[account(mut)]
    pub claimant: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
// 升级城市建筑：消耗点数提升房屋等级，从而增加租金收益
pub struct BuildCityHouse<'info> {
    #[account(mut, seeds = [b"global-state"], bump = global_state.bump)]
    pub global_state: Account<'info, GlobalState>,

    #[account(mut, seeds = [b"room", &game_room.room_id.to_le_bytes()], bump = game_room.bump)]
    pub game_room: Account<'info, GameRoom>,

    #[account(
        mut,
        seeds = [b"player", player_authority.key().as_ref()],
        bump = player.bump
    )]
    pub player: Account<'info, Player>,

    #[account(mut, seeds = [b"city", &city.city_id.to_le_bytes()], bump = city.bump)]
    pub city: Account<'info, City>,

    #[account(mut)]
    pub player_authority: Signer<'info>,
}

// ====================== 状态账户 ======================
// 全局状态、房间、城市、玩家四个核心账户的数据结构

// ====================== State ======================

// 全局状态：记录赛季权威地址、总房间数、排行榜领先者与赛季ID
#[account]
pub struct GlobalState {
    pub authority: Pubkey,
    pub total_rooms: u32,
    pub leader_pubkey: Pubkey,
    pub leader_points: u64,
    pub global_leaderboard_summary: String,
    pub season_id: u64,
    pub bump: u8,
}

impl GlobalState {
    pub fn space() -> usize {
        8 + 32 + 4 + 32 + 8 + 4 + MAX_SUMMARY_BYTES + 8 + 1
    }
}

// 游戏房间：记录房间编号、当前棋盘位置、玩家人数、赛季起止时间与奖池
#[account]
pub struct GameRoom {
    pub room_id: u32,
    pub current_location_index: u32,
    pub player_count: u16,
    pub start_time: i64,
    pub end_time: i64,
    pub prize_pool: u64,
    pub bump: u8,
}

impl GameRoom {
    pub fn space() -> usize {
        8 + 4 + 4 + 2 + 8 + 8 + 8 + 1
    }
}

// 城市资产：记录城市编号、房主地址、租金价格、房屋等级与描述
#[account]
pub struct City {
    pub city_id: u32,
    pub owner: Pubkey,
    pub rent_price: u64,
    pub base_rent_price: u64,
    pub house_level: u8,
    pub description: String,
    pub bump: u8,
}

impl City {
    pub fn space() -> usize {
        8 + 4 + 32 + 8 + 8 + 1 + 4 + MAX_DESCRIPTION_BYTES + 1
    }
}

// 玩家状态：记录钱包地址、点数、所在房间、最近移动时间、赛季ID与购票状态
#[account]
pub struct Player {
    pub authority: Pubkey,
    pub points: u64,
    pub room_id: u32,
    pub last_move_timestamp: i64,
    pub season_id: u64,
    pub has_purchased: bool,
    pub bump: u8,
}

impl Player {
    pub fn space() -> usize {
        8 + 32 + 8 + 4 + 8 + 8 + 1 + 1
    }
}

// 支付方式枚举：点数支付或SOL支付
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum PaymentKind {
    Points,
    Sol,
}

// ====================== 错误码 ======================
// 游戏中所有可能抛出的自定义错误

// ====================== Errors ======================

#[error_code]
pub enum GameError {
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Season has not started")]
    SeasonNotStarted,
    #[msg("Entry ticket window is closed")]
    TicketWindowClosed,
    #[msg("The active room is stale")]
    StaleRoomPassed,
    #[msg("A next room account is required")]
    MissingNextRoomAccount,
    #[msg("The next room PDA does not match the expected address")]
    InvalidNextRoomAddress,
    #[msg("The season has ended")]
    SeasonEnded,
    #[msg("The season has not ended yet")]
    SeasonNotEnded,
    #[msg("Invalid dice roll")]
    InvalidDiceRoll,
    #[msg("Unauthorized player")]
    UnauthorizedPlayer,
    #[msg("Player room mismatch")]
    RoomMismatch,
    #[msg("Not enough points")]
    InsufficientPoints,
    #[msg("City account does not match the board index")]
    CityMismatch,
    #[msg("City owner mismatch")]
    CityOwnerMismatch,
    #[msg("Missing seller account")]
    MissingSellerAccount,
    #[msg("Missing seller signature")]
    MissingSellerSignature,
    #[msg("Missing seller player account")]
    MissingSellerPlayerAccount,
    #[msg("Missing city account")]
    MissingCityAccount,
    #[msg("Missing owner player account")]
    MissingOwnerPlayerAccount,
    #[msg("Description exceeds 100 bytes")]
    DescriptionTooLong,
    #[msg("Leader check failed")]
    NotSeasonLeader,
    #[msg("No prize pool to claim")]
    NoPrizePool,
    #[msg("Global leaderboard summary exceeds the configured size")]
    SummaryTooLong,
    #[msg("City has reached the maximum house level")]
    MaxHouseLevelReached,
    #[msg("This wallet has already purchased an entry ticket for the current season")]
    AlreadyPurchased,
}

// ====================== 辅助函数 ======================
// 棋盘查询、租金计算、排行榜同步、转账与持久化等工具函数

// ====================== Helpers ======================

// 判断指定棋盘索引是否为事件格
fn is_event_tile(index: u32) -> bool {
    EVENT_TILE_INDICES.contains(&index)
}

// 根据棋盘索引查找对应的城市编号（若该索引不是城市格则返回None）
fn city_id_from_board_index(index: u32) -> Option<u32> {
    CITY_BOARD_INDICES
        .iter()
        .position(|board_index| *board_index == index)
        .map(|city_id| city_id as u32)
}

// 根据房屋等级计算实际租金：每级增加50%
fn scaled_rent(base_rent: u64, house_level: u8) -> Result<u64> {
    let multiplier = 100u64
        .checked_add(50u64.checked_mul(house_level as u64).ok_or(GameError::MathOverflow)?)
        .ok_or(GameError::MathOverflow)?;
    base_rent
        .checked_mul(multiplier)
        .ok_or(GameError::MathOverflow)?
        .checked_div(100)
        .ok_or(GameError::MathOverflow.into())
}

// 同步排行榜：若玩家点数超过当前领先者，则更新全局领先者信息
fn sync_leaderboard(global_state: &mut Account<GlobalState>, player: &Player) -> Result<()> {
    if player.points >= global_state.leader_points || global_state.leader_pubkey == player.authority {
        global_state.leader_pubkey = player.authority;
        global_state.leader_points = player.points;

        let summary = format!(
            "leader={} points={} room={}",
            player.authority, player.points, player.room_id
        );
        require!(summary.as_bytes().len() <= MAX_SUMMARY_BYTES, GameError::SummaryTooLong);
        global_state.global_leaderboard_summary = summary;
    }
    Ok(())
}

// 从房间账户向领奖人转账SOL（用于赛季大奖发放）
fn transfer_lamports_from_room(
    game_room: &Account<GameRoom>,
    recipient: &Signer,
    lamports: u64,
) -> Result<()> {
    let room_info = game_room.to_account_info();
    let recipient_info = recipient.to_account_info();
    **room_info.try_borrow_mut_lamports()? = room_info
        .lamports()
        .checked_sub(lamports)
        .ok_or(GameError::MathOverflow)?;
    **recipient_info.try_borrow_mut_lamports()? = recipient_info
        .lamports()
        .checked_add(lamports)
        .ok_or(GameError::MathOverflow)?;
    Ok(())
}

// 将账户数据序列化后写回链上账户存储
fn persist_account<T: anchor_lang::AccountSerialize>(
    account_info: &AccountInfo,
    account: &T,
) -> Result<()> {
    let mut data = account_info.try_borrow_mut_data()?;
    account.try_serialize(&mut *data)?;
    Ok(())
}
