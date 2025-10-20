import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View, Alert, KeyboardAvoidingView, ScrollView, Platform, TouchableOpacity } from 'react-native';
import { supabase } from '../supabase';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    try {
      if (!email || !password) {
        Alert.alert('Error', 'Por favor ingresa el correo y la contraseña');
        return;
      }
      const trimmedEmail = email.trim();
      const trimmedPassword = password.trim();

      let { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password: trimmedPassword,
      });

      if (error) throw error;

      Alert.alert('Bienvenido', 'Has iniciado sesión correctamente');
      router.replace('/home');
    } catch (error) {
      Alert.alert('Error', error.message || 'Error al iniciar sesión');
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView style={styles.container} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 32 }}>
          {/* Hero centrado */}
          <View style={styles.hero}>
            <View style={styles.logoBadge}>
              <Ionicons name="car" size={28} color="#0f1113" />
            </View>
            <Text style={styles.heroTitle}>Iniciar Sesión</Text>
            <Text style={styles.heroSubtitle}>Accede a tu cuenta de CarFin</Text>
          </View>

          {/* Tarjeta de autenticación */}
          <View style={styles.authCard}>
            <TextInput
              style={styles.input}
              placeholder="Correo electrónico"
              placeholderTextColor="#98a2b3"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TextInput
              style={styles.input}
              placeholder="Contraseña"
              placeholderTextColor="#98a2b3"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowPassword((p) => !p)}>
              <Text style={styles.toggleText}>{showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.primaryButton} onPress={handleLogin} activeOpacity={0.9}>
              <Text style={styles.primaryButtonText}>Iniciar sesión</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.push('/register')}>
              <Text style={styles.linkText}>¿No tienes una cuenta? Regístrate aquí</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f1113' },
  container: { flex: 1, backgroundColor: '#0f1113' },
  hero: { alignItems: 'center', paddingHorizontal: 16 },
  logoBadge: { width: 64, height: 64, borderRadius: 16, backgroundColor: '#00d19d', alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: 'white', fontSize: 28, fontWeight: '800', marginTop: 16, textAlign: 'center' },
  heroSubtitle: { color: '#98a2b3', marginTop: 8, textAlign: 'center' },
  authCard: { backgroundColor: '#15181b', borderRadius: 16, marginHorizontal: 16, marginTop: 20, padding: 16, alignSelf: 'center', width: '92%', maxWidth: 560 },
  input: { height: 44, borderWidth: 1, borderColor: '#2b2f33', borderRadius: 12, paddingHorizontal: 12, marginBottom: 12, color: '#e4e7eb', backgroundColor: '#1c1f22' },
  primaryButton: { backgroundColor: '#00d19d', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  primaryButtonText: { color: '#0f1113', fontWeight: '700' },
  linkText: { color: '#98a2b3', marginTop: 12, textAlign: 'center' },
  toggleText: { color: '#98a2b3', textDecorationLine: 'underline', alignSelf: 'flex-start', marginBottom: 12 },
});