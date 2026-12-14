const express = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');
const Facility = require('../models/Facility');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');

const userRouter = express.Router();

//console.log({ authenticateToken, authorizeRoles });

// Adding User Management Roles ... basic CRUD functions

// Get all users (Admin only)
userRouter.get('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const users = await User.find().select('-password'); // Exclude passwords
        res.json(users);
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Add a new user (Admin only)
async function validFacilities(ids) {
    return Array.isArray(ids) && ids.length > 0 && ids.length <= 100 &&
        ids.every(id => typeof id === 'string' && /^[a-f0-9]{24}$/.test(id)) &&
        new Set(ids).size === ids.length &&
        await Facility.countDocuments({ _id: { $in: ids } }) === ids.length;
}

userRouter.post('/', authenticateToken, authorizeRoles('admin'),
    body('username').isString().trim().notEmpty(),
    body('email').isString().trim().isEmail(),
    body('password').isString().isLength({ min: 6 }),
    body('role').optional().isString().isIn(User.schema.path('role').enumValues),
    async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Invalid account details' });
    const { username, email, password, role, facilities } = req.body;
    if (role === 'qa' && (password.length < 12 || Buffer.byteLength(password) > 72)) {
        return res.status(400).json({ error: 'Use at least 12 characters and at most 72 bytes' });
    }

    try {
        if ((role === 'qa' || facilities !== undefined) && !await validFacilities(facilities)) {
            return res.status(400).json({ error: 'Select valid facilities' });
        }
        const existingUser = await User.findOne({ $or: [{ email }, { username }] });
        if (existingUser) {
            return res.status(400).json({ error: 'Username or email already exists' });
        }

        const newUser = new User({ username, email, password, role, facilities });
        await newUser.save();
        if (role === 'qa') console.info(JSON.stringify({
            event: 'qa.created', actorId: req.user.id, accountId: newUser.id, at: new Date().toISOString()
        }));
        res.status(201).json({ message: 'User created successfully' });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ error: 'Account already exists' });
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// QA memberships are rechecked on every request. Additions require a fresh login.
userRouter.put('/:id/qa-facilities', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { facilities } = req.body;
        if (!/^[a-f0-9]{24}$/.test(req.params.id) ||
            !Array.isArray(facilities) || (facilities.length && !await validFacilities(facilities))) {
            return res.status(400).json({ error: 'Invalid facilities' });
        }
        const result = await User.updateOne({ _id: req.params.id, role: 'qa' }, { $set: { facilities } });
        if (!result.matchedCount) return res.sendStatus(404);
        console.info(JSON.stringify({
            event: 'qa.assignments', actorId: req.user.id, accountId: req.params.id,
            facilities, at: new Date().toISOString()
        }));
        return res.sendStatus(204);
    } catch {
        return res.status(500).json({ error: 'Unable to update assignments' });
    }
});

// Update a user (Admin only)
userRouter.put('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    const { id } = req.params;
    const { username, email, role } = req.body;

    try {
        // QA identities are separate from operational accounts. Avoid role conversions
        // that could leave previously issued operational sessions active.
        if (role === 'qa' || (role !== undefined && typeof role !== 'string')) {
            return res.status(400).json({ error: 'Create a separate QA account' });
        }
        const updatedUser = await User.findOneAndUpdate(
            { _id: id, role: { $ne: 'qa' } },
            { $set: { username, email, role } },
            { new: true, runValidators: true }
        ).select('-password');
        if (!updatedUser) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(updatedUser);
    } catch (error) {
        console.error('Error updating user:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Delete a user (Admin only)
userRouter.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    const { id } = req.params;

    try {
        const deletedUser = await User.findByIdAndDelete(id);
        if (!deletedUser) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        console.error('Error deleting user:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Add a route to render the user management page
userRouter.get('/manage', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const users = await User.find().select('-password');
        res.render('users', { users });
    } catch (error) {
        console.error('Error rendering user management page:', error);
        res.status(500).send('Internal Server Error');
    }
});

userRouter.get('/me', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id; // Assuming authenticateToken sets req.user
        const user = await User.findById(userId).select('-password'); // Exclude password
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(user);
    } catch (error) {
        console.error('Error fetching user info:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

module.exports = userRouter;
