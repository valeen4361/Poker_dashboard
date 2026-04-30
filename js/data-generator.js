// Utility functions for generation
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomFloat = (min, max) => Number((Math.random() * (max - min) + min).toFixed(2));
const generateId = () => Math.random().toString(36).substr(2, 9);
const daysInWeek = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function generateMockData() {
    const clubsCount = 10;
    const daysCount = 30;
    const now = new Date();
    
    // 1. Generate dim_club
    const dim_club = [];
    const regions = ['LATAM', 'EU', 'NA', 'ASIA'];
    for (let i = 1; i <= clubsCount; i++) {
        dim_club.push({
            club_id: `C${i.toString().padStart(3, '0')}`,
            club_code: `CODE${i}`,
            club_name: `Club Premium ${i}`,
            country_region: regions[randomInt(0, regions.length - 1)],
            club_master_name: `Master ${i}`,
            currency_code: i % 3 === 0 ? 'EUR' : (i % 2 === 0 ? 'BRL' : 'USD'),
            created_at: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString(),
            updated_at: now.toISOString(),
            data_source: 'db_main'
        });
    }

    // 2. Generate fact_club_activity
    const fact_club_activity = [];
    // 2.1 Extra: Generate hourly data for heatmap
    const heatmap_data = []; // { x: hour, y: dayOfWeek, val: hands }
    
    // Initialize heatmap array structure expected by ApexCharts
    // series: [{ name: 'Lunes', data: [{x: '00:00', y: 10}, ...] }, ...]
    const heatmapSeries = daysInWeek.map(day => ({
        name: day,
        data: Array.from({length: 24}, (_, i) => ({
            x: `${i.toString().padStart(2, '0')}:00`,
            y: 0,
            active_players: 0,
            total_fee_base: 0
        }))
    }));

    for (let c = 0; c < clubsCount; c++) {
        const club = dim_club[c];
        
        for (let d = 0; d < daysCount; d++) {
            const date = new Date(now.getTime() - (daysCount - d) * 24 * 60 * 60 * 1000);
            const period_start = new Date(date.setHours(0, 0, 0, 0)).toISOString();
            const period_end = new Date(date.setHours(23, 59, 59, 999)).toISOString();
            
            const active_players = randomInt(50, 500);
            const total_hands = randomInt(1000, 10000);
            const total_fee_base = randomFloat(100, 2000);
            
            // Generate related metrics
            const insurance_base = total_fee_base * randomFloat(0.1, 0.2);
            const squid_game_base = total_fee_base * randomFloat(0.05, 0.1);
            
            const badbeat_contribution_base = total_fee_base * randomFloat(0.02, 0.05);
            // Rarely payouts happen, let's simulate sporadic payouts
            const badbeat_payouts_base = Math.random() > 0.9 ? randomFloat(500, 5000) : 0;
            
            const leaderboard_reward_union_base = total_fee_base * 0.02;
            const leaderboard_reward_club_base = total_fee_base * 0.01;
            const bubble_protection_base = total_fee_base * 0.015;
            
            const ev_cashout_base = randomFloat(50, 300);
            
            // P&L calculation
            const pnl_base = total_fee_base - badbeat_payouts_base - leaderboard_reward_union_base;

            fact_club_activity.push({
                period_start,
                period_end,
                club_id: club.club_id,
                active_players,
                total_hands,
                total_fee_local: total_fee_base * (club.currency_code === 'BRL' ? 5 : 1), // dummy conversion
                total_fee_base,
                insurance_local: insurance_base * 5,
                insurance_base,
                ev_cashout_local: ev_cashout_base * 5,
                ev_cashout_base,
                squid_game_local: squid_game_base * 5,
                squid_game_base,
                badbeat_contribution_local: badbeat_contribution_base * 5,
                badbeat_contribution_base,
                badbeat_payouts_local: badbeat_payouts_base * 5,
                badbeat_payouts_base,
                leaderboard_reward_union_local: leaderboard_reward_union_base * 5,
                leaderboard_reward_union_base,
                leaderboard_reward_club_local: leaderboard_reward_club_base * 5,
                leaderboard_reward_club_base,
                bubble_protection_local: bubble_protection_base * 5,
                bubble_protection_base,
                pnl_local: pnl_base * 5,
                pnl_base,
                currency_code: club.currency_code,
                created_at: now.toISOString(),
                updated_at: now.toISOString(),
                data_source: 'db_main'
            });

            // Populate heatmap data (simulate hourly distribution)
            const dayIdx = date.getDay(); // 0 = Sun
            for (let h = 0; h < 24; h++) {
                // Peak hours 18:00 to 23:00
                const isPeak = h >= 18 && h <= 23;
                const multiplier = isPeak ? randomFloat(1.5, 3.0) : randomFloat(0.2, 1.0);
                
                const hourlyHands = Math.floor((total_hands / 24) * multiplier);
                const hourlyPlayers = Math.floor((active_players / 24) * multiplier);
                const hourlyFee = (total_fee_base / 24) * multiplier;

                heatmapSeries[dayIdx].data[h].y += hourlyHands;
                heatmapSeries[dayIdx].data[h].active_players += hourlyPlayers;
                heatmapSeries[dayIdx].data[h].total_fee_base += hourlyFee;
            }
        }
    }

    // 3. Generate fact_badbeat_event (5 recent events)
    const fact_badbeat_event = [];
    for (let i = 0; i < 5; i++) {
        const club = dim_club[randomInt(0, clubsCount - 1)];
        fact_badbeat_event.push({
            event_date: new Date(now.getTime() - randomInt(1, 10) * 24 * 60 * 60 * 1000).toISOString(),
            club_id: club.club_id,
            contribution_amount_local: randomFloat(50, 150),
            payout_amount_local: randomFloat(1000, 10000),
            payout_recipient_player_id: `PLYR-${generateId().toUpperCase()}`,
            notes: 'Royal Flush vs Quads',
            created_at: now.toISOString()
        });
    }

    // Sort events by date descending
    fact_badbeat_event.sort((a, b) => new Date(b.event_date) - new Date(a.event_date));

    // 4. Generate fact_leaderboard_reward
    const fact_leaderboard_reward = [];
    for (let i = 0; i < 15; i++) {
        const club = dim_club[randomInt(0, clubsCount - 1)];
        fact_leaderboard_reward.push({
            period_start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(),
            period_end: now.toISOString(),
            club_id: club.club_id,
            reward_type: 'Weekly Union',
            reward_amount_local: randomFloat(100, 500),
            reward_amount_base: randomFloat(100, 500),
            created_at: now.toISOString()
        });
    }

    return {
        dim_club,
        fact_club_activity,
        fact_badbeat_event,
        fact_leaderboard_reward,
        heatmapSeries
    };
}
