import { generateMockData } from './data-generator.js';

class Store {
    constructor() {
        // App State
        this.state = {
            filters: {
                periodDays: 30,
                currency: 'base', // 'base' or 'local'
                role: 'Admin', // 'Viewer', 'Analyst', 'Finance', 'Admin'
                searchClub: ''
            },
            data: null
        };
        
        this.listeners = [];
    }

    async init() {
        // Simulate network request
        return new Promise(resolve => {
            setTimeout(() => {
                this.state.data = generateMockData();
                resolve();
            }, 500);
        });
    }

    // Subscribe to state changes
    subscribe(listener) {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    // Notify listeners
    notify() {
        this.listeners.forEach(listener => listener(this.state));
    }

    // Update filter and notify
    setFilter(key, value) {
        this.state.filters[key] = value;
        this.notify();
    }

    // --- Selectors (Data Getters) ---

    // Get current role
    getRole() {
        return this.state.filters.role;
    }

    // Get currency suffix (_base or _local)
    getCurrencySuffix() {
        return this.state.filters.currency === 'base' ? '_base' : '_local';
    }

    // Filter fact table by date range
    getFilteredActivity() {
        if (!this.state.data) return [];
        
        const { periodDays } = this.state.filters;
        const now = new Date();
        const cutoffDate = new Date(now.getTime() - periodDays * 24 * 60 * 60 * 1000);

        return this.state.data.fact_club_activity.filter(row => {
            return new Date(row.period_start) >= cutoffDate;
        });
    }

    // Aggregate KPIs
    getKPIs() {
        const activity = this.getFilteredActivity();
        const suffix = this.getCurrencySuffix();

        let active_players = 0;
        let total_hands = 0;
        let total_fee = 0;
        let pnl = 0;

        activity.forEach(row => {
            active_players += row.active_players;
            total_hands += row.total_hands;
            total_fee += row[`total_fee${suffix}`];
            pnl += row[`pnl${suffix}`];
        });

        // Mock trend calculation
        const activePlayersTrend = 2.4;
        const totalFeeTrend = 5.1;

        // Top 3 clubs by P&L
        const clubPnl = {};
        activity.forEach(row => {
            if (!clubPnl[row.club_id]) clubPnl[row.club_id] = 0;
            clubPnl[row.club_id] += row[`pnl${suffix}`];
        });
        
        const top3 = Object.entries(clubPnl)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([id]) => {
                const club = this.state.data.dim_club.find(c => c.club_id === id);
                return club ? club.club_code : id;
            })
            .join(', ');

        return {
            active_players,
            active_players_trend: activePlayersTrend,
            total_hands,
            total_fee,
            total_fee_trend: totalFeeTrend,
            pnl,
            top_3_pnl: top3
        };
    }

    // Get daily series for combined chart
    getDailySeries() {
        const activity = this.getFilteredActivity();
        const suffix = this.getCurrencySuffix();

        const dailyData = {};
        
        activity.forEach(row => {
            const date = row.period_start.split('T')[0];
            if (!dailyData[date]) {
                dailyData[date] = { hands: 0, fee: 0 };
            }
            dailyData[date].hands += row.total_hands;
            dailyData[date].fee += row[`total_fee${suffix}`];
        });

        const sortedDates = Object.keys(dailyData).sort();
        
        return {
            dates: sortedDates,
            hands: sortedDates.map(d => dailyData[d].hands),
            fee: sortedDates.map(d => parseFloat(dailyData[d].fee.toFixed(2)))
        };
    }

    // Get Bad Beat stacked data per club
    getBadBeatData() {
        const activity = this.getFilteredActivity();
        const suffix = this.getCurrencySuffix();
        
        const clubMap = {};
        
        activity.forEach(row => {
            if (!clubMap[row.club_id]) {
                const clubInfo = this.state.data.dim_club.find(c => c.club_id === row.club_id);
                clubMap[row.club_id] = {
                    code: clubInfo ? clubInfo.club_code : row.club_id,
                    contrib: 0,
                    payout: 0
                };
            }
            clubMap[row.club_id].contrib += row[`badbeat_contribution${suffix}`];
            clubMap[row.club_id].payout += row[`badbeat_payouts${suffix}`];
        });

        const clubs = Object.values(clubMap);
        
        return {
            categories: clubs.map(c => c.code),
            series: [
                { name: 'Contributions', data: clubs.map(c => parseFloat(c.contrib.toFixed(2))) },
                { name: 'Payouts', data: clubs.map(c => parseFloat(c.payout.toFixed(2))) }
            ]
        };
    }

    // Get aggregated data for the table
    getTableData() {
        const activity = this.getFilteredActivity();
        const suffix = this.getCurrencySuffix();
        const { searchClub } = this.state.filters;

        const clubMap = {};
        
        activity.forEach(row => {
            if (!clubMap[row.club_id]) {
                const clubInfo = this.state.data.dim_club.find(c => c.club_id === row.club_id);
                clubMap[row.club_id] = {
                    ...clubInfo,
                    active_players: 0,
                    total_hands: 0,
                    total_fee: 0,
                    insurance: 0,
                    bb_contrib: 0,
                    bb_payout: 0,
                    ev_cashout: 0,
                    pnl: 0
                };
            }
            clubMap[row.club_id].active_players += row.active_players;
            clubMap[row.club_id].total_hands += row.total_hands;
            clubMap[row.club_id].total_fee += row[`total_fee${suffix}`];
            clubMap[row.club_id].insurance += row[`insurance${suffix}`];
            clubMap[row.club_id].bb_contrib += row[`badbeat_contribution${suffix}`];
            clubMap[row.club_id].bb_payout += row[`badbeat_payouts${suffix}`];
            clubMap[row.club_id].ev_cashout += row[`ev_cashout${suffix}`];
            clubMap[row.club_id].pnl += row[`pnl${suffix}`];
        });

        let data = Object.values(clubMap);

        if (searchClub) {
            const query = searchClub.toLowerCase();
            data = data.filter(c => 
                c.club_code.toLowerCase().includes(query) || 
                c.club_name.toLowerCase().includes(query)
            );
        }

        // Default sort by total_fee desc
        data.sort((a, b) => b.total_fee - a.total_fee);

        return data;
    }

    getEvents() {
        if (!this.state.data) return [];
        return this.state.data.fact_badbeat_event;
    }

    getHeatmapData() {
        if (!this.state.data) return [];
        return this.state.data.heatmapSeries;
    }
}

export const store = new Store();
