import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, RefreshControl, TouchableOpacity, ScrollView, Image, Alert } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolate,
  Extrapolate,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useUser } from '../../hooks/useUser';
import { supabase } from '../../supabase';
import { SafeAreaView } from 'react-native-safe-area-context';

const currency = (n) =>
  typeof n === 'number'
    ? n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 })
    : '';

const fallback = 'https://images.unsplash.com/photo-1549924231-f129b911e442?q=80&w=800&auto=format&fit=crop';

const ItemCard = ({ item, onPress }) => {
  const maxDrag = 80; // px hacia la derecha para “peek”
  const tx = useSharedValue(0);

  const gesture = Gesture.Pan()
    .onUpdate((e) => {
      tx.value = Math.min(Math.max(e.translationX, 0), maxDrag);
    })
    .onEnd(() => {
      tx.value = withSpring(0, { damping: 15, stiffness: 150 });
    });

  const imgStyle = useAnimatedStyle(() => {
    const scale = interpolate(tx.value, [0, maxDrag], [1, 1.15], Extrapolate.CLAMP);
    const radius = interpolate(tx.value, [0, maxDrag], [12, 16], Extrapolate.CLAMP);
    return { transform: [{ scale }], borderRadius: radius };
  });

  const chevronStyle = useAnimatedStyle(() => {
    const opacity = interpolate(tx.value, [0, maxDrag], [0.25, 1]);
    const translateX = interpolate(tx.value, [0, maxDrag], [0, 6]);
    return { opacity, transform: [{ translateX }] };
  });

  const firstPhoto = Array.isArray(item.photos) && item.photos.length ? item.photos[0] : fallback;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={styles.card}>
        <TouchableOpacity activeOpacity={0.8} onPress={onPress}>
          <View style={styles.row}>
            <Animated.Image source={{ uri: firstPhoto }} style={[styles.thumb, imgStyle]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {item.make} {item.model} {item.year ?? ''}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {item.plates ?? '—'}
              </Text>
              {!!item.purchase_price && (
                <Text style={styles.price}>{currency(item.purchase_price)}</Text>
              )}
            </View>
            <Animated.Text style={[styles.chevron, chevronStyle]}>{'›'}</Animated.Text>
          </View>

          {item.status ? (
            <View style={[styles.chip, chipBg(item.status)]}>
              <Text style={styles.chipText}>{labelStatus(item.status)}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </Animated.View>
    </GestureDetector>
  );
};

const labelStatus = (s) => (s === 'vendido' ? 'Vendido' : s === 'apartado' ? 'Apartado' : 'Activo');

const chipBg = (s) => {
  if (s === 'vendido') return { backgroundColor: '#3b3b3b' };
  if (s === 'apartado') return { backgroundColor: '#a97a00' };
  return { backgroundColor: '#0b6b4f' };
};

export default function Home() {
  const router = useRouter();
  const { user, loading: authLoading } = useUser();

  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [showSelectVehicleModal, setShowSelectVehicleModal] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/');
    }
  }, [authLoading, user]);

  const fetchVehicles = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('vehicles')
      .select('id, make, model, year, plates, purchase_price, status, photos')
      .order('created_at', { ascending: false })
      .limit(100);
    setLoading(false);
    if (error) {
      console.error(error);
      return;
    }
    setVehicles(data ?? []);
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchVehicles();
  }, [fetchVehicles, user]);

  // Suscripción en tiempo real a cambios en vehicles
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel('public:vehicles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicles' }, () => {
        fetchVehicles();
      })
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {}
    };
  }, [user, fetchVehicles]);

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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchVehicles();
    setRefreshing(false);
  }, [fetchVehicles]);

  const greetingName = displayName || user?.user_metadata?.name || user?.user_metadata?.full_name || (user?.email ? user.email.split('@')[0] : 'usuario');

  const onAddExpense = () => setShowSelectVehicleModal(true);
  const onConsultaRepuve = () => router.push('/(tabs)/consultas?view=repuve');
  const onConsultaAdeudos = () => router.push('/(tabs)/consultas?view=ocr');
  const onReportes = () => Alert.alert('Reportes', 'Próximamente.');

  const handleSelectVehicle = (veh) => {
    setShowSelectVehicleModal(false);
    router.push({ pathname: '/vehicleView', params: { id: String(veh.id), openExpense: '1' } });
  };

  if (authLoading || !user) {
    return (
      <View style={styles.container}>
        <Text style={styles.screenTitle}>Cargando...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.container} stickyHeaderIndices={[0]} contentContainerStyle={{ paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00d19d" />}>
        <View style={styles.header}>
          <View style={styles.headerTextBlock}>
            <Text style={styles.appTitle} numberOfLines={1}>CarFin</Text>
            <Text style={styles.greeting} numberOfLines={1} ellipsizeMode="tail">Hola, {greetingName}</Text>
          </View>
          {profilePhotoUrl ? (
            <Image source={{ uri: profilePhotoUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" color="#0f1113" size={22} />
            </View>
          )}
        </View>

        <Text style={styles.sectionTitle}>Mis Vehículos</Text>
        <View style={styles.listContainer}>
          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 }}>
            {vehicles.map((item) => (
              <ItemCard
                key={String(item.id)}
                item={item}
                onPress={() => router.push({ pathname: '/vehicleView', params: { id: String(item.id) } })}
              />
            ))}
            {!loading && vehicles.length === 0 ? (
              <View style={{ padding: 32, alignItems: 'center' }}>
                <Text style={{ color: '#98a2b3' }}>Aún no has agregado vehículos.</Text>
              </View>
            ) : null}
          </ScrollView>
        </View>

        <Text style={styles.sectionTitle}>Acciones Rápidas</Text>
        <View style={styles.quickGrid}>
          <TouchableOpacity style={styles.quickTile} onPress={onAddExpense} activeOpacity={0.85}>
            <Ionicons name="cash" size={22} color="#00d19d" />
            <Text style={styles.quickLabel}>Agregar Gasto</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickTile} onPress={onConsultaRepuve} activeOpacity={0.85}>
            <Ionicons name="star" size={22} color="#00d19d" />
            <Text style={styles.quickLabel}>Consulta Repuve</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickTile} onPress={onConsultaAdeudos} activeOpacity={0.85}>
            <Ionicons name="document-text" size={22} color="#00d19d" />
            <Text style={styles.quickLabel}>Consulta Adeudos</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickTile} onPress={onReportes} activeOpacity={0.85}>
            <Ionicons name="bar-chart" size={22} color="#00d19d" />
            <Text style={styles.quickLabel}>Reportes</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {showSelectVehicleModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Selecciona un vehículo</Text>
            <View style={styles.modalList}>
              {vehicles.length === 0 ? (
                <Text style={{ color: '#98a2b3' }}>No hay vehículos disponibles.</Text>
              ) : (
                <ScrollView style={{ maxHeight: 360 }}>
                  {vehicles.map((v) => (
                    <TouchableOpacity key={String(v.id)} style={styles.modalItem} onPress={() => handleSelectVehicle(v)}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.modalItemTitle} numberOfLines={1}>{v.make} {v.model} {v.year ?? ''}</Text>
                        <Text style={styles.modalItemMeta} numberOfLines={1}>{v.plates ?? '—'}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color="#98a2b3" />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowSelectVehicleModal(false)} style={styles.modalButton}>
                <Text style={styles.modalButtonText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f1113' },
  container: { flex: 1, backgroundColor: '#0f1113' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'nowrap', backgroundColor: '#0f1113', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#15181b' },
  headerTextBlock: { flex: 1, paddingRight: 12, minWidth: 0 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1c1f22', borderWidth: 1, borderColor: '#2b2f33', flexShrink: 0, marginLeft: 12 },
  avatarPlaceholder: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#00d19d', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginLeft: 12 },
  appTitle: { color: 'white', fontSize: 22, fontWeight: '700' },
  greeting: { color: '#98a2b3', marginTop: 2 },
  sectionTitle: { color: 'white', fontSize: 18, fontWeight: '600', paddingHorizontal: 16, paddingTop: 16 },
  listContainer: { maxHeight: 360, overflow: 'hidden' },
  screenTitle: { color: 'white', fontSize: 20, fontWeight: '600', paddingHorizontal: 16, paddingTop: 16 },
  card: { backgroundColor: '#15181b', borderRadius: 16, marginBottom: 12, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  thumb: { width: 96, height: 72, borderRadius: 12, marginRight: 12, backgroundColor: '#1c1f22' },
  title: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  meta: { color: '#a0a0a0', marginTop: 4 },
  price: { color: '#3bd17f', fontWeight: '700', marginTop: 6 },
  chevron: { color: '#98a2b3', fontSize: 24, marginLeft: 8 },
  chip: { marginTop: 8, alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { color: 'white', fontWeight: '600', fontSize: 12 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', padding: 16 },
  quickTile: { width: '48%', backgroundColor: '#15181b', borderRadius: 16, paddingVertical: 18, alignItems: 'center', marginBottom: 12 },
  quickLabel: { color: 'white', marginTop: 8, fontWeight: '600' },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999
  },
  modalCard: {
    width: '92%',
    maxWidth: 520,
    backgroundColor: '#15181b',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#24282c'
  },
  modalTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12
  },
  modalList: {
    backgroundColor: '#121519',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#24282c',
    paddingVertical: 4,
    marginBottom: 12
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e2328'
  },
  modalItemTitle: {
    color: '#e5e7eb',
    fontWeight: '600'
  },
  modalItemMeta: {
    color: '#98a2b3',
    fontSize: 12,
    marginTop: 2
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end'
  },
  modalButton: {
    backgroundColor: '#1c1f22',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#00d19d'
  },
  modalButtonText: {
    color: '#00d19d',
    fontWeight: '600'
  }
});