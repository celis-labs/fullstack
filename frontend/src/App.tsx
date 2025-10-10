import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import PollsList from './pages/PollsList';
import PollDetail from './pages/PollDetail';
import CreatePoll from './pages/CreatePoll';
import PublicPoll from './pages/PublicPoll';
import { theme } from './styles/theme';
const PrivateRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        background: theme.colors.background,
        color: theme.colors.textPrimary,
        fontSize: '18px'
      }}>
        Загрузка...
      </div>
    );
  }
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
};
const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        background: theme.colors.background,
        color: theme.colors.textPrimary,
        fontSize: '18px'
      }}>
        Загрузка...
      </div>
    );
  }
  return isAuthenticated ? <Navigate to="/polls" /> : <>{children}</>;
};
function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/polls" />} />
          <Route
            path="/login"
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicRoute>
                <Register />
              </PublicRoute>
            }
          />
          <Route
            path="/polls"
            element={
              <PrivateRoute>
                <PollsList />
              </PrivateRoute>
            }
          />
          <Route
            path="/polls/create"
            element={
              <PrivateRoute>
                <CreatePoll />
              </PrivateRoute>
            }
          />
          <Route
            path="/polls/:id"
            element={
              <PrivateRoute>
                <PollDetail />
              </PrivateRoute>
            }
          />
          <Route
            path="/poll/:token"
            element={<PublicPoll />}
          />
          <Route path="*" element={<Navigate to="/polls" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
export default App;
