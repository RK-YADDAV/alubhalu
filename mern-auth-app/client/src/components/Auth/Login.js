import React, { useEffect, useState } from 'react';
import { useHistory } from 'react-router-dom';
import { login } from '../../api/auth';
import { setToken, removeToken } from '../../utils/auth';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const history = useHistory();

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const data = await login({ email, password });
            if (data && data.token) {
                setToken(data.token);
            }
            history.push('/dashboard');
        } catch (err) {
            setError('Invalid email or password');
        }
    };

    // Ensure no stale session from another user when arriving at Login
    useEffect(() => {
        removeToken();
    }, []);

    return (
        <div>
            <h2>Login</h2>
            {error && <p>{error}</p>}
            <form onSubmit={handleSubmit}>
                <div>
                    <label>Email:</label>
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                </div>
                <div>
                    <label>Password:</label>
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                </div>
                <button type="submit">Login</button>
            </form>
        </div>
    );
};

export default Login;