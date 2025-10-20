import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View, Alert, Image, KeyboardAvoidingView, ScrollView, Platform, TouchableOpacity } from 'react-native';
import { supabase } from '../supabase';
import { decode } from 'base64-arraybuffer';
import { useRouter } from 'expo-router';

// Para FileSystem de Expo (legacy)
import * as FileSystem from 'expo-file-system/legacy';

// Expo ImagePicker para seleccionar la foto
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export default function Register() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [name, setName] = useState('');
  const [photoUri, setPhotoUri] = useState(null);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordCriteriaError, setPasswordCriteriaError] = useState('');

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso denegado', 'Necesitamos permisos para acceder a tus fotos');
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const validatePassword = (password) => {
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\da-zA-Z]).{8,}$/;
    return regex.test(password);
  };

  const registerUser = async () => {
    setEmailError('');
    setPasswordError('');
    setPasswordCriteriaError('');

    if (!name || !email || !password || !confirmEmail || !confirmPassword) {
      Alert.alert('Error', 'Todos los campos son obligatorios');
      return;
    }

    if (email !== confirmEmail) {
      setEmailError('Los correos electrónicos no coinciden');
      return;
    }

    if (password !== confirmPassword) {
      setPasswordError('Las contraseñas no coinciden');
      return;
    }

    if (!validatePassword(password)) {
      setPasswordCriteriaError('La contraseña no cumple con los requisitos.');
      return;
    }

    try {
      const { data: existingUser, error: fetchError } = await supabase
        .from('app_users')
        .select('email')
        .eq('email', email)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') {
        throw fetchError;
      }

      if (existingUser) {
        Alert.alert('Error', 'Un usuario con este correo electrónico ya existe.');
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name } },
      });

      if (error) throw error;

      const user = data.user;
      const { error: upErr } = await supabase.from('app_users').upsert({
        user_id: user.id,
        email: user.email,
        full_name: name,
        role: 'administrador',
      });

      if (upErr) throw upErr;

      if (photoUri) {
        const base64Photo = await FileSystem.readAsStringAsync(photoUri, { encoding: 'base64' });
        const { data: storageData, error: storageError } = await supabase.storage
          .from('profile-photos')
          .upload(`${user.id}/profile.jpeg`, decode(base64Photo), {
            contentType: 'image/jpeg',
            cacheControl: '3600',
            upsert: true,
          });

        if (storageError) throw storageError;

        const photoUrl = `https://xyz.supabase.co/storage/v1/object/public/profile-photos/${storageData.path}`;
        await supabase.from('app_users').update({ profile_photo_url: photoUrl }).eq('user_id', user.id);
      }

      Alert.alert('Registro exitoso', 'Usuario registrado correctamente');
    } catch (error) {
      console.error('Error en el registro:', error);
      Alert.alert('Error', error.message);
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
            <Text style={styles.heroTitle}>Crear Cuenta</Text>
            <Text style={styles.heroSubtitle}>Únete a CarFin para gestionar tus vehículos</Text>
          </View>

          {/* Tarjeta de registro */}
          <View style={styles.authCard}>
            <TouchableOpacity style={styles.imagePicker} onPress={pickImage} activeOpacity={0.85}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.profileImage} />
              ) : (
                <View style={styles.placeholder}>
                  <Text style={styles.placeholderText}>Seleccionar Foto</Text>
                </View>
              )}
            </TouchableOpacity>

            <TextInput style={styles.input} placeholder="Nombre completo" placeholderTextColor="#98a2b3" value={name} onChangeText={setName} />

            <TextInput
              style={[styles.input, emailError ? styles.inputError : null]}
              placeholder="Email"
              placeholderTextColor="#98a2b3"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TextInput
              style={[styles.input, emailError ? styles.inputError : null]}
              placeholder="Confirmar Email"
              placeholderTextColor="#98a2b3"
              value={confirmEmail}
              onChangeText={setConfirmEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}

            <TextInput
              style={[styles.input, passwordError || passwordCriteriaError ? styles.inputError : null]}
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
            <TextInput
              style={[styles.input, passwordError ? styles.inputError : null]}
              placeholder="Confirmar contraseña"
              placeholderTextColor="#98a2b3"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowConfirmPassword((p) => !p)}>
              <Text style={styles.toggleText}>{showConfirmPassword ? 'Ocultar confirmación' : 'Mostrar confirmación'}</Text>
            </TouchableOpacity>
            {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
            {passwordCriteriaError ? <Text style={styles.errorText}>{passwordCriteriaError}</Text> : null}

            <View style={styles.instructionsContainer}>
              <Text style={styles.instructionsTitle}>La contraseña debe contener:</Text>
              <Text style={styles.instructions}>• Al menos 8 caracteres</Text>
              <Text style={styles.instructions}>• Una letra mayúscula</Text>
              <Text style={styles.instructions}>• Una letra minúscula</Text>
              <Text style={styles.instructions}>• Un número</Text>
              <Text style={styles.instructions}>• Un carácter especial</Text>
            </View>

            <TouchableOpacity style={styles.primaryButton} onPress={registerUser} activeOpacity={0.9}>
              <Text style={styles.primaryButtonText}>Registrarme</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.push('/')}>
              <Text style={styles.linkText}>¿Ya tienes una cuenta? Inicia sesión aquí</Text>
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
  inputError: { borderColor: 'red' },
  errorText: { color: 'red', marginBottom: 10 },
  imagePicker: { alignItems: 'center', marginBottom: 20 },
  profileImage: { width: 100, height: 100, borderRadius: 50, borderWidth: 2, borderColor: '#2b2f33' },
  placeholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#1c1f22', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#2b2f33' },
  placeholderText: { color: '#98a2b3', textAlign: 'center', fontWeight: '600', fontSize: 13 },
  primaryButton: { backgroundColor: '#00d19d', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  primaryButtonText: { color: '#0f1113', fontWeight: '700' },
  linkText: { color: '#98a2b3', marginTop: 12, textAlign: 'center' },
  toggleText: { color: '#98a2b3', textDecorationLine: 'underline', alignSelf: 'flex-start', marginBottom: 12 },
  instructionsContainer: { alignSelf: 'stretch', marginBottom: 12 },
  instructionsTitle: { color: '#e4e7eb', fontWeight: '700', marginBottom: 6 },
  instructions: { color: '#98a2b3' },
});