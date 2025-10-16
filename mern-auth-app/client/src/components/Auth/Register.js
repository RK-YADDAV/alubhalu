import React, { useEffect, useState } from 'react';
import { useHistory } from 'react-router-dom';
import { register } from '../../api/auth';
import { setToken, removeToken } from '../../utils/auth';

const Register = () => {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
    });
    const [error, setError] = useState('');
    const history = useHistory();

    const { name, email, password } = formData;

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const data = await register({ name, email, password });
            if (data && data.token) {
                setToken(data.token);
                history.push('/dashboard');
                return;
            }
            history.push('/login');
        } catch (err) {
            const message = (err && err.response && err.response.data && err.response.data.message)
                ? err.response.data.message
                : (err && err.message)
                    ? err.message
                    : 'Registration failed. Please try again.';
            setError(message);
        }
    };

    // Ensure no stale session from another user when arriving at Register
    useEffect(() => {
        removeToken();
    }, []);

    return (
        <div>
            <h2>Register</h2>
            {error && <p>{error}</p>}
            <form onSubmit={handleSubmit}>
                <div>
                    <label>Name</label>
                    <input type="text" name="name" value={name} onChange={handleChange} required />
                </div>
                <div>
                    <label>Email</label>
                    <input type="email" name="email" value={email} onChange={handleChange} required />
                </div>
                <div>
                    <label>Password</label>
                    <input type="password" name="password" value={password} onChange={handleChange} required />
                </div>
                <button type="submit">Register</button>
            </form>
        </div>
    );
};

export default Register;