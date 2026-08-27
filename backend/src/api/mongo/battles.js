const express = require('express');
const { getDatabase } = require('../../db/mongoConnection');
const crypto = require('crypto');

const router = express.Router();

// Create a new battle
router.post('/create', async (req, res) => {
    try {
        const { creator_wallet, playerAddress, opponent_wallet, opponentHandle, game_type, sport, creator_username, myHandle, opponent_username, creator_avatar, opponent_avatar } = req.body;

        // Alias support
        const cWallet = creator_wallet || playerAddress;
        const oWallet = opponent_wallet; // Frontend seemingly sends this correctly if set, or we can add alias
        const game = game_type || sport;
        const cUsername = creator_username || myHandle;
        const oUsername = opponent_username || opponentHandle;

        if (!cWallet || !game) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const db = getDatabase();
        const battlesCollection = db.collection('battles');
        const usersCollection = db.collection('users'); // Add users collection

        // XP CHECK & DEDUCTION
        const result = await usersCollection.findOneAndUpdate(
            { wallet: cWallet.toLowerCase(), xp: { $gte: 5 } },
            { $inc: { xp: -5 } },
            { returnDocument: 'after' }
        );
        if (!result) return res.status(400).json({ error: 'Insufficient XP. You need 5 XP to create a battle.' });

        const battleId = Date.now().toString(36) + Math.random().toString(36).substr(2, 9);

        const battleData = {
            id: battleId,
            battle_id: battleId,
            creator_wallet: cWallet.toLowerCase(),
            opponent_wallet: oWallet ? oWallet.toLowerCase() : null,
            creator_username: cUsername || null,
            opponent_username: oUsername || null,
            creator_avatar: creator_avatar || null,
            opponent_avatar: opponent_avatar || null,
            game_type: game,
            sport: game.toLowerCase(),
            status: 'pending',
            created_at: new Date(),
            expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24h expiry
        };

        await battlesCollection.insertOne(battleData);

        res.status(201).json({ success: true, id: battleId, battle_id: battleId, invite_link: `/battle/${battleId}` });
    } catch (error) {
        console.error('Error creating battle:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get all battles (with optional status filter)
router.get('/', async (req, res) => {
    try {
        const { status } = req.query; // 'pending', 'active', 'completed'
        const db = getDatabase();
        const battlesCollection = db.collection('battles');

        const query = {};
        if (status) {
            query.status = status.toLowerCase();
        }

        const battles = await battlesCollection.find(query)
            .sort({ created_at: -1 })
            .limit(50)
            .toArray();

        // Transform for frontend
        const transformedBattles = battles.map(b => ({
            id: b.battle_id,
            sport: b.game_type,
            status: (b.status || 'PENDING').toUpperCase(),
            createdAt: new Date(b.created_at).getTime(),
            player1: {
                address: b.creator_wallet,
                twitterHandle: b.creator_username || 'Player 1',
                score: b.player1_score || 0
            },
            player2: {
                address: b.opponent_wallet || 'pending',
                twitterHandle: b.opponent_username || 'Player 2',
                score: b.player2_score || 0
            }
        }));

        res.json({ battles: transformedBattles });
    } catch (error) {
        console.error('Error fetching battles:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get battle details
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const db = getDatabase();
        const battlesCollection = db.collection('battles');
        const usersCollection = db.collection('users');

        const battle = await battlesCollection.findOne({
            $or: [{ battle_id: id }, { id }]
        });

        if (!battle) {
            return res.status(404).json({ error: 'Battle not found' });
        }

        // Fetch players
        const creator = await usersCollection.findOne({ wallet: battle.creator_wallet });
        const opponent = battle.opponent_wallet ? await usersCollection.findOne({ wallet: battle.opponent_wallet }) : null;

        // Transform to Frontend Model
        const transformedBattle = {
            id: battle.battle_id || battle.id,
            sport: battle.game_type || battle.sport || 'chess',
            status: (battle.status || 'PENDING').toUpperCase(),
            createdAt: new Date(battle.created_at).getTime(),
            rulesAccepted: true,
            player1: {
                address: battle.creator_wallet,
                username: battle.creator_username || (creator ? creator.username : 'Player 1'),
                twitterHandle: battle.creator_username || (creator ? creator.username : 'Player 1'),
                avatar: battle.creator_avatar,
                score: battle.player1_score || 0,
                // Add default or fetched snapshot data if available in DB eventually
                currentSnapshot: { likes: 0, retweets: 0, replies: 0 }
            },
            player2: {
                address: battle.opponent_wallet || 'pending', // show 'pending' if not joined
                username: battle.opponent_username || (opponent ? opponent.username : 'Player 2'),
                twitterHandle: battle.opponent_username || (opponent ? opponent.username : 'Player 2'),
                avatar: battle.opponent_avatar,
                score: battle.player2_score || 0,
                currentSnapshot: { likes: 0, retweets: 0, replies: 0 }
            }
        };

        res.json({ battle: transformedBattle });
    } catch (error) {
        console.error('Error fetching battle:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Join battle (if opponent was not specified or matches)
router.post('/join', async (req, res) => {
    try {
        const { battle_id, player_wallet } = req.body;
        const db = getDatabase();
        const battlesCollection = db.collection('battles');

        const battle = await battlesCollection.findOne({
            $or: [{ battle_id }, { id: battle_id }]
        });

        if (!battle) return res.status(404).json({ error: 'Battle not found' });
        if (battle.status !== 'pending') return res.status(400).json({ error: 'Battle not open' });

        // If opponent was specified, verify
        if (battle.opponent_wallet && battle.opponent_wallet !== player_wallet.toLowerCase()) {
            return res.status(403).json({
                error: 'Not authorized to join this battle',
                details: `Expected ${battle.opponent_wallet}, got ${player_wallet.toLowerCase()}`
            });
        }

        await battlesCollection.updateOne(
            { $or: [{ battle_id }, { id: battle_id }] },
            {
                $set: {
                    status: 'active',
                    opponent_wallet: player_wallet.toLowerCase(),
                    started_at: new Date()
                }
            }
        );

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
