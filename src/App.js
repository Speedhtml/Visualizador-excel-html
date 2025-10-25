import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isAdmin } from './firebase';
import Login from './components/Login';
import Upload from './components/Upload';
import View from './components/View';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return <div className="container">Carregando...</div>;
  }


  
  return (
    <Router>
      <Routes>
        <Route 
          path="/" 
          element={
            user ? (
              isAdmin(user.email) ? (
                <Navigate to="/upload" replace />
              ) : (
                <Navigate to="/view" replace />
              )
            ) : (
              <Login />
            )
          } 
        />
        <Route 
          path="/upload" 
          element={
            user && isAdmin(user.email) ? (
              <Upload user={user} />
            ) : (
              <Navigate to="/" replace />
            )
          } 
        />
        <Route 
          path="/view" 
          element={
            user ? (
              <View user={user} />
            ) : (
              <Navigate to="/" replace />
            )
          } 
        />
      </Routes>
    </Router>
  );
}

export default App;