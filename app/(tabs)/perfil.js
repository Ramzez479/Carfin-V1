import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useUser } from '../../hooks/useUser';
import { supabase } from '../../supabase';
import appJson from '../../app.json';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Perfil() {
  const router = useRouter();
  const { user } = useUser();
  const [profilePhotoUrl, setProfilePhotoUrl] = useState(null);
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      if (!user) return;
      const { data, error } = await supabase
        .from('app_users')
        .select('profile_photo_url, display_name')
        .or(`id.eq.${user.id},user_id.eq.${user.id}`)
        .maybeSingle();
      if (!error && data) {
        setProfilePhotoUrl(data.profile_photo_url ?? null);
        setDisplayName(data.display_name ?? '');
      }
    };
    loadProfile();
  }, [user]);

  const onLogout = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      Alert.alert('Error', error.message);
      return;
    }
    router.replace('/');
  }, [router]);

  const version = appJson?.expo?.version || '1.0.0';
  const lastUpdate = 'Febrero 2024';
  const name = displayName || user?.user_metadata?.name || user?.user_metadata?.full_name || (user?.email ? user.email.split('@')[0] : 'usuario');
  const initial = (name?.[0] || 'U').toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.container} stickyHeaderIndices={[0]} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* Header pegajoso */}
        <View style={styles.headerBar}>
          <Text style={styles.headerTitle}>Perfil</Text>
        </View>

        {/* Tarjeta de usuario */}
        <View style={styles.userCard}>
          {profilePhotoUrl ? (
            <Image source={{ uri: profilePhotoUrl }} style={styles.bigAvatar} />
          ) : (
            <View style={styles.bigAvatarPlaceholder}>
              <Text style={styles.bigAvatarInitial}>{initial}</Text>
            </View>
          )}
          <View style={{ height: 12 }} />
          <Text style={styles.userName}>{name}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
        </View>

        {/* Secciones */}
        <TouchableOpacity style={styles.rowItem} activeOpacity={0.85}>
          <Ionicons name="person" size={18} color="#cbd5e1" />
          <Text style={styles.rowLabel}>Editar Perfil</Text>
          <Ionicons name="chevron-forward" size={18} color="#cbd5e1" style={{ marginLeft: 'auto' }} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.rowItem} activeOpacity={0.85}>
          <Ionicons name="star" size={18} color="#cbd5e1" />
          <Text style={styles.rowLabel}>Configuración</Text>
          <Ionicons name="chevron-forward" size={18} color="#cbd5e1" style={{ marginLeft: 'auto' }} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.rowItem} activeOpacity={0.85}>
          <Ionicons name="help-circle" size={18} color="#cbd5e1" />
          <Text style={styles.rowLabel}>Ayuda y Soporte</Text>
          <Ionicons name="chevron-forward" size={18} color="#cbd5e1" style={{ marginLeft: 'auto' }} />
        </TouchableOpacity>

        {/* Información de la App */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Información de la App</Text>
          <View style={{ height: 10 }} />
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Versión:</Text>
            <Text style={styles.infoValue}>{version}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Última actualización:</Text>
            <Text style={styles.infoValue}>{lastUpdate}</Text>
          </View>
        </View>

        {/* Botón rojo Cerrar Sesión */}
        <TouchableOpacity style={styles.logoutButton} onPress={onLogout} activeOpacity={0.9}>
          <Text style={styles.logoutText}>Cerrar Sesión</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f1113' },
  container: { flex: 1, backgroundColor: '#0f1113' },
  headerBar: { backgroundColor: '#0f1113', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#15181b' },
  headerTitle: { color: 'white', fontSize: 20, fontWeight: '700' },

  userCard: { backgroundColor: '#15181b', borderRadius: 16, marginHorizontal: 16, marginTop: 12, padding: 20, alignItems: 'center' },
  bigAvatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#1c1f22' },
  bigAvatarPlaceholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#00d19d', alignItems: 'center', justifyContent: 'center' },
  bigAvatarInitial: { color: '#0f1113', fontWeight: '800', fontSize: 28 },
  userName: { color: 'white', fontSize: 18, fontWeight: '700' },
  userEmail: { color: '#98a2b3', marginTop: 4 },

  rowItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#15181b', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, marginHorizontal: 16, marginTop: 12 },
  rowLabel: { color: 'white', marginLeft: 8, fontWeight: '600' },

  infoCard: { backgroundColor: '#15181b', borderRadius: 16, marginHorizontal: 16, marginTop: 16, padding: 16 },
  infoTitle: { color: 'white', fontSize: 16, fontWeight: '700' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  infoKey: { color: '#cbd5e1' },
  infoValue: { color: 'white', fontWeight: '600' },

  logoutButton: { backgroundColor: '#ff2d55', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginHorizontal: 16, marginTop: 16 },
  logoutText: { color: 'white', fontWeight: '700' },
});