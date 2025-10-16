const TOKEN_KEY = 'authToken';

export const setToken = (token) => {
    localStorage.setItem(TOKEN_KEY, token);
};

export const getToken = () => {
    return localStorage.getItem(TOKEN_KEY);
};

export const removeToken = () => {
    localStorage.removeItem(TOKEN_KEY);
};

export const isAuthenticated = () => {
    return getToken() !== null;
};

export const getUserIdFromToken = () => {
    const token = getToken();
    if (!token) return null;
    try {
        const payloadSegment = token.split('.')[1];
        const json = atob(payloadSegment.replace(/-/g, '+').replace(/_/g, '/'));
        const payload = JSON.parse(json);
        return payload?.id || payload?._id || null;
    } catch (_) {
        return null;
    }
};