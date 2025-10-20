import { StyleSheet, Text, TextInput, View, Button, Alert, Image, KeyboardAvoidingView, ScrollView, Platform, TouchableOpacity } from 'react-native';
import React, { useState } from 'react';
import { supabase } from '../supabase'; // Asegúrate de tener esta configuración
import { decode } from 'base64-arraybuffer'

// Para FileSystem de Expo
import * as FileSystem from 'expo-file-system/legacy';

// Expo ImagePicker para seleccionar la foto
import * as ImagePicker from 'expo-image-picker';

export const Register = ({ onNavigate }) => {
  const [email, setEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [photoUri, setPhotoUri] = useState(null);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordCriteriaError, setPasswordCriteriaError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const pickImage = async () => {
    // Verificar permisos
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso denegado', 'Necesitamos permisos para acceder a tus fotos');
      return;
    }

    // Seleccionar imagen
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
      // Verificar si el usuario ya existe
      const { data: existingUser, error: fetchError } = await supabase
        .from('app_users')
        .select('email')
        .eq('email', email)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116: no rows found
        throw fetchError;
      }

      if (existingUser) {
        Alert.alert('Error', 'Un usuario con este correo electrónico ya existe.');
        return;
      }

      // 1) Registro en Supabase Auth (creación de cuenta)
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name }, // Metadata adicional
        },
      });


      console.log(email,password); // Agrega esto para ver los datos en la consola de Expo Dev Tool

      if (error) {
        throw error;
      }

      // 2) Asignación del rol como administrador
      const user = data.user;
      const { error: upErr } = await supabase.from('app_users').upsert({
        user_id: user.id,
        email: user.email,
        full_name: name,
        role: 'administrador', // Asignar como administrador por defecto
      });



      if (upErr) {
        throw upErr;
      }

      // 3) Subir la foto de perfil si se proporciona (en base64)
      if (photoUri) {

        const base64Photo = await FileSystem.readAsStringAsync(photoUri, {
          encoding: 'base64',
        });



        const { data: storageData, error: storageError } = await supabase.storage
          .from('profile-photos') // Asegúrate de tener este bucket
          .upload(`${user.id}/profile.jpeg`, decode(base64Photo), {
            contentType: 'image/jpeg', // Ajusta según el tipo de archivo
            cacheControl: '3600', // Cache control (opcional)
            upsert: true, // Permitir sobreescribir si ya existe
          });


        if (storageError) {
          throw storageError;
        }

        // Obtener la URL pública de la foto de perfil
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
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.container}>
      <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.profileImage} />
        ) : (
          <View style={styles.placeholder}>
            <Text style={styles.placeholderText}>Seleccionar Foto</Text>
          </View>
        )}
      </TouchableOpacity>

      <TextInput
        style={styles.input}
        placeholder="Full Name"
        value={name}
        onChangeText={setName}
      />
      <TextInput
        style={[styles.input, emailError ? styles.inputError : null]}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
      />
      <TextInput
        style={[styles.input, emailError ? styles.inputError : null]}
        placeholder="Confirm Email"
        value={confirmEmail}
        onChangeText={setConfirmEmail}
        keyboardType="email-address"
      />
      {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}

      <TextInput
        style={[styles.input, passwordError || passwordCriteriaError ? styles.inputError : null]}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
      />
      <Text style={styles.toggleText} onPress={() => setShowPassword((v) => !v)}>
        {showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
      </Text>

      <TextInput
        style={[styles.input, passwordError ? styles.inputError : null]}
        placeholder="Confirm Password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry={!showConfirmPassword}
      />
      <Text style={styles.toggleText} onPress={() => setShowConfirmPassword((v) => !v)}>
        {showConfirmPassword ? 'Ocultar confirmación' : 'Ver confirmación'}
      </Text>
      {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
      
      <View style={styles.instructionsContainer}>
        <Text style={styles.instructionsTitle}>La contraseña debe contener:</Text>
        <Text style={styles.instructions}>- Al menos 8 caracteres</Text>
        <Text style={styles.instructions}>- Una letra mayúscula</Text>
        <Text style={styles.instructions}>- Una letra minúscula</Text>
        <Text style={styles.instructions}>- Un número</Text>
        <Text style={styles.instructions}>- Un carácter especial</Text>
      </View>
      {passwordCriteriaError ? <Text style={styles.errorText}>{passwordCriteriaError}</Text> : null}

      <Button title="Register" onPress={registerUser} />
      
      <Text style={styles.loginText} onPress={() => onNavigate('Login')}>
        ¿Ya tienes una cuenta? Inicia sesión aquí.
      </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center', // Centra los elementos horizontalmente
    padding: 20,
    backgroundColor: '#f9f9f9', // Fondo gris claro
  },
  input: {
    height: 40,
    borderColor: 'gray',
    borderWidth: 1,
    marginBottom: 12,
    paddingLeft: 10,
    width: '100%', // Ocupa todo el ancho
  },
  toggleText: {
    alignSelf: 'flex-start',
    marginBottom: 12,
    color: 'blue',
    textDecorationLine: 'underline',
  },

  inputError: {
    borderColor: 'red',
  },
  errorText: {
    color: 'red',
    marginBottom: 10,
  },
  instructionsContainer: {
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  instructionsTitle: {
    fontWeight: 'bold',
    marginBottom: 5,
  },
  instructions: {
    color: 'gray',
  },
  imagePicker: {
    marginBottom: 20,
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60, // La mitad del ancho/alto para hacerlo circular
    borderWidth: 2,
    borderColor: '#ddd',
  },
  placeholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#e1e1e1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    color: '#555',
  },
  loginText: {
    marginTop: 20,
    color: 'blue',
    textDecorationLine: 'underline',
  },
});

export default Register;
