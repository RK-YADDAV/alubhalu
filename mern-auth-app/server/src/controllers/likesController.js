const Like = require('../models/Like');
const Post = require('../models/Post');
const Comment = require('../models/Comment');

exports.togglePostLike = async (req, res) => {
	try {
		const userId = req.user?.id || req.user?._id;
		if (!userId) return res.status(401).json({ message: 'Unauthorized' });
		const { postId } = req.params;

		const existing = await Like.findOne({ user: userId, post: postId });
		if (existing) {
            await existing.deleteOne();
            const count = await Like.countDocuments({ post: postId });
            await Post.findByIdAndUpdate(postId, { $set: { likesCount: count } });
            return res.json({ liked: false, likesCount: count });
		}
        await Like.create({ user: userId, post: postId });
        const count = await Like.countDocuments({ post: postId });
        await Post.findByIdAndUpdate(postId, { $set: { likesCount: count } });
        return res.json({ liked: true, likesCount: count });
	} catch (err) {
		return res.status(500).json({ message: 'Failed to toggle like' });
	}
};

exports.toggleCommentLike = async (req, res) => {
	try {
		const userId = req.user?.id || req.user?._id;
		if (!userId) return res.status(401).json({ message: 'Unauthorized' });
		const { commentId } = req.params;

		const existing = await Like.findOne({ user: userId, comment: commentId });
		if (existing) {
            await existing.deleteOne();
            const count = await Like.countDocuments({ comment: commentId });
            await Comment.findByIdAndUpdate(commentId, { $set: { likesCount: count } });
            return res.json({ liked: false, likesCount: count });
		}
        await Like.create({ user: userId, comment: commentId });
        const count = await Like.countDocuments({ comment: commentId });
        await Comment.findByIdAndUpdate(commentId, { $set: { likesCount: count } });
        return res.json({ liked: true, likesCount: count });
	} catch (err) {
		return res.status(500).json({ message: 'Failed to toggle like' });
	}
};


