import { useEffect, useState } from 'react';
import { supabase } from '../supabase';

// Hook para obtener y suscribirse al estado de autenticación de Supabase
export function useUser() {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    // Obtener sesión actual al montar con manejo de token inválido
    (async () => {
      const { data, error } = await supabase.auth.getSession();
      if (!mounted) return;
      if (error && String(error.message).toLowerCase().includes('invalid refresh token')) {
        // Si el refresh token es inválido, cerrar sesión para limpiar el estado almacenado
        try {
          await supabase.auth.signOut();
        } catch {}
        setSession(null);
        setUser(null);
        setLoading(false);
        return;
      }
      const currentSession = data?.session ?? null;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      setLoading(false);
    })();

    // Suscribirse a cambios de auth
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe?.();
      authListener?.unsubscribe?.();
    };
  }, []);

  return { user, session, loading };
}