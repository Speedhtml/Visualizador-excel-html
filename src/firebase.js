import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

// Configuração do Firebase (só para auth)
const firebaseConfig = {
  apiKey: "AIzaSyDnbeY1n7hi8okZajNyw32MfHrgTqAhY6w",
  authDomain: "auto-html-1f6f1.firebaseapp.com",
  projectId: "auto-html-1f6f1",
  storageBucket: "auto-html-1f6f1.firebasestorage.app",
  messagingSenderId: "1028791774717",
  appId: "1:1028791774717:web:4642c1436acc3b7c4dbd94"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Supabase Config - Substitua pelas suas credenciais
export const SUPABASE_CONFIG = {
  url: 'https://yldatnpjukagutoiltnd.supabase.co',        // Project URL
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlsZGF0bnBqdWthZ3V0b2lsdG5kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjEyNTg4NTMsImV4cCI6MjA3NjgzNDg1M30.YjirTuBgOKSfvSvWk8VcEFYdu47UalMFEPc2r05nlBU'  // anon public key
};

export const ADMIN_EMAILS = [
  'speedadmin@hotmail.com'
];

export const isAdmin = (email) => {
  return ADMIN_EMAILS.includes(email);
};

