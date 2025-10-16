import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getUserPosts } from '../api/posts';
import { getComments, addComment } from '../api/comments';
import { togglePostLike, toggleCommentLike } from '../api/likes';
import { isAuthenticated } from '../utils/auth';
import { FaHeart, FaComment } from 'react-icons/fa';

const PublicProfile = () => {
    const { userId } = useParams();
    const [posts, setPosts] = useState([]);
    const [commentsMap, setCommentsMap] = useState({});
    const [newCommentMap, setNewCommentMap] = useState({});
    const [replyOpenMap, setReplyOpenMap] = useState({});
    const [replyTextMap, setReplyTextMap] = useState({});

	const buildThread = (flat) => {
		const byId = {};
		flat.forEach(c => { byId[c._id] = { ...c, children: [] }; });
		const roots = [];
		flat.forEach(c => {
			if (c.parentComment) {
				const parent = byId[c.parentComment];
				if (parent) parent.children.push(byId[c._id]);
				else roots.push(byId[c._id]);
			} else {
				roots.push(byId[c._id]);
			}
		});
		return roots;
	};

    // Optimistically update a single comment's likes count in local state
    const updateCommentLikesLocal = (postId, commentId, newLikesCount) => {
        setCommentsMap((prev) => {
            const list = prev[postId] || [];
            const next = list.map(c => c._id === commentId ? { ...c, likesCount: newLikesCount } : c);
            return { ...prev, [postId]: next };
        });
    };

    const renderComments = (postId, nodes, level = 0) => {
		return nodes.map(node => (
            <div key={node._id} style={{ padding: '4px 0 4px ' + level * 16 + 'px' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontWeight: 600, color: '#111827' }}>{node.user?.name || 'User'}</span>
                    <span style={{ fontSize: 12, color: '#6b7280' }}>{new Date(node.createdAt).toLocaleString()}</span>
                </div>
                <div style={{ marginTop: 4 }}>
                    {node.content}
                    <button
                        type="button"
                        onClick={async () => {
                            if (!isAuthenticated()) return alert('Please log in to like');
                            // Optimistic bump
                            const current = Number(node.likesCount || 0);
                            updateCommentLikesLocal(postId, node._id, current + 1);
                            try {
                                const res = await toggleCommentLike(node._id);
                                if (res && typeof res.likesCount === 'number') {
                                    updateCommentLikesLocal(postId, node._id, res.likesCount);
                                } else if (res && typeof res.liked === 'boolean') {
                                    const reconciled = res.liked ? current + 1 : Math.max(0, current - 1);
                                    updateCommentLikesLocal(postId, node._id, reconciled);
                                } else {
                                    const updated = await getComments(postId);
                                    setCommentsMap(prev => ({ ...prev, [postId]: updated }));
                                }
                            } catch (_) {
                                const updated = await getComments(postId);
                                setCommentsMap(prev => ({ ...prev, [postId]: updated }));
                            }
                        }}
                        style={{ marginLeft: 8 }}
                    >
                        Like ({node.likesCount || 0})
                    </button>
                </div>
                {isAuthenticated() && (
                    <button
                        type="button"
                        onClick={() => setReplyOpenMap({ ...replyOpenMap, [node._id]: !replyOpenMap[node._id] })}
                        style={{ marginTop: 4 }}
                    >
                        Reply
                    </button>
                )}
                {replyOpenMap[node._id] && (
                    <div style={{ marginTop: 4 }}>
                        <input
                            type="text"
                            value={replyTextMap[node._id] || ''}
                            onChange={(e) => setReplyTextMap({ ...replyTextMap, [node._id]: e.target.value })}
                            placeholder="Write a reply"
                            style={{ width: 240, marginRight: 8 }}
                        />
                        <button
                            type="button"
                            onClick={async () => {
                                const text = (replyTextMap[node._id] || '').trim();
                                if (!text) return;
                                await addComment(postId, text, node._id);
                                setReplyTextMap({ ...replyTextMap, [node._id]: '' });
                                setReplyOpenMap({ ...replyOpenMap, [node._id]: false });
                                const updated = await getComments(postId);
                                setCommentsMap({ ...commentsMap, [postId]: updated });
                            }}
                        >
                            Post Reply
                        </button>
                    </div>
                )}
				{node.children.length > 0 && (
					<div style={{ marginTop: 4 }}>
                        {renderComments(postId, node.children, level + 1)}
					</div>
				)}
			</div>
		));
	};

	useEffect(() => {
		const load = async () => {
			const data = await getUserPosts(userId);
			setPosts(data);
			const entries = await Promise.all(
				data.map(async (p) => [p._id, await getComments(p._id)])
			);
			const map = {};
			entries.forEach(([id, comments]) => { map[id] = comments; });
			setCommentsMap(map);
		};
		load();
	}, [userId]);

	const apiBase = process.env.REACT_APP_API_BASE || '';

    return (
        <div style={{
            fontFamily: "'Inter', sans-serif",
            background: 'linear-gradient(135deg, #f0f4f8, #d9e2ec)',
            minHeight: '100vh',
            padding: 24
        }}>
            <h1 style={{
                textAlign: 'center',
                fontSize: 36,
                color: '#1f2937',
                marginBottom: 32,
                letterSpacing: '1px'
            }}>Public Profile</h1>

            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                gap: 24
            }}>
                {posts.map((post) => (
                    <div
                        key={post._id}
                        style={{
                            background: '#ffffff',
                            borderRadius: 20,
                            padding: 20,
                            boxShadow: '0 12px 30px rgba(0,0,0,0.08)',
                            transition: 'transform 0.3s',
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-4px)'}
                        onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                    >
                        {/* Post content */}
                        <div style={{ fontSize: 16, color: '#111827', marginBottom: 12 }}>
                            {post.content}
                        </div>

                        {/* Post image */}
                        {post.imageUrl && (
                            <div style={{ marginBottom: 12 }}>
                                <img
                                    alt="post"
                                    src={post.imageUrl.startsWith('http') ? post.imageUrl : `${apiBase}${post.imageUrl}`}
                                    style={{
                                        width: '100%',
                                        maxHeight: 300,
                                        objectFit: 'cover',
                                        borderRadius: 16,
                                        boxShadow: '0 8px 20px rgba(0,0,0,0.1)'
                                    }}
                                />
                            </div>
                        )}

                        {/* Like button and timestamp */}
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 12
                        }}>
                            <button
                                type="button"
                                onClick={async () => {
                                    if (!isAuthenticated()) return alert('Please log in to like');
                                    await togglePostLike(post._id);
                                    const refreshed = await getUserPosts(userId);
                                    setPosts(refreshed);
                                    const updated = await getComments(post._id);
                                    setCommentsMap({ ...commentsMap, [post._id]: updated });
                                }}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    background: '#ef4444',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: 12,
                                    padding: '6px 14px',
                                    cursor: 'pointer',
                                    fontWeight: '600',
                                    transition: 'all 0.3s'
                                }}
                                onMouseEnter={(e) => e.target.style.background = '#dc2626'}
                                onMouseLeave={(e) => e.target.style.background = '#ef4444'}
                            >
                                <FaHeart /> {post.likesCount || 0}
                            </button>

                            <div style={{ fontSize: 12, color: '#6b7280' }}>
                                {new Date(post.createdAt).toLocaleString()}
                            </div>
                        </div>

                        {/* Comments */}
                        <div style={{ marginTop: 8 }}>
                            <strong style={{ color: '#111827', display: 'flex', alignItems: 'center', gap: 6 }}>
                                <FaComment /> Comments
                            </strong>
                            <div style={{ marginTop: 8 }}>
                                {renderComments(post._id, buildThread(commentsMap[post._id] || []))}
                            </div>

                            {/* Add comment */}
                            <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                                {isAuthenticated() ? (
                                    <>
                                        <input
                                            type="text"
                                            value={newCommentMap[post._id] || ''}
                                            onChange={(e) => setNewCommentMap({ ...newCommentMap, [post._id]: e.target.value })}
                                            placeholder="Add a comment"
                                            style={{
                                                flex: 1,
                                                padding: 10,
                                                borderRadius: 12,
                                                border: '1px solid #ccc',
                                                outline: 'none',
                                                fontSize: 14
                                            }}
                                        />
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const text = (newCommentMap[post._id] || '').trim();
                                                if (!text) return;
                                                await addComment(post._id, text);
                                                setNewCommentMap({ ...newCommentMap, [post._id]: '' });
                                                const updated = await getComments(post._id);
                                                setCommentsMap({ ...commentsMap, [post._id]: updated });
                                            }}
                                            style={{
                                                background: '#3b82f6',
                                                color: '#fff',
                                                borderRadius: 12,
                                                border: 'none',
                                                padding: '8px 16px',
                                                fontWeight: 'bold',
                                                cursor: 'pointer',
                                                transition: 'all 0.3s'
                                            }}
                                            onMouseEnter={(e) => e.target.style.background = '#2563eb'}
                                            onMouseLeave={(e) => e.target.style.background = '#3b82f6'}
                                        >
                                            Comment
                                        </button>
                                    </>
                                ) : (
                                    <div style={{ color: '#6b7280' }}>Log in to comment</div>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default PublicProfile;


