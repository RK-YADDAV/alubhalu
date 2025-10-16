import React, { useEffect, useState } from 'react';
import { createPost, getMyPosts } from '../api/posts';
import { addComment, getComments } from '../api/comments';
import { togglePostLike, toggleCommentLike } from '../api/likes';
import { searchUsers } from '../api/users';
import { useHistory } from 'react-router-dom';
import { getUserIdFromToken } from '../utils/auth';
import { FaHeart, FaComment } from 'react-icons/fa';


const Dashboard = () => {
    const [content, setContent] = useState('');
    const [file, setFile] = useState(null);
		const [previewUrl, setPreviewUrl] = useState(null);
    const [posts, setPosts] = useState([]);
    const [commentsMap, setCommentsMap] = useState({});
    const [newCommentMap, setNewCommentMap] = useState({});
    const [replyOpenMap, setReplyOpenMap] = useState({});
    const [replyTextMap, setReplyTextMap] = useState({});
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const history = useHistory();

	const loadPosts = async () => {
		const data = await getMyPosts();
		// Client-side guard: only keep posts for the logged-in user id
		const myId = getUserIdFromToken();
		const filtered = myId ? data.filter(p => String(p.user) === String(myId) || String(p.user?._id) === String(myId)) : data;
		setPosts(filtered);
        // Preload comments for each post
        const entries = await Promise.all(
            data.map(async (p) => [p._id, await getComments(p._id)])
        );
        const map = {};
        entries.forEach(([id, comments]) => { map[id] = comments; });
        setCommentsMap(map);
    };

    useEffect(() => { loadPosts(); }, []);

		// Build a local preview URL when a file is selected
		useEffect(() => {
			if (!file) {
				setPreviewUrl(null);
				return;
			}
			const url = URL.createObjectURL(file);
			setPreviewUrl(url);
			return () => URL.revokeObjectURL(url);
		}, [file]);

    const onCreate = async (e) => {
        e.preventDefault();
			if (!content.trim() && !file) return; // allow image-only posts
        await createPost(content.trim(), file);
        setContent('');
        setFile(null);
        await loadPosts();
    };

	// Optimistically update a single post's likes count in local state
	const updatePostLikesLocal = (postId, newLikesCount) => {
		setPosts((prev) => prev.map(p => p._id === postId ? { ...p, likesCount: newLikesCount } : p));
	};

    const onSearch = async (e) => {
        e.preventDefault();
        if (!query.trim()) return;
        setSearching(true);
        try {
            const users = await searchUsers(query.trim());
            setResults(users);
        } finally {
            setSearching(false);
        }
    };

    const onAddComment = async (postId) => {
        const text = (newCommentMap[postId] || '').trim();
        if (!text) return;
        await addComment(postId, text);
        setNewCommentMap({ ...newCommentMap, [postId]: '' });
        const updated = await getComments(postId);
        setCommentsMap({ ...commentsMap, [postId]: updated });
    };

    const onReply = async (postId, parentId) => {
        const text = (replyTextMap[parentId] || '').trim();
        if (!text) return;
        await addComment(postId, text, parentId);
        setReplyTextMap({ ...replyTextMap, [parentId]: '' });
        setReplyOpenMap({ ...replyOpenMap, [parentId]: false });
        const updated = await getComments(postId);
        setCommentsMap({ ...commentsMap, [postId]: updated });
    };

	// Optimistically update a single comment's likes count in local state
	const updateCommentLikesLocal = (postId, commentId, newLikesCount) => {
		setCommentsMap((prev) => {
			const list = prev[postId] || [];
			const next = list.map(c => c._id === commentId ? { ...c, likesCount: newLikesCount } : c);
			return { ...prev, [postId]: next };
		});
	};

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
                                    getComments(postId).then((updated) => setCommentsMap((prev) => ({ ...prev, [postId]: updated })));
                                }
                            } catch (_) {
                                getComments(postId).then((updated) => setCommentsMap((prev) => ({ ...prev, [postId]: updated })));
                            }
                        }}
                        style={{ marginLeft: 8 }}
                    >
                        Like ({node.likesCount || 0})
                    </button>
                </div>
                <button type="button" onClick={() => setReplyOpenMap({ ...replyOpenMap, [node._id]: !replyOpenMap[node._id] })} style={{ marginTop: 4 }}>Reply</button>
                {replyOpenMap[node._id] && (
                    <div style={{ marginTop: 4 }}>
                        <input
                            type="text"
                            value={replyTextMap[node._id] || ''}
                            onChange={(e) => setReplyTextMap({ ...replyTextMap, [node._id]: e.target.value })}
                            placeholder="Write a reply"
                            style={{ width: 240, marginRight: 8 }}
                        />
                        <button type="button" onClick={() => onReply(postId, node._id)}>Post Reply</button>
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

    const apiBase = process.env.REACT_APP_API_BASE || 'http://localhost:5000';
    return (
        <div style={{
            fontFamily: "'Inter', sans-serif",
            background: 'linear-gradient(135deg, #f0f4f8, #d9e2ec)',
            minHeight: '100vh',
            padding: 24
        }}>
            <h1 style={{
                textAlign: 'center',
                color: '#1f2937',
                fontSize: 36,
                marginBottom: 24,
                letterSpacing: '1px'
            }}>Dashboard</h1>

            {/* Post Creation Form */}
            <form
                onSubmit={onCreate}
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    background: '#ffffff',
                    padding: 24,
                    borderRadius: 16,
                    boxShadow: '0 10px 25px rgba(0,0,0,0.08)',
                    marginBottom: 32
                }}
            >
                <input
                    type="text"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="What's on your mind?"
                    style={{
                        width: '100%',
                        maxWidth: 500,
                        padding: 14,
                        marginBottom: 12,
                        borderRadius: 12,
                        border: '1px solid #ccc',
                        fontSize: 16,
                        outline: 'none',
                        transition: 'all 0.3s'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                    onBlur={(e) => e.target.style.borderColor = '#ccc'}
                />
                <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    style={{
                        marginBottom: 16,
                        cursor: 'pointer'
                    }}
                />
                <button
                    type="submit"
                    style={{
                        background: '#3b82f6',
                        color: '#fff',
                        padding: '12px 28px',
                        fontSize: 16,
                        fontWeight: 'bold',
                        borderRadius: 14,
                        border: 'none',
                        cursor: 'pointer',
                        transition: 'all 0.3s'
                    }}
                    onMouseEnter={(e) => e.target.style.background = '#2563eb'}
                    onMouseLeave={(e) => e.target.style.background = '#3b82f6'}
                >
                    Post
                </button>
            </form>

            {previewUrl && (
                <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    marginBottom: 32
                }}>
                    <img
                        alt="preview"
                        src={previewUrl}
                        style={{
                            maxWidth: 400,
                            maxHeight: 400,
                            borderRadius: 20,
                            boxShadow: '0 10px 20px rgba(0,0,0,0.1)'
                        }}
                    />
                </div>
            )}

            {/* Search Users */}
            <div style={{
                maxWidth: 600,
                margin: '0 auto 48px auto',
                background: '#ffffff',
                borderRadius: 16,
                padding: 20,
                boxShadow: '0 10px 25px rgba(0,0,0,0.08)'
            }}>
                <h3 style={{ marginBottom: 16, color: '#111827', fontSize: 22 }}>Find Users</h3>
                <form
                    onSubmit={onSearch}
                    style={{ display: 'flex', marginBottom: 16 }}
                >
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search by name"
                        style={{
                            flex: 1,
                            padding: 10,
                            borderRadius: 12,
                            border: '1px solid #ccc',
                            outline: 'none',
                            marginRight: 8,
                            fontSize: 15
                        }}
                    />
                    <button
                        type="submit"
                        style={{
                            padding: '10px 20px',
                            background: '#10b981',
                            color: '#fff',
                            borderRadius: 12,
                            border: 'none',
                            cursor: 'pointer',
                            fontWeight: 'bold',
                            transition: 'all 0.3s'
                        }}
                        onMouseEnter={(e) => e.target.style.background = '#059669'}
                        onMouseLeave={(e) => e.target.style.background = '#10b981'}
                    >
                        Search
                    </button>
                </form>
                <div>
                    {searching ? 'Searching...' : results.map(u => (
                        <div
                            key={u._id}
                            style={{
                                padding: 12,
                                borderBottom: '1px solid #eee',
                                cursor: 'pointer',
                                transition: 'background 0.2s'
                            }}
                            onClick={() => history.push(`/users/${u._id}`)}
                            onMouseEnter={(e) => e.currentTarget.style.background = '#f3f4f6'}
                            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                        >
                            <div style={{ fontWeight: '600', color: '#1f2937' }}>{u.name}</div>
                            <div style={{ fontSize: 12, color: '#6b7280' }}>{u.email}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Posts Grid */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                gap: 24
            }}>
                {posts.map((post) => (
                    <div
                        key={post._id}
                        style={{
                            background: '#ffffff',
                            borderRadius: 20,
                            padding: 20,
                            boxShadow: '0 15px 35px rgba(0,0,0,0.08)',
                            transition: 'transform 0.3s'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-4px)'}
                        onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                    >
                        <div style={{ fontSize: 16, color: '#111827', marginBottom: 12 }}>
                            {post.content}
                        </div>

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
                                        boxShadow: '0 10px 20px rgba(0,0,0,0.08)'
                                    }}
                                />
                            </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            {/* Like Button */}
                            <button
                                type="button"
                                onClick={async () => {
                                    const current = Number(post.likesCount || 0);
                                    updatePostLikesLocal(post._id, current + 1);
                                    try {
                                        const res = await togglePostLike(post._id);
                                        if (res && typeof res.likesCount === 'number') {
                                            updatePostLikesLocal(post._id, res.likesCount);
                                        } else if (res && typeof res.liked === 'boolean') {
                                            const reconciled = res.liked ? current + 1 : Math.max(0, current - 1);
                                            updatePostLikesLocal(post._id, reconciled);
                                        } else {
                                            loadPosts();
                                        }
                                    } catch (_) {
                                        loadPosts();
                                    }
                                }}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    background: '#f59e0b',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: 12,
                                    padding: '6px 14px',
                                    cursor: 'pointer',
                                    fontWeight: '600',
                                    transition: 'all 0.3s'
                                }}
                                onMouseEnter={(e) => e.target.style.background = '#d97706'}
                                onMouseLeave={(e) => e.target.style.background = '#f59e0b'}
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
                            <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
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
                                    onClick={() => onAddComment(post._id)}
                                    style={{
                                        background: '#6366f1',
                                        color: '#fff',
                                        borderRadius: 12,
                                        border: 'none',
                                        padding: '8px 16px',
                                        fontWeight: 'bold',
                                        cursor: 'pointer',
                                        transition: 'all 0.3s'
                                    }}
                                    onMouseEnter={(e) => e.target.style.background = '#4f46e5'}
                                    onMouseLeave={(e) => e.target.style.background = '#6366f1'}
                                >
                                    Comment
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Dashboard;